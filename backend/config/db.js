import mongoose from 'mongoose';
import { env } from './env.js';

export const dbState = { supportsTransactions: false };

/** Connect and detect whether the server can run multi-document transactions (replica set / mongos). */
export async function connectDB(uri = env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    dbState.supportsTransactions = !!(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    dbState.supportsTransactions = false;
  }
  return mongoose.connection;
}

export const disconnectDB = () => mongoose.disconnect();
