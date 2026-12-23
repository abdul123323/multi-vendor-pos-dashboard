/**
 * Runtime API configuration, read from Vite environment variables.
 * See .env.example for available keys.
 */
export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 20000,
  useMock: (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false',
  mockDelay: Number(import.meta.env.VITE_MOCK_DELAY ?? 250),
};
