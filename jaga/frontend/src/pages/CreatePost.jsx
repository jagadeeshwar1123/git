import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageLayout from '@/components/PageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { postAPI } from '@/services/api';
import { toast } from 'sonner';

const CreatePost = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    address: '',
    date: '',
    time: '',
    worker_count: '',
    rate_per_person: '',
    description: '',
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await postAPI.create({
        ...formData,
        worker_count: parseInt(formData.worker_count),
        rate_per_person: parseFloat(formData.rate_per_person),
      });
      toast.success('Job posted successfully!');
      navigate('/requests');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create post');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout title="Create Job Post" showBack={true}>
      <div className="p-4">
        <form onSubmit={handleSubmit} className="space-y-5 bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div>
            <Label htmlFor="title" data-testid="title-label">Job Title *</Label>
            <Input
              id="title"
              data-testid="title-input"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Wedding Catering Help"
              required
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="address" data-testid="address-label">Location *</Label>
            <Input
              id="address"
              data-testid="address-input"
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder="Full address"
              required
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date" data-testid="date-label">Date *</Label>
              <Input
                id="date"
                data-testid="date-input"
                name="date"
                type="date"
                value={formData.date}
                onChange={handleChange}
                required
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="time" data-testid="time-label">Time *</Label>
              <Input
                id="time"
                data-testid="time-input"
                name="time"
                type="time"
                value={formData.time}
                onChange={handleChange}
                required
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="worker_count" data-testid="worker-count-label">Workers Needed *</Label>
              <Input
                id="worker_count"
                data-testid="worker-count-input"
                name="worker_count"
                type="number"
                min="1"
                value={formData.worker_count}
                onChange={handleChange}
                placeholder="5"
                required
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="rate_per_person" data-testid="rate-label">Rate per Person (₹) *</Label>
              <Input
                id="rate_per_person"
                data-testid="rate-input"
                name="rate_per_person"
                type="number"
                min="0"
                step="0.01"
                value={formData.rate_per_person}
                onChange={handleChange}
                placeholder="500"
                required
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="description" data-testid="description-label">Description *</Label>
            <Textarea
              id="description"
              data-testid="description-input"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Provide details about the job..."
              rows={4}
              required
              className="mt-1"
            />
          </div>

          <Button
            data-testid="create-post-button"
            type="submit"
            disabled={loading}
            className="w-full bg-coral-500 hover:bg-coral-600 text-white h-12"
          >
            {loading ? 'Creating...' : 'Post Job'}
          </Button>
        </form>
      </div>
    </PageLayout>
  );
};

export default CreatePost;
