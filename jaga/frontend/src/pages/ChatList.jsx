import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import PageLayout from '@/components/PageLayout';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MessageCircle, Users } from 'lucide-react';
import { chatAPI } from '@/services/api';
import { formatDistanceToNow } from 'date-fns';

const ChatList = () => {
  const navigate = useNavigate();

  const { data: chats, isLoading } = useQuery({
    queryKey: ['chats'],
    queryFn: () => chatAPI.getAll().then((res) => res.data),
  });

  const getStatusColor = (status) => {
    const colors = {
      OPEN: 'bg-green-100 text-green-800',
      FILLED: 'bg-blue-100 text-blue-800',
      COMPLETED: 'bg-gray-100 text-gray-800',
      CANCELLED: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <PageLayout title="Chats">
      <div className="p-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : chats && chats.length > 0 ? (
          <div className="space-y-3" data-testid="chat-list">
            {chats.map((chat) => (
              <div
                key={chat.id}
                data-testid={`chat-item-${chat.id}`}
                onClick={() => navigate(`/chat/${chat.id}`)}
                className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-gray-100"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-3 flex-1">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={chat.post?.creator?.avatar_url} />
                      <AvatarFallback className="bg-coral-100 text-coral-700">
                        {chat.post?.creator?.name?.charAt(0) || 'C'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {chat.post?.title || 'Untitled'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Users className="w-4 h-4 text-gray-400" />
                        <span className="text-xs text-gray-500">
                          {chat.members?.length || 0} members
                        </span>
                      </div>
                    </div>
                  </div>
                  {chat.post?.status && (
                    <Badge className={getStatusColor(chat.post.status)} size="sm">
                      {chat.post.status}
                    </Badge>
                  )}
                </div>

                {chat.last_message ? (
                  <div className="ml-15">
                    <p className="text-sm text-gray-600 truncate">
                      <span className="font-semibold">
                        {chat.last_message.sender?.name}:
                      </span>{' '}
                      {chat.last_message.content}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {formatDistanceToNow(new Date(chat.last_message.created_at), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 ml-15">No messages yet</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <MessageCircle className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-500">No chats yet</p>
            <p className="text-sm text-gray-400 mt-1">
              Chats will appear when you create a post or get assigned to one
            </p>
          </div>
        )}
      </div>
    </PageLayout>
  );
};

export default ChatList;