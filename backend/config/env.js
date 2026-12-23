import 'dotenv/config';

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env and fill it in.`);
  return v;
};

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProd,
  PORT: Number(process.env.PORT) || 8000,
  MONGODB_URI: required('MONGODB_URI', isProd ? undefined : 'mongodb://127.0.0.1:27017/retailpro'),
  JWT_SECRET: required('JWT_SECRET', isProd ? undefined : 'dev-only-insecure-secret-change-me'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  PASSWORD_MIN_LENGTH: Number(process.env.PASSWORD_MIN_LENGTH) || 6,
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS) || 10,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  EXPOSE_RESET_TOKEN: process.env.EXPOSE_RESET_TOKEN === 'true' && !isProd,
  AUTH_RATE_LIMIT_MAX: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
};

if (isProd && env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters in production');
