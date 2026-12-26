import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 8000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired login sends the user back to the login page
api.interceptors.response.use(undefined, (error) => {
  const expired = error.response?.status === 401 && !error.config.url.startsWith('/auth/');
  if (expired) {
    localStorage.removeItem('token');
    window.location.assign('/login');
  }
  return Promise.reject(error);
});

export const getHealth = () => api.get('/health').then((res) => res.data);
export default api;
