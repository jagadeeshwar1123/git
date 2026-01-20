import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageLayout from '@/components/PageLayout';
import PostCard from '@/components/PostCard';
import { Input } from '@/components/ui/input';
import { Search, MapPin } from 'lucide-react';
import { postAPI } from '@/services/api';
import { Skeleton } from '@/components/ui/skeleton';

const Home = () => {
  const [search, setSearch] = useState('');

  const { data: posts, isLoading, refetch } = useQuery({
    queryKey: ['posts', search],
    queryFn: () => postAPI.getAll({ search: search || undefined }).then((res) => res.data),
  });

  return (
    <PageLayout title="Catering-Boyzz">
      <div className="p-4 space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            data-testid="search-input"
            type="text"
            placeholder="Search by title or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-12 bg-white"
          />
        </div>

        {/* Map Preview Placeholder */}
        <div className="bg-gradient-to-br from-mint-100 to-coral-50 rounded-xl p-6 border border-gray-100">
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="w-5 h-5 text-coral-500" />
            <h2 className="font-semibold text-gray-900">Nearby Jobs</h2>
          </div>
          <p className="text-sm text-gray-600">
            Showing jobs near your location. Tap on any job to view details.
          </p>
        </div>

        {/* Posts List */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-3">Available Jobs</h3>
          
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-xl" />
              ))}
            </div>
          ) : posts && posts.length > 0 ? (
            <div className="space-y-4" data-testid="posts-list">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  showInterestButton={true}
                  onInterestToggle={refetch}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-500">No jobs available at the moment</p>
              <p className="text-sm text-gray-400 mt-1">Check back later for new opportunities</p>
            </div>
          )}
        </div>
      </div>
    </PageLayout>
  );
};

export default Home;
