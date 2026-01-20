from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, field_validator, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
from enum import Enum
import base64


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "your-secret-key-change-in-production-" + str(uuid.uuid4()))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours
REFRESH_TOKEN_EXPIRE_DAYS = 30

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI()

# Create API router with /api/v1 prefix
api_router = APIRouter(prefix="/api/v1")


# ==================== ENUMS ====================
class PostStatus(str, Enum):
    OPEN = "OPEN"
    FILLED = "FILLED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


# ==================== MODELS ====================
class UserBase(BaseModel):
    name: str
    phone: str

class UserCreate(BaseModel):
    name: str
    phone: str
    password: str
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v):
        # Remove any spaces or dashes
        cleaned = v.replace(" ", "").replace("-", "")
        
        # If it doesn't start with +91, add it
        if not cleaned.startswith("+91"):
            if cleaned.startswith("91"):
                cleaned = "+" + cleaned
            elif len(cleaned) == 10:
                cleaned = "+91" + cleaned
            else:
                raise ValueError("Phone must be 10 digits")
        
        # Validate length
        if len(cleaned) != 13:  # +91 + 10 digits
            raise ValueError("Phone must be 10 digits")
            
        return cleaned

class UserLogin(BaseModel):
    phone: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    name: str
    phone: str
    avatar_url: Optional[str] = None
    rating: float = 0.0
    completed_jobs: int = 0
    created_at: datetime

class UserUpdate(BaseModel):
    name: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

class PostCreate(BaseModel):
    title: str
    address: str
    date: str  # YYYY-MM-DD
    time: str  # HH:MM
    worker_count: int
    rate_per_person: float
    description: str

class PostResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    title: str
    address: str
    date: str
    time: str
    worker_count: int
    rate_per_person: float
    description: str
    status: PostStatus
    creator_id: str
    creator: Optional[UserResponse] = None
    interested_users: List[str] = []
    interested_users_details: List[UserResponse] = []
    assigned_users: List[str] = []
    assigned_users_details: List[UserResponse] = []
    chat_id: str
    created_at: datetime
    updated_at: datetime

class PostStatusUpdate(BaseModel):
    status: PostStatus

class MessageCreate(BaseModel):
    content: str

class MessageResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    chat_id: str
    sender_id: str
    sender: Optional[UserResponse] = None
    content: str
    created_at: datetime

class ChatResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    post_id: str
    post: Optional[PostResponse] = None
    members: List[str] = []
    members_details: List[UserResponse] = []
    last_message: Optional[MessageResponse] = None
    created_at: datetime


# ==================== AUTH UTILITIES ====================
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def create_refresh_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return UserResponse(**user)

def verify_password(plain_password: str, hashed_password: str):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str):
    return pwd_context.hash(password)


# ==================== HELPER FUNCTIONS ====================
async def get_user_by_id(user_id: str) -> Optional[UserResponse]:
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user:
        return UserResponse(**user)
    return None

async def get_users_by_ids(user_ids: List[str]) -> List[UserResponse]:
    users = await db.users.find({"id": {"$in": user_ids}}, {"_id": 0}).to_list(None)
    return [UserResponse(**user) for user in users]


# ==================== AUTH ROUTES ====================
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"phone": user_data.phone})
    if existing:
        raise HTTPException(status_code=400, detail="Phone number already registered")
    
    # Create user
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "name": user_data.name,
        "phone": user_data.phone,
        "password_hash": get_password_hash(user_data.password),
        "avatar_url": None,
        "rating": 0.0,
        "completed_jobs": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # Generate tokens
    access_token = create_access_token({"sub": user_id})
    refresh_token = create_refresh_token({"sub": user_id})
    
    user_doc.pop("password_hash")
    user_doc["created_at"] = datetime.fromisoformat(user_doc["created_at"])
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse(**user_doc)
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    # Normalize phone
    phone = credentials.phone
    if not phone.startswith("+91"):
        if phone.startswith("91"):
            phone = "+" + phone
        elif len(phone) == 10:
            phone = "+91" + phone
    
    # Find user
    user = await db.users.find_one({"phone": phone})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid phone or password")
    
    # Generate tokens
    access_token = create_access_token({"sub": user["id"]})
    refresh_token = create_refresh_token({"sub": user["id"]})
    
    user.pop("password_hash")
    user["created_at"] = datetime.fromisoformat(user["created_at"])
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse(**user)
    )

@api_router.post("/auth/refresh", response_model=TokenResponse)
async def refresh_token(refresh_token: str):
    payload = verify_token(refresh_token)
    user_id = payload.get("sub")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    access_token = create_access_token({"sub": user_id})
    new_refresh_token = create_refresh_token({"sub": user_id})
    
    user.pop("password_hash")
    user["created_at"] = datetime.fromisoformat(user["created_at"])
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        user=UserResponse(**user)
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: UserResponse = Depends(get_current_user)):
    return current_user


# ==================== USER ROUTES ====================
@api_router.get("/users/me", response_model=UserResponse)
async def get_my_profile(current_user: UserResponse = Depends(get_current_user)):
    return current_user

@api_router.patch("/users/me", response_model=UserResponse)
async def update_my_profile(
    update_data: UserUpdate,
    current_user: UserResponse = Depends(get_current_user)
):
    update_dict = update_data.model_dump(exclude_none=True)
    if update_dict:
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": update_dict}
        )
    
    updated_user = await db.users.find_one({"id": current_user.id}, {"_id": 0})
    updated_user["created_at"] = datetime.fromisoformat(updated_user["created_at"])
    return UserResponse(**updated_user)

@api_router.patch("/users/me/avatar", response_model=UserResponse)
async def update_avatar(
    file: UploadFile = File(...),
    current_user: UserResponse = Depends(get_current_user)
):
    # Read file content
    content = await file.read()
    
    # Convert to base64 for storage (in production, use S3/cloud storage)
    base64_image = base64.b64encode(content).decode()
    avatar_url = f"data:{file.content_type};base64,{base64_image}"
    
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {"avatar_url": avatar_url}}
    )
    
    updated_user = await db.users.find_one({"id": current_user.id}, {"_id": 0})
    updated_user["created_at"] = datetime.fromisoformat(updated_user["created_at"])
    return UserResponse(**updated_user)


# ==================== POST ROUTES ====================
@api_router.post("/posts", response_model=PostResponse)
async def create_post(
    post_data: PostCreate,
    current_user: UserResponse = Depends(get_current_user)
):
    # Create chat room first
    chat_id = str(uuid.uuid4())
    chat_doc = {
        "id": chat_id,
        "post_id": None,  # Will update after post creation
        "members": [current_user.id],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.chats.insert_one(chat_doc)
    
    # Create post
    post_id = str(uuid.uuid4())
    post_doc = {
        "id": post_id,
        "title": post_data.title,
        "address": post_data.address,
        "date": post_data.date,
        "time": post_data.time,
        "worker_count": post_data.worker_count,
        "rate_per_person": post_data.rate_per_person,
        "description": post_data.description,
        "status": PostStatus.OPEN,
        "creator_id": current_user.id,
        "interested_users": [],
        "assigned_users": [],
        "chat_id": chat_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.posts.insert_one(post_doc)
    
    # Update chat with post_id
    await db.chats.update_one({"id": chat_id}, {"$set": {"post_id": post_id}})
    
    # Prepare response
    post_doc["created_at"] = datetime.fromisoformat(post_doc["created_at"])
    post_doc["updated_at"] = datetime.fromisoformat(post_doc["updated_at"])
    post_doc["creator"] = current_user
    
    return PostResponse(**post_doc)

@api_router.get("/posts", response_model=List[PostResponse])
async def get_posts(
    search: Optional[str] = Query(None),
    status: Optional[PostStatus] = Query(None),
    current_user: UserResponse = Depends(get_current_user)
):
    # Build query - exclude posts created by current user
    query = {"creator_id": {"$ne": current_user.id}}
    
    if status:
        query["status"] = status
    
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"address": {"$regex": search, "$options": "i"}}
        ]
    
    posts = await db.posts.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    # Get creator details for each post
    creator_ids = list(set([post["creator_id"] for post in posts]))
    creators = await get_users_by_ids(creator_ids)
    creator_map = {creator.id: creator for creator in creators}
    
    result = []
    for post in posts:
        post["created_at"] = datetime.fromisoformat(post["created_at"])
        post["updated_at"] = datetime.fromisoformat(post["updated_at"])
        post["creator"] = creator_map.get(post["creator_id"])
        result.append(PostResponse(**post))
    
    return result

@api_router.get("/posts/{post_id}", response_model=PostResponse)
async def get_post(
    post_id: str,
    current_user: UserResponse = Depends(get_current_user)
):
    post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Get creator details
    creator = await get_user_by_id(post["creator_id"])
    
    # Get interested users details
    interested_details = await get_users_by_ids(post.get("interested_users", []))
    
    # Get assigned users details
    assigned_details = await get_users_by_ids(post.get("assigned_users", []))
    
    post["created_at"] = datetime.fromisoformat(post["created_at"])
    post["updated_at"] = datetime.fromisoformat(post["updated_at"])
    post["creator"] = creator
    post["interested_users_details"] = interested_details
    post["assigned_users_details"] = assigned_details
    
    return PostResponse(**post)

@api_router.patch("/posts/{post_id}/interest")
async def toggle_interest(
    post_id: str,
    current_user: UserResponse = Depends(get_current_user)
):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Can't show interest in own post
    if post["creator_id"] == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot show interest in your own post")
    
    # Only for OPEN posts
    if post["status"] != PostStatus.OPEN:
        raise HTTPException(status_code=400, detail="Post is not open for interest")
    
    interested_users = post.get("interested_users", [])
    
    if current_user.id in interested_users:
        # Remove interest
        await db.posts.update_one(
            {"id": post_id},
            {"$pull": {"interested_users": current_user.id}}
        )
        return {"message": "Interest removed", "interested": False}
    else:
        # Add interest
        await db.posts.update_one(
            {"id": post_id},
            {"$addToSet": {"interested_users": current_user.id}}
        )
        return {"message": "Interest added", "interested": True}

@api_router.get("/posts/my/created", response_model=List[PostResponse])
async def get_my_posts(current_user: UserResponse = Depends(get_current_user)):
    posts = await db.posts.find(
        {"creator_id": current_user.id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    result = []
    for post in posts:
        # Get interested users details
        interested_details = await get_users_by_ids(post.get("interested_users", []))
        
        # Get assigned users details
        assigned_details = await get_users_by_ids(post.get("assigned_users", []))
        
        post["created_at"] = datetime.fromisoformat(post["created_at"])
        post["updated_at"] = datetime.fromisoformat(post["updated_at"])
        post["creator"] = current_user
        post["interested_users_details"] = interested_details
        post["assigned_users_details"] = assigned_details
        
        result.append(PostResponse(**post))
    
    return result

@api_router.get("/posts/my/interested", response_model=List[PostResponse])
async def get_interested_posts(current_user: UserResponse = Depends(get_current_user)):
    posts = await db.posts.find(
        {"interested_users": current_user.id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    # Get creator details for each post
    creator_ids = list(set([post["creator_id"] for post in posts]))
    creators = await get_users_by_ids(creator_ids)
    creator_map = {creator.id: creator for creator in creators}
    
    result = []
    for post in posts:
        post["created_at"] = datetime.fromisoformat(post["created_at"])
        post["updated_at"] = datetime.fromisoformat(post["updated_at"])
        post["creator"] = creator_map.get(post["creator_id"])
        result.append(PostResponse(**post))
    
    return result

@api_router.patch("/posts/{post_id}/assign/{user_id}")
async def assign_worker(
    post_id: str,
    user_id: str,
    current_user: UserResponse = Depends(get_current_user)
):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Only creator can assign
    if post["creator_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Only creator can assign workers")
    
    # Check if user showed interest
    if user_id not in post.get("interested_users", []):
        raise HTTPException(status_code=400, detail="User did not show interest")
    
    # Add to assigned users and chat members
    await db.posts.update_one(
        {"id": post_id},
        {
            "$addToSet": {"assigned_users": user_id},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        }
    )
    
    # Add user to chat
    await db.chats.update_one(
        {"id": post["chat_id"]},
        {"$addToSet": {"members": user_id}}
    )
    
    # Check if post is now filled
    post_updated = await db.posts.find_one({"id": post_id})
    if len(post_updated.get("assigned_users", [])) >= post["worker_count"]:
        await db.posts.update_one(
            {"id": post_id},
            {"$set": {"status": PostStatus.FILLED}}
        )
    
    return {"message": "Worker assigned successfully"}

@api_router.delete("/posts/{post_id}/interested/{user_id}")
async def reject_worker(
    post_id: str,
    user_id: str,
    current_user: UserResponse = Depends(get_current_user)
):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Only creator can reject
    if post["creator_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Only creator can reject workers")
    
    # Remove from interested users
    await db.posts.update_one(
        {"id": post_id},
        {
            "$pull": {"interested_users": user_id},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        }
    )
    
    return {"message": "Worker rejected successfully"}

@api_router.patch("/posts/{post_id}/status")
async def update_post_status(
    post_id: str,
    status_update: PostStatusUpdate,
    current_user: UserResponse = Depends(get_current_user)
):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Only creator can update status
    if post["creator_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Only creator can update status")
    
    await db.posts.update_one(
        {"id": post_id},
        {
            "$set": {
                "status": status_update.status,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    # If marked completed, increment completed_jobs for assigned workers
    if status_update.status == PostStatus.COMPLETED:
        assigned_users = post.get("assigned_users", [])
        if assigned_users:
            await db.users.update_many(
                {"id": {"$in": assigned_users}},
                {"$inc": {"completed_jobs": 1}}
            )
    
    return {"message": "Status updated successfully"}


# ==================== CHAT ROUTES ====================
@api_router.get("/chats", response_model=List[ChatResponse])
async def get_my_chats(current_user: UserResponse = Depends(get_current_user)):
    chats = await db.chats.find(
        {"members": current_user.id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    result = []
    for chat in chats:
        # Get post details
        post = await db.posts.find_one({"id": chat["post_id"]}, {"_id": 0})
        if post:
            post["created_at"] = datetime.fromisoformat(post["created_at"])
            post["updated_at"] = datetime.fromisoformat(post["updated_at"])
            creator = await get_user_by_id(post["creator_id"])
            post["creator"] = creator
        
        # Get members details
        members_details = await get_users_by_ids(chat.get("members", []))
        
        # Get last message
        last_message = await db.messages.find_one(
            {"chat_id": chat["id"]},
            {"_id": 0}
        ).sort("created_at", -1)
        
        if last_message:
            last_message["created_at"] = datetime.fromisoformat(last_message["created_at"])
            sender = await get_user_by_id(last_message["sender_id"])
            last_message["sender"] = sender
            last_message = MessageResponse(**last_message)
        
        chat["created_at"] = datetime.fromisoformat(chat["created_at"])
        chat["post"] = PostResponse(**post) if post else None
        chat["members_details"] = members_details
        chat["last_message"] = last_message
        
        result.append(ChatResponse(**chat))
    
    return result

@api_router.get("/chats/{chat_id}", response_model=ChatResponse)
async def get_chat(
    chat_id: str,
    current_user: UserResponse = Depends(get_current_user)
):
    chat = await db.chats.find_one({"id": chat_id}, {"_id": 0})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    
    # Check if user is member
    if current_user.id not in chat.get("members", []):
        raise HTTPException(status_code=403, detail="Not a member of this chat")
    
    # Get post details
    post = await db.posts.find_one({"id": chat["post_id"]}, {"_id": 0})
    if post:
        post["created_at"] = datetime.fromisoformat(post["created_at"])
        post["updated_at"] = datetime.fromisoformat(post["updated_at"])
        creator = await get_user_by_id(post["creator_id"])
        post["creator"] = creator
    
    # Get members details
    members_details = await get_users_by_ids(chat.get("members", []))
    
    chat["created_at"] = datetime.fromisoformat(chat["created_at"])
    chat["post"] = PostResponse(**post) if post else None
    chat["members_details"] = members_details
    chat["last_message"] = None
    
    return ChatResponse(**chat)

@api_router.get("/chats/{chat_id}/messages", response_model=List[MessageResponse])
async def get_messages(
    chat_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: UserResponse = Depends(get_current_user)
):
    # Check if user is member
    chat = await db.chats.find_one({"id": chat_id})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    
    if current_user.id not in chat.get("members", []):
        raise HTTPException(status_code=403, detail="Not a member of this chat")
    
    messages = await db.messages.find(
        {"chat_id": chat_id},
        {"_id": 0}
    ).sort("created_at", 1).skip(skip).limit(limit).to_list(limit)
    
    # Get sender details
    sender_ids = list(set([msg["sender_id"] for msg in messages]))
    senders = await get_users_by_ids(sender_ids)
    sender_map = {sender.id: sender for sender in senders}
    
    result = []
    for msg in messages:
        msg["created_at"] = datetime.fromisoformat(msg["created_at"])
        msg["sender"] = sender_map.get(msg["sender_id"])
        result.append(MessageResponse(**msg))
    
    return result

@api_router.post("/chats/{chat_id}/messages", response_model=MessageResponse)
async def send_message(
    chat_id: str,
    message_data: MessageCreate,
    current_user: UserResponse = Depends(get_current_user)
):
    # Check if user is member
    chat = await db.chats.find_one({"id": chat_id})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    
    if current_user.id not in chat.get("members", []):
        raise HTTPException(status_code=403, detail="Not a member of this chat")
    
    # Create message
    message_id = str(uuid.uuid4())
    message_doc = {
        "id": message_id,
        "chat_id": chat_id,
        "sender_id": current_user.id,
        "content": message_data.content,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.messages.insert_one(message_doc)
    
    message_doc["created_at"] = datetime.fromisoformat(message_doc["created_at"])
    message_doc["sender"] = current_user
    
    return MessageResponse(**message_doc)


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
