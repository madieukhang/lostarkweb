import { MongoClient } from 'mongodb';

const CLIENT_OPTIONS = {
  serverMonitoringMode: 'poll',
  maxPoolSize: 1,
  minPoolSize: 0,
  maxConnecting: 1,
  autoSelectFamily: false,
  connectTimeoutMS: 8000,
  serverSelectionTimeoutMS: 8000,
  socketTimeoutMS: 10000,
};

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getErrorCode(error, env) {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (!env.MONGODB_URI || !env.MONGODB_DB || !env.MONGODB_COLLECTION) return 'MONGODB_CONFIG';
  if (message.includes('authentication') || message.includes('bad auth')) return 'MONGODB_AUTH';
  if (message.includes('timeout') || message.includes('server selection')) return 'MONGODB_TIMEOUT';
  return 'MONGODB_CONNECTION';
}

export function serializeMongoError(error, env) {
  const code = getErrorCode(error, env);
  const details = {
    code,
    name: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error ? error.message : String(error),
  };
  const servers = error?.reason?.servers;
  if (servers && typeof servers.entries === 'function') {
    details.servers = Array.from(servers.entries()).map(([address, desc]) => ({
      address,
      type: desc?.type,
      error: desc?.error ? `${desc.error.name}: ${desc.error.message}` : null,
    }));
  }
  return details;
}

export async function withCollection(env, waitUntil, callback) {
  if (!env.MONGODB_URI || !env.MONGODB_DB || !env.MONGODB_COLLECTION) {
    throw new Error('Required MongoDB environment variables are missing.');
  }

  const client = new MongoClient(env.MONGODB_URI, CLIENT_OPTIONS);
  try {
    await client.connect();
    const collection = client.db(env.MONGODB_DB).collection(env.MONGODB_COLLECTION);
    return await callback(collection);
  } finally {
    const closing = client.close().catch(() => {});
    if (typeof waitUntil === 'function') {
      waitUntil(closing);
    } else {
      await closing;
    }
  }
}
