// frontend/src/api.js
// Centralized axios instance with baseURL to backend
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'https://personal-budget-tracker-n05u.onrender.com/api',
  headers: { 'Content-Type': 'application/json' },
});

// attach bearer token from localStorage
api.interceptors.request.use((config) => {
  // Only add the token if the request is going to our API
  if (config.baseURL?.includes(process.env.REACT_APP_API_URL || 'personal-budget-tracker-n05u.onrender.com')) {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
}, (err) => Promise.reject(err));

export default api;
