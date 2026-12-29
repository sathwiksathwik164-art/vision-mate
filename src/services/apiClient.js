import axios from 'axios';

/**
 * Pre-configured Axios HTTP client instance for VisionMate AI.
 * Ready for Phase 2 API and AI endpoint integrations.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://api.visionmate.ai/v1',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor placeholder
apiClient.interceptors.request.use(
  (config) => {
    // Inject auth or API keys when backend is implemented
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor placeholder
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('[VisionMate API Error]:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export default apiClient;
