/** Operational error that is safe to show to API clients. */
export class AppError extends Error {
  constructor(message, status = 400, { code = 'ERROR', fieldErrors = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.isOperational = true;
  }
}
export const notFound = (what = 'Resource') => new AppError(`${what} not found`, 404, { code: 'NOT_FOUND' });
export const forbidden = (msg = 'You do not have permission to perform this action') => new AppError(msg, 403, { code: 'FORBIDDEN' });
export const unprocessable = (msg, fieldErrors = null, code = 'VALIDATION') => new AppError(msg, 422, { code, fieldErrors });
