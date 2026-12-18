import { env } from './env.js';
import { Candidate, models, lockModels } from '../models.js';

const mongoose = Candidate.base; // the mongoose instance the backend models were compiled with
let locked = false;

/** Connects with the existing backend models. Write operations on them are disabled (see models.js). */
export async function connectDatabase(uri = env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set in mcp/.env');
  if (!locked) { lockModels(); locked = true; }
  // autoIndex/autoCreate off: this process must never create indexes or collections.
  mongoose.set('autoIndex', false);
  mongoose.set('autoCreate', false);
  mongoose.set('strictQuery', true);
  mongoose.set('bufferTimeoutMS', 2000); // fail fast instead of hanging when the database is unreachable
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    autoIndex: false,
    autoCreate: false,
    maxPoolSize: 5,
    appName: env.MCP_SERVER_NAME,
  });
  return mongoose.connection.name;
}

export const databaseName = () => mongoose.connection.name;
export const isDatabaseUp = () => mongoose.connection.readyState === 1;
export async function disconnectDatabase() { await mongoose.disconnect(); }
export { models, mongoose };
