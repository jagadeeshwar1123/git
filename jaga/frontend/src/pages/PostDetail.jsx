import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import PageLayout from '@/components/PageLayout';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MapPin, Calendar, Clock, IndianRupee, User, Phone, Check, X } from 'lucide-react';
import { postAPI } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

const PostDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: post, isLoading } = useQuery({
    queryKey: ['post', id],
    queryFn: () => postAPI.getById(id).then((res) => res.data),
  });

  const interestMutation = useMutation({
    mutationFn: () => postAPI.toggleInterest(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['post', id]);
      toast.success('Interest updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to update interest');
    },
  });

  const assignMutation = useMutation({
    mutationFn: (userId) => postAPI.assignWorker(id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries(['post', id]);
      toast.success('Worker assigned successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to assign worker');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (userId) => postAPI.rejectWorker(id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries(['post', id]);
      toast.success('Worker rejected');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to reject worker');
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status) => postAPI.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries(['post', id]);
      toast.success('Status updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    },
  });

  if (isLoading) {
    return (
      <PageLayout title="Job Details" showBack={true}>
        <div className="p-4 space-y-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </PageLayout>
    );
  }

  if (!post) {
    return (
      <PageLayout title="Job Details" showBack={true}>
        <div className="p-4 text-center py-12">
          <p className="text-gray-500">Post not found</p>
        </div>
      </PageLayout>
    );
  }

  const isCreator = post.creator_id === user?.id;
  const isInterested = post.interested_users?.includes(user?.id);
  const isAssigned = post.assigned_users?.includes(user?.id);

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
    <PageLayout title="Job Details" showBack={true}>
      <div className="p-4 space-y-4">
        {/* Main Info Card */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100" data-testid="post-detail">
          <div className="flex items-start justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">{post.title}</h1>
            <Badge className={getStatusColor(post.status)}>{post.status}</Badge>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center gap-2 text-gray-600">
              <MapPin className="w-5 h-5 text-gray-400" />
              <span>{post.address}</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-gray-600">
                <Calendar className="w-5 h-5 text-gray-400" />
                <span>{post.date}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <Clock className="w-5 h-5 text-gray-400" />
                <span>{post.time}</span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-gray-600">
                <User className="w-5 h-5 text-gray-400" />
                <span>{post.worker_count} workers needed</span>
              </div>
              <div className="flex items-center gap-2 text-lg font-bold text-coral-600">
                <IndianRupee className="w-5 h-5" />
                <span>{post.rate_per_person}/person</span>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
            <p className="text-gray-600">{post.description}</p>
          </div>
        </div>

        {/* Creator Info */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-900 mb-3">Posted By</h3>
          <div className="flex items-center gap-3">
            <Avatar className="w-12 h-12">
              <AvatarImage src={post.creator?.avatar_url} />
              <AvatarFallback className="bg-coral-100 text-coral-700">
                {post.creator?.name?.charAt(0) || 'U'}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-gray-900">{post.creator?.name}</p>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Phone className="w-4 h-4" />
                <span>{post.creator?.phone}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Worker Interest Button (for non-creators) */}
        {!isCreator && post.status === 'OPEN' && (
          <Button
            data-testid="interest-toggle-button"
            onClick={() => interestMutation.mutate()}
            disabled={interestMutation.isPending}
            className={`w-full h-12 ${
              isInterested
                ? 'bg-gray-500 hover:bg-gray-600'
                : 'bg-coral-500 hover:bg-coral-600'
            } text-white`}
          >
            {interestMutation.isPending
              ? 'Processing...'
              : isInterested
              ? 'Remove Interest'
              : "I'm Interested"}
          </Button>
        )}

        {/* Creator Actions */}
        {isCreator && (
          <>
            {/* Status Update */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-3">Update Status</h3>
              <Select
                data-testid="status-select"
                onValueChange={(value) => statusMutation.mutate(value)}
                disabled={statusMutation.isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Change status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPEN">Reopen</SelectItem>
                  <SelectItem value="COMPLETED">Mark Completed</SelectItem>
                  <SelectItem value="CANCELLED">Cancel</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Interested Workers */}
            {post.interested_users_details && post.interested_users_details.length > 0 && (
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                <h3 className="font-semibold text-gray-900 mb-3">
                  Interested Workers ({post.interested_users_details.length})
                </h3>
                <div className="space-y-3" data-testid="interested-workers-list">
                  {post.interested_users_details.map((worker) => (
                    <div
                      key={worker.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={worker.avatar_url} />
                          <AvatarFallback className="bg-mint-100 text-gray-700">
                            {worker.name?.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-gray-900">{worker.name}</p>
                          <p className="text-xs text-gray-500">{worker.phone}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          data-testid={`accept-worker-${worker.id}`}
                          size="sm"
                          onClick={() => assignMutation.mutate(worker.id)}
                          disabled={assignMutation.isPending}
                          className="bg-green-500 hover:bg-green-600 text-white"
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          data-testid={`reject-worker-${worker.id}`}
                          size="sm"
                          onClick={() => rejectMutation.mutate(worker.id)}
                          disabled={rejectMutation.isPending}
                          variant="destructive"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assigned Workers */}
            {post.assigned_users_details && post.assigned_users_details.length > 0 && (
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                <h3 className="font-semibold text-gray-900 mb-3">
                  Assigned Workers ({post.assigned_users_details.length}/{post.worker_count})
                </h3>
                <div className="space-y-3" data-testid="assigned-workers-list">
                  {post.assigned_users_details.map((worker) => (
                    <div
                      key={worker.id}
                      className="flex items-center gap-3 p-3 bg-green-50 rounded-lg"
                    >
                      <Avatar className="w-10 h-10">
                        <AvatarImage src={worker.avatar_url} />
                        <AvatarFallback className="bg-mint-100 text-gray-700">
                          {worker.name?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-gray-900">{worker.name}</p>
                        <p className="text-xs text-gray-500">{worker.phone}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Assignment Status for Workers */}
        {!isCreator && isAssigned && (
          <div className="bg-green-50 rounded-xl p-4 border border-green-200">
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-green-600" />
              <p className="font-semibold text-green-900">You've been assigned to this job!</p>
            </div>
            <p className="text-sm text-green-700 mt-1">Check the chat for coordination details.</p>
          </div>
        )}
      </div>
    </PageLayout>
  );
};

export default PostDetail;
