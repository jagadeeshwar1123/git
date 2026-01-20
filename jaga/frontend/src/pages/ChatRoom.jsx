import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import PageLayout from '@/components/PageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Send, Phone } from 'lucide-react';
import { chatAPI } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

const ChatRoom = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  const [message, setMessage] = useState('');

  const { data: chat, isLoading: loadingChat } = useQuery({
    queryKey: ['chat', id],
    queryFn: () => chatAPI.getById(id).then((res) => res.data),
  });

  const { data: messages, isLoading: loadingMessages } = useQuery({
    queryKey: ['messages', id],
    queryFn: () => chatAPI.getMessages(id).then((res) => res.data),
    refetchInterval: 5000, // Poll every 5 seconds
  });

  const sendMutation = useMutation({
    mutationFn: (content) => chatAPI.sendMessage(id, content),
    onSuccess: () => {
      queryClient.invalidateQueries(['messages', id]);
      queryClient.invalidateQueries(['chats']);
      setMessage('');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to send message');
    },
  });

  const handleSend = (e) => {
    e.preventDefault();
    if (message.trim()) {
      sendMutation.mutate(message.trim());
    }
  };

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (loadingChat || loadingMessages) {
    return (
      <PageLayout title="Chat" showBack={true} showNav={false}>
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </PageLayout>
    );
  }

  if (!chat) {
    return (
      <PageLayout title="Chat" showBack={true} showNav={false}>
        <div className="p-4 text-center py-12">
          <p className="text-gray-500">Chat not found</p>
        </div>
      </PageLayout>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="max-w-lg mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-gray-900 truncate" data-testid="chat-title">
                {chat.post?.title || 'Chat'}
              </h1>
              <p className="text-xs text-gray-500">
                {chat.members_details?.length || 0} members
              </p>
            </div>
            <Button
              data-testid="call-button"
              size="icon"
              variant="ghost"
              className="ml-2"
              onClick={() => {
                if (chat.post?.creator?.phone) {
                  window.location.href = `tel:${chat.post.creator.phone}`;
                }
              }}
            >
              <Phone className="w-5 h-5 text-coral-500" />
            </Button>
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto px-4 py-4 space-y-4" data-testid="messages-container">
          {messages && messages.length > 0 ? (
            messages.map((msg) => {
              const isSelf = msg.sender_id === user?.id;
              return (
                <div
                  key={msg.id}
                  data-testid={`message-${msg.id}`}
                  className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex gap-2 max-w-[75%] ${isSelf ? 'flex-row-reverse' : 'flex-row'}`}>
                    <Avatar className="w-8 h-8 flex-shrink-0">
                      <AvatarImage src={msg.sender?.avatar_url} />
                      <AvatarFallback className="bg-mint-100 text-gray-700 text-xs">
                        {msg.sender?.name?.charAt(0) || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div
                        className={`rounded-2xl px-4 py-2 ${
                          isSelf
                            ? 'bg-coral-500 text-white rounded-br-none'
                            : 'bg-white text-gray-900 border border-gray-200 rounded-bl-none'
                        }`}
                      >
                        {!isSelf && (
                          <p className="text-xs font-semibold mb-1 text-gray-600">
                            {msg.sender?.name}
                          </p>
                        )}
                        <p className="text-sm break-words">{msg.content}</p>
                      </div>
                      <p
                        className={`text-xs text-gray-400 mt-1 ${
                          isSelf ? 'text-right' : 'text-left'
                        }`}
                      >
                        {formatDistanceToNow(new Date(msg.created_at), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-400">No messages yet. Start the conversation!</p>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Message Input */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200">
        <div className="max-w-lg mx-auto px-4 py-3">
          <form onSubmit={handleSend} className="flex gap-2">
            <Input
              data-testid="message-input"
              type="text"
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={sendMutation.isPending}
              className="flex-1"
            />
            <Button
              data-testid="send-button"
              type="submit"
              disabled={!message.trim() || sendMutation.isPending}
              className="bg-coral-500 hover:bg-coral-600 text-white"
              size="icon"
            >
              <Send className="w-5 h-5" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChatRoom;