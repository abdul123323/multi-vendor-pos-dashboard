import { AppError } from '@/api/errorHandler';

/**
 * Placeholder for real API methods.
 *
 * Endpoint URLs, request payloads and response schemas are intentionally NOT
 * defined: they will be implemented from the backend documentation. Until
 * then, any real-API call fails loudly instead of guessing a contract.
 *
 * Usage when docs arrive (example shape only):
 *   list: (params) => axiosClient.get(<documented path>, { params }).then((r) => <documented mapping>)
 */
export const apiNotReady = (name) => async () => {
  throw new AppError(`${name}: real API integration pending backend documentation. Set VITE_USE_MOCK=true to use mock data.`, {
    code: 'API_NOT_INTEGRATED',
  });
};

/** Build a stub object where every listed method throws apiNotReady */
export const apiStub = (serviceName, methods) =>
  Object.fromEntries(methods.map((m) => [m, apiNotReady(`${serviceName}.${m}`)]));
