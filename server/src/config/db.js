import mongoose from 'mongoose';
import env from './env.js';
import logger from './logger.js';


mongoose.set('strictQuery', true);

export const dbState = { supportsTransactions: false };

export async function connectDB(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 20, autoIndex: true });
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    dbState.supportsTransactions = Boolean(hello.setName) || hello.msg === 'isdbgrid';
  } catch {
    dbState.supportsTransactions = false;
  }
  logger.info(`MongoDB connected (${mongoose.connection.name}); transactions ${dbState.supportsTransactions ? 'ENABLED' : 'DISABLED (standalone - compensating rollbacks used)'}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

/**
 * Run fn(session) inside a transaction when the deployment supports it (replica set / sharded).
 * On standalone servers fn(null) is called and callers must rely on their compensating logic.
 */
export async function runInTransaction(fn) {
  if (!dbState.supportsTransactions) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await fn(session); }, {
      readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
    });
    return result;
  } finally {
    await session.endSession();
  }
}
