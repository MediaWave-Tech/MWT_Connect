import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServerInstance = null;

export async function startEmbeddedMongo() {
  if (memoryServerInstance) {
    return memoryServerInstance.getUri();
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const dbPath = path.resolve(__dirname, '../../.mongo-data');
  fs.mkdirSync(dbPath, { recursive: true });

  memoryServerInstance = await MongoMemoryServer.create({
    instance: {
      dbName: 'mwt_connect',
      dbPath,
      storageEngine: 'wiredTiger',
    },
  });

  return memoryServerInstance.getUri();
}

export async function stopEmbeddedMongo() {
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
