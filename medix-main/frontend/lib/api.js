import axios from 'axios';

// API base URL
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Create axios instance
const api = axios.create({
    baseURL: `${API_URL}/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor - add auth token
api.interceptors.request.use(
    (config) => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor - handle errors
api.interceptors.response.use(
    (response) => response.data,
    (error) => {
        if (error.response?.status === 401) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login';
            }
        }

        return Promise.reject(error.response?.data || error.message);
    }
);

// Auth API
export const authAPI = {
    register: (userData) => api.post('/auth/register', userData),
    login: (credentials) => api.post('/auth/login', credentials),
    getMe: () => api.get('/auth/me'),
};

// Profile API
export const profileAPI = {
    getProfile: () => api.get('/profile'),
    updateProfile: (data) => api.put('/profile', data),
    uploadPhoto: (formData) => api.post('/profile/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    getAccessLogs: () => api.get('/profile/access-logs'),
    getHealthSummary: () => api.get('/profile/health-summary'),
    accessByCode: (code) => axios.get(`${API_URL}/api/profile/access-by-code/${code}`).then(res => res.data),
};

// Records API
export const recordsAPI = {
    upload: (formData) => api.post('/records/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    getAll: () => api.get('/records'),
    getById: (id) => api.get(`/records/${id}`),
    delete: (id) => api.delete(`/records/${id}`),
    getTimeline: () => api.get('/records/user/timeline'),
};

// Emergency API
export const emergencyAPI = {
    getByPulseId: (pulseId) => axios.get(`${API_URL}/api/emergency/${pulseId}`).then(res => res.data),
    sendSOS: (data) => axios.post(`${API_URL}/api/emergency/sos`, data).then(res => res.data),
    downloadCard: (pulseId) => `${API_URL}/api/emergency/card/${pulseId}`,
};

// Hospital API
export const hospitalAPI = {
    scanQR: (pulseId, data) => axios.post(`${API_URL}/api/hospital/scan/${pulseId}`, data).then(res => res.data),
    requestAccess: (data) => axios.post(`${API_URL}/api/hospital/request-access`, data).then(res => res.data),
    verifyOTP: (data) => axios.post(`${API_URL}/api/hospital/verify-otp`, data).then(res => res.data),
    getPatient: (pulseId, consentId) => axios.get(`${API_URL}/api/hospital/patient/${pulseId}?consentId=${consentId}`).then(res => res.data),
    uploadRecord: (formData) => axios.post(`${API_URL}/api/hospital/upload-record`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }).then(res => res.data),
};

// RAG Pre-Diagnosis API
export const ragAPI = {
    ingest: (formData) => api.post('/rag/upload-and-ingest', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    getPreDiagnosis: (data) => api.post('/rag/prediagnosis', data),
    getQuestions: (data) => api.post('/rag/questions', data),
    checkHealth: () => api.get('/rag/health'),
};

export default api;
