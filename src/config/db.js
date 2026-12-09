import mongoose from 'mongoose';
import { env } from './env.js';

export const dbState = { supportsTransactions: false };

export async function connectDB(uri = env.dbUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  // Las transacciones solo existen en replica sets (Atlas lo es); en un mongod local standalone no.
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    dbState.supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    dbState.supportsTransactions = false;
  }
  console.log(
    `[db] Conectado a "${mongoose.connection.name}" (${env.nodeEnv}) - transacciones: ${dbState.supportsTransactions ? 'sí' : 'no'}`
  );
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

/**
 * Ejecuta fn dentro de una transacción si el servidor la soporta.
 * fn recibe la sesión (o null) y debe pasarla a cada operación.
 */
export async function runInTransaction(fn) {
  if (!dbState.supportsTransactions) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
