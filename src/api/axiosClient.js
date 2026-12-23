import axios from 'axios';
import { API_CONFIG } from './config';
import { normalizeError } from './errorHandler';
import { tokenStorage } from './tokenStorage';

/**
 * Shared Axios instance for all real API services.
 *
 * NOTE: No endpoints are defined here on purpose. Endpoint paths, payloads and
 * response shapes will be added inside src/services/* once the backend
 * developer supplies the API documentation.
 */
const axiosClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

// ---- Request interceptor: attach JWT access token -------------------------
axiosClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---- Response interceptor: normalise errors, handle 401 -------------------
// Token refresh is prepared but intentionally inactive: the refresh endpoint
// and its contract are unknown until the backend documentation is provided.
// Implement `refreshAccessToken` in authService and register it below.
let refreshHandler = null;
let isRefreshing = false;
let queue = [];

export const registerRefreshHandler = (fn) => {
  refreshHandler = fn;
};

const onUnauthorized = () => {
  tokenStorage.clear();
  window.dispatchEvent(new CustomEvent('rp:unauthorized'));
};

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    // credentials errors on the public auth endpoints are shown by the form, not treated as an expired session
    const isPublicAuth = /\/auth\/(login|register|forgot-password|reset-password)/.test(original?.url || '');
    if (error.response?.status === 401 && original && !original._retry && !isPublicAuth) {
      if (!refreshHandler) {
        onUnauthorized();
        return Promise.reject(normalizeError(error));
      }
      if (isRefreshing) {
        return new Promise((resolve, reject) => queue.push({ resolve, reject })).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return axiosClient(original);
        });
      }
      original._retry = true;
      isRefreshing = true;
      try {
        const token = await refreshHandler();
        queue.forEach((p) => p.resolve(token));
        original.headers.Authorization = `Bearer ${token}`;
        return axiosClient(original);
      } catch (e) {
        queue.forEach((p) => p.reject(e));
        onUnauthorized();
        return Promise.reject(normalizeError(e));
      } finally {
        queue = [];
        isRefreshing = false;
      }
    }
    return Promise.reject(normalizeError(error));
  },
);

export default axiosClient;
