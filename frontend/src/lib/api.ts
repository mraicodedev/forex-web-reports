import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

// Auth
export const authAPI = {
  register: (data: { email: string; name: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  updateSettings: (data: { provider: string; apiKey: string; model: string }) =>
    api.put('/auth/settings', data),
};

// Import
export const importAPI = {
  upload: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  execute: (file: File, fieldMapping: Record<string, string>, name: string, sourceFormat: string, initialBalance: number) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fieldMapping', JSON.stringify(fieldMapping));
    formData.append('name', name);
    formData.append('sourceFormat', sourceFormat);
    formData.append('initialBalance', String(initialBalance));
    return api.post('/import/execute', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// Backtests
export const backtestAPI = {
  list: () => api.get('/backtests'),
  get: (id: string) => api.get(`/backtests/${id}`),
  delete: (id: string) => api.delete(`/backtests/${id}`),
  trades: (id: string) => api.get(`/backtests/${id}/trades`),
  tradesPaginated: (id: string, params: any) => api.get(`/backtests/${id}/trades-paginated`, { params }),
};

// Analytics
export const analyticsAPI = {
  overview: (id: string, params?: { startDate?: string; endDate?: string }) => api.get(`/analytics/${id}/overview`, { params }),
  timeAnalysis: (id: string, params?: { startDate?: string; endDate?: string }) => api.get(`/analytics/${id}/time-analysis`, { params }),
  riskAnalysis: (id: string, params?: { startDate?: string; endDate?: string }) => api.get(`/analytics/${id}/risk-analysis`, { params }),
  advanced: (id: string, params?: { startDate?: string; endDate?: string }) => api.get(`/analytics/${id}/advanced`, { params }),
};

// AI
export const aiAPI = {
  analyze: (backtestId: string) => api.post(`/ai/analyze/${backtestId}`),
  chat: (backtestId: string, messages: { role: string; content: string }[]) =>
    api.post(`/ai/chat/${backtestId}`, { messages }),
};

export default api;
