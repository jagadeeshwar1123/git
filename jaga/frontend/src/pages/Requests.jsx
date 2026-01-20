import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageLayout from '@/components/PageLayout';
import PostCard from '@/components/PostCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { postAPI } from '@/services/api';
import { FileText, Heart } from 'lucide-react';

const Requests = () => {
  const [activeTab, setActiveTab] = useState('created');

  const { data: myPosts, isLoading: loadingCreated, refetch: refetchCreated } = useQuery({
    queryKey: ['myPosts'],
    queryFn: () => postAPI.getMyCreated().then((res) => res.data),
  });

  const { data: interestedPosts, isLoading: loadingInterested, refetch: refetchInterested } = useQuery({
    queryKey: ['interestedPosts'],
    queryFn: () => postAPI.getMyInterested().then((res) => res.data),
  });

  return (
    <PageLayout title="My Requests">
      <div className="p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full grid grid-cols-2 h-12 bg-gray-100">
            <TabsTrigger
              data-testid="my-posts-tab"
              value="created"
              className="data-[state=active]:bg-coral-500 data-[state=active]:text-white"
            >
              <FileText className="w-4 h-4 mr-2" />
              My Posts
            </TabsTrigger>
            <TabsTrigger
              data-testid="interested-tab"
              value="interested"
              className="data-[state=active]:bg-coral-500 data-[state=active]:text-white"
            >
              <Heart className="w-4 h-4 mr-2" />
              Interested
            </TabsTrigger>
          </TabsList>

          {/* My Created Posts */}
          <TabsContent value="created" className="mt-4">
            {loadingCreated ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-48 rounded-xl" />
                ))}
              </div>
            ) : myPosts && myPosts.length > 0 ? (
              <div className="space-y-4" data-testid="my-posts-list">
                {myPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    showInterestButton={false}
                    onInterestToggle={refetchCreated}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-500">No posts yet</p>
                <p className="text-sm text-gray-400 mt-1">Create your first job post</p>
              </div>
            )}
          </TabsContent>

          {/* Interested Posts */}
          <TabsContent value="interested" className="mt-4">
            {loadingInterested ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-48 rounded-xl" />
                ))}
              </div>
            ) : interestedPosts && interestedPosts.length > 0 ? (
              <div className="space-y-4" data-testid="interested-posts-list">
                {interestedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    showInterestButton={false}
                    onInterestToggle={refetchInterested}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Heart className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-500">No interested jobs</p>
                <p className="text-sm text-gray-400 mt-1">Browse jobs and show your interest</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </PageLayout>
  );
};

export default Requests;
