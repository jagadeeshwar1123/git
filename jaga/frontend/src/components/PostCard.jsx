import { MapPin, Calendar, Clock, IndianRupee, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { postAPI } from '@/services/api';
import { toast } from 'sonner';
import { useState } from 'react';

const PostCard = ({ post, showInterestButton = true, onInterestToggle }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const getStatusColor = (status) => {
    const colors = {
      OPEN: 'bg-green-100 text-green-800',
      FILLED: 'bg-blue-100 text-blue-800',
      COMPLETED: 'bg-gray-100 text-gray-800',
      CANCELLED: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const handleInterest = async (e) => {
    e.stopPropagation();
    setLoading(true);
    try {
      await postAPI.toggleInterest(post.id);
      toast.success('Interest updated');
      if (onInterestToggle) onInterestToggle();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update interest');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid={`post-card-${post.id}`}
      onClick={() => navigate(`/post/${post.id}`)}
      className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-gray-100"
    >
      {/* Header with Creator Info */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <Avatar className="w-10 h-10">
            <AvatarImage src={post.creator?.avatar_url} />
            <AvatarFallback className="bg-coral-100 text-coral-700">
              {post.creator?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-gray-900">{post.creator?.name || 'Unknown'}</p>
            <p className="text-xs text-gray-500">{post.creator?.phone}</p>
          </div>
        </div>
        <Badge className={getStatusColor(post.status)}>{post.status}</Badge>
      </div>

      {/* Title */}
      <h3 className="text-lg font-bold text-gray-900 mb-2">{post.title}</h3>

      {/* Details Grid */}
      <div className="space-y-2 mb-4">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <MapPin className="w-4 h-4 text-gray-400" />
          <span className="truncate">{post.address}</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span>{post.date}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Clock className="w-4 h-4 text-gray-400" />
            <span>{post.time}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <User className="w-4 h-4 text-gray-400" />
            <span>{post.worker_count} workers needed</span>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-coral-600">
            <IndianRupee className="w-4 h-4" />
            <span>{post.rate_per_person}/person</span>
          </div>
        </div>
      </div>

      {/* Interest Button */}
      {showInterestButton && post.status === 'OPEN' && (
        <Button
          data-testid={`interest-button-${post.id}`}
          onClick={handleInterest}
          disabled={loading}
          className="w-full bg-coral-500 hover:bg-coral-600 text-white"
          size="sm"
        >
          {loading ? 'Processing...' : "I'm Interested"}
        </Button>
      )}
    </div>
  );
};

export default PostCard;