import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import PageLayout from '@/components/PageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Star, Phone, Calendar, Briefcase, Camera, LogOut, Edit2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { userAPI } from '@/services/api';
import { toast } from 'sonner';
import { format } from 'date-fns';

const Profile = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');

  const updateProfileMutation = useMutation({
    mutationFn: (data) => userAPI.updateProfile(data),
    onSuccess: (response) => {
      updateUser(response.data);
      toast.success('Profile updated successfully');
      setIsEditing(false);
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to update profile');
    },
  });

  const updateAvatarMutation = useMutation({
    mutationFn: (file) => userAPI.updateAvatar(file),
    onSuccess: (response) => {
      updateUser(response.data);
      toast.success('Avatar updated successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || 'Failed to update avatar');
    },
  });

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB');
        return;
      }
      updateAvatarMutation.mutate(file);
    }
  };

  const handleSaveProfile = () => {
    if (name.trim()) {
      updateProfileMutation.mutate({ name: name.trim() });
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) {
    return null;
  }

  return (
    <PageLayout title="Profile">
      <div className="p-4 space-y-4">
        {/* Profile Header */}
        <div className="bg-gradient-to-br from-coral-50 to-mint-100 rounded-xl p-6 text-center" data-testid="profile-header">
          <div className="relative inline-block mb-4">
            <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
              <AvatarImage src={user.avatar_url} />
              <AvatarFallback className="bg-coral-500 text-white text-3xl">
                {user.name?.charAt(0) || 'U'}
              </AvatarFallback>
            </Avatar>
            <button
              data-testid="avatar-upload-button"
              onClick={handleAvatarClick}
              disabled={updateAvatarMutation.isPending}
              className="absolute bottom-0 right-0 bg-coral-500 hover:bg-coral-600 text-white rounded-full p-2 shadow-lg transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {isEditing ? (
            <div className="space-y-3">
              <Input
                data-testid="name-edit-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-center bg-white"
              />
              <div className="flex gap-2 justify-center">
                <Button
                  data-testid="save-name-button"
                  onClick={handleSaveProfile}
                  disabled={updateProfileMutation.isPending}
                  size="sm"
                  className="bg-coral-500 hover:bg-coral-600 text-white"
                >
                  Save
                </Button>
                <Button
                  data-testid="cancel-edit-button"
                  onClick={() => {
                    setName(user.name);
                    setIsEditing(false);
                  }}
                  size="sm"
                  variant="outline"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-gray-900">{user.name}</h2>
              <Button
                data-testid="edit-name-button"
                onClick={() => setIsEditing(true)}
                size="sm"
                variant="ghost"
                className="mt-2"
              >
                <Edit2 className="w-4 h-4 mr-2" />
                Edit Name
              </Button>
            </>
          )}

          <div className="flex items-center justify-center gap-2 mt-2 text-gray-600">
            <Phone className="w-4 h-4" />
            <span>{user.phone}</span>
          </div>
        </div>

        {/* Stats */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-900 mb-4">Statistics</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-center gap-1 text-gold-500 mb-2">
                <Star className="w-5 h-5 fill-current" />
                <span className="text-2xl font-bold">{user.rating.toFixed(1)}</span>
              </div>
              <p className="text-sm text-gray-600">Rating</p>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-center gap-1 mb-2">
                <Briefcase className="w-5 h-5 text-coral-500" />
                <span className="text-2xl font-bold text-gray-900">{user.completed_jobs}</span>
              </div>
              <p className="text-sm text-gray-600">Completed Jobs</p>
            </div>
          </div>
        </div>

        {/* Account Info */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-900 mb-4">Account Info</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-gray-600">
              <Calendar className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">Member Since</p>
                <p className="font-medium text-gray-900">
                  {format(new Date(user.created_at), 'MMMM dd, yyyy')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Logout Button */}
        <Separator className="my-4" />
        <Button
          data-testid="logout-button"
          onClick={handleLogout}
          variant="outline"
          className="w-full h-12 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="w-5 h-5 mr-2" />
          Log Out
        </Button>
      </div>
    </PageLayout>
  );
};

export default Profile;
