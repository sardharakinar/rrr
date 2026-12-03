import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { ensureIndexes } from '../../src/db/mongoose.js';
import '../../src/models/user.model.js';

let server: MongoMemoryServer | undefined;

export async function startTestDb(): Promise<void> {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  await ensureIndexes();
}

export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
  await server?.stop();
  server = undefined;
}

export async function clearTestDb(): Promise<void> {
  const collections = await mongoose.connection.db?.collections();
  await Promise.all((collections ?? []).map((collection) => collection.deleteMany({})));
}
