import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE_URL = `${BACKEND_URL}/api/v1`;

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and not already retried, try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refresh_token: refreshToken,
          });

          const { access_token, refresh_token } = response.data;
          localStorage.setItem('accessToken', access_token);
          localStorage.setItem('refreshToken', refresh_token);

          // Retry original request
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;

// Auth APIs
export const authAPI = {
  register: (data) => apiClient.post('/auth/register', data),
  login: (data) => apiClient.post('/auth/login', data),
  getMe: () => apiClient.get('/auth/me'),
};

// User APIs
export const userAPI = {
  getProfile: () => apiClient.get('/users/me'),
  updateProfile: (data) => apiClient.patch('/users/me', data),
  updateAvatar: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.patch('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// Post APIs
export const postAPI = {
  create: (data) => apiClient.post('/posts', data),
  getAll: (params) => apiClient.get('/posts', { params }),
  getById: (id) => apiClient.get(`/posts/${id}`),
  toggleInterest: (id) => apiClient.patch(`/posts/${id}/interest`),
  getMyCreated: () => apiClient.get('/posts/my/created'),
  getMyInterested: () => apiClient.get('/posts/my/interested'),
  assignWorker: (postId, userId) => apiClient.patch(`/posts/${postId}/assign/${userId}`),
  rejectWorker: (postId, userId) => apiClient.delete(`/posts/${postId}/interested/${userId}`),
  updateStatus: (postId, status) => apiClient.patch(`/posts/${postId}/status`, { status }),
};

// Chat APIs
export const chatAPI = {
  getAll: () => apiClient.get('/chats'),
  getById: (id) => apiClient.get(`/chats/${id}`),
  getMessages: (id, params) => apiClient.get(`/chats/${id}/messages`, { params }),
  sendMessage: (id, content) => apiClient.post(`/chats/${id}/messages`, { content }),
};