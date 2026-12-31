import { connect } from 'cloudflare:sockets';
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import dns from 'node:dns';
import { BSON, Binary, Long, ObjectId } from 'bson';

export { ObjectId };

const CONNECT_TIMEOUT_MS = 8000;
const SOCKET_TIMEOUT_MS = 10000;
const OP_MSG = 2013;
const MAX_MESSAGE_BYTES = 48 * 1024 * 1024;
const DEFAULT_PORT = 27017;
const NOT_PRIMARY_CODES = new Set([10107, 13435, 13436]);

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getErrorCode(error, env) {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (!env.MONGODB_URI || !env.MONGODB_DB || !env.MONGODB_COLLECTION) return 'MONGODB_CONFIG';
  if (message.includes('authentication') || message.includes('bad auth') || message.includes('scram')) {
    return 'MONGODB_AUTH';
  }
  if (message.includes('timeout') || message.includes('server selection')) return 'MONGODB_TIMEOUT';
  return 'MONGODB_CONNECTION';
}

export function serializeMongoError(error, env) {
  return {
    code: getErrorCode(error, env),
    name: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error ? error.message : String(error),
  };
}

function withTimeout(promise, ms, message) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(message));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

function parseHostPort(entry) {
  const trimmed = entry.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('[')) {
    const endBracket = trimmed.indexOf(']');
    if (endBracket < 0) return null;
    const host = trimmed.slice(1, endBracket);
    const rest = trimmed.slice(endBracket + 1);
    const port = rest.startsWith(':') ? Number(rest.slice(1)) : DEFAULT_PORT;
    if (!host || !Number.isInteger(port) || port <= 0 || port > 65535) return null;
    return { host, port };
  }
  const colonIndex = trimmed.lastIndexOf(':');
  if (colonIndex > 0) {
    const host = trimmed.slice(0, colonIndex);
    const port = Number(trimmed.slice(colonIndex + 1));
    if (!host || !Number.isInteger(port) || port <= 0 || port > 65535) return null;
    return { host, port };
  }
  return { host: trimmed, port: DEFAULT_PORT };
}

async function parseMongoUri(rawUri) {
  const trimmed = rawUri.trim();
  let isSrv = false;
  let rest = '';

  if (trimmed.startsWith('mongodb+srv://')) {
    isSrv = true;
    rest = trimmed.slice('mongodb+srv://'.length);
  } else if (trimmed.startsWith('mongodb://')) {
    rest = trimmed.slice('mongodb://'.length);
  } else {
    throw new Error('Invalid MONGODB_URI scheme.');
  }

  const queryIndex = rest.indexOf('?');
  const authorityAndPath = queryIndex >= 0 ? rest.slice(0, queryIndex) : rest;
  const queryString = queryIndex >= 0 ? rest.slice(queryIndex + 1) : '';

  const slashIndex = authorityAndPath.indexOf('/');
  const authority = slashIndex >= 0 ? authorityAndPath.slice(0, slashIndex) : authorityAndPath;
  const dbFromPath = slashIndex >= 0 ? decodeURIComponent(authorityAndPath.slice(slashIndex + 1)) : '';

  const atIndex = authority.lastIndexOf('@');
  const userInfo = atIndex >= 0 ? authority.slice(0, atIndex) : '';
  const hostListPart = atIndex >= 0 ? authority.slice(atIndex + 1) : authority;

  let username = null;
  let password = '';
  if (userInfo) {
    const colonIndex = userInfo.indexOf(':');
    if (colonIndex >= 0) {
      username = decodeURIComponent(userInfo.slice(0, colonIndex));
      password = decodeURIComponent(userInfo.slice(colonIndex + 1));
    } else {
      username = decodeURIComponent(userInfo);
    }
  }

  const params = new Map();
  let hosts = [];

  if (isSrv) {
    const srvHost = hostListPart.split(',')[0].trim().replace(/:\d+$/, '');
    if (!srvHost) {
      throw new Error('Missing host in mongodb+srv URI.');
    }
    const [srvRecords, txtRecords] = await Promise.all([
      withTimeout(dns.promises.resolveSrv(`_mongodb._tcp.${srvHost}`), CONNECT_TIMEOUT_MS, 'DNS SRV timeout'),
      dns.promises.resolveTxt(srvHost).catch(() => []),
    ]);

    for (const chunks of txtRecords) {
      const txtParams = new URLSearchParams(chunks.join(''));
      for (const [key, value] of txtParams.entries()) {
        params.set(key.toLowerCase(), value);
      }
    }

    hosts = srvRecords
      .map((record) => ({ host: record.name.replace(/\.$/, ''), port: record.port || DEFAULT_PORT }))
      .filter((item) => item.host);
  } else {
    hosts = hostListPart.split(',').map(parseHostPort).filter(Boolean);
  }

  if (queryString) {
    const explicitParams = new URLSearchParams(queryString);
    for (const [key, value] of explicitParams.entries()) {
      params.set(key.toLowerCase(), value);
    }
  }

  if (hosts.length === 0) {
    throw new Error('No MongoDB hosts found in MONGODB_URI.');
  }

  const authSource = params.get('authsource') || dbFromPath || 'admin';
  const authMechanism = params.get('authmechanism') ? params.get('authmechanism').toUpperCase() : null;
  const tlsParam = params.get('tls');
  const sslParam = params.get('ssl');
  const useTls =
    tlsParam === 'false' || sslParam === 'false'
      ? false
      : isSrv || tlsParam === 'true' || sslParam === 'true';

  return {
    username,
    password,
    hosts,
    authSource,
    authMechanism,
    useTls,
  };
}

class MongoWireConnection {
  constructor(socket) {
    this.socket = socket;
    this.writer = socket.writable.getWriter();
    this.reader = socket.readable.getReader();
    this.buf = new Uint8Array(0);
    this.requestId = 0;
    this._queue = Promise.resolve();
  }

  static async open({ host, port, useTls }) {
    const socket = connect({ hostname: host, port }, { secureTransport: useTls ? 'on' : 'off' });
    try {
      await withTimeout(socket.opened, CONNECT_TIMEOUT_MS, `MongoDB socket connect timeout (${host}:${port})`);
      return new MongoWireConnection(socket);
    } catch (error) {
      try {
        await socket.close();
      } catch {
        // ignore
      }
      throw error;
    }
  }

  async readExact(length) {
    while (this.buf.length < length) {
      const { value, done } = await withTimeout(
        this.reader.read(),
        SOCKET_TIMEOUT_MS,
        'MongoDB socket read timeout',
      );
      if (done || !value) {
        throw new Error('MongoDB socket closed unexpectedly while reading.');
      }
      if (this.buf.length === 0) {
        this.buf = value;
      } else {
        const merged = new Uint8Array(this.buf.length + value.length);
        merged.set(this.buf, 0);
        merged.set(value, this.buf.length);
        this.buf = merged;
      }
    }

    const out = this.buf.subarray(0, length);
    this.buf = this.buf.subarray(length);
    return out;
  }

  sendCommand(db, command) {
    const next = this._queue.then(() => this._sendCommandRaw(db, command));
    this._queue = next.catch(() => {});
    return next;
  }

  async _sendCommandRaw(db, command) {
    this.requestId += 1;
    const body = BSON.serialize({ ...command, $db: db });
    const msgLength = 21 + body.length;
    const frame = new Uint8Array(msgLength);
    const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);

    view.setInt32(0, msgLength, true);
    view.setInt32(4, this.requestId, true);
    view.setInt32(8, 0, true);
    view.setInt32(12, OP_MSG, true);
    view.setUint32(16, 0, true);
    frame[20] = 0;
    frame.set(body, 21);

    await withTimeout(this.writer.write(frame), SOCKET_TIMEOUT_MS, 'MongoDB socket write timeout');

    const lenBytes = await this.readExact(4);
    const lenView = new DataView(lenBytes.buffer, lenBytes.byteOffset, 4);
    const respLength = lenView.getInt32(0, true);
    if (respLength < 21 || respLength > MAX_MESSAGE_BYTES) {
      throw new Error(`Invalid MongoDB response message length: ${respLength}`);
    }

    const restBytes = await this.readExact(respLength - 4);
    const msg = new Uint8Array(respLength);
    msg.set(lenBytes, 0);
    msg.set(restBytes, 4);

    const msgView = new DataView(msg.buffer, msg.byteOffset, msg.byteLength);
    const opCode = msgView.getInt32(12, true);
    if (opCode !== OP_MSG) {
      throw new Error(`Unexpected MongoDB opCode: ${opCode}`);
    }
    const sectionKind = msg[20];
    if (sectionKind !== 0) {
      throw new Error(`Unsupported MongoDB OP_MSG section kind: ${sectionKind}`);
    }

    const bsonLen = msgView.getInt32(21, true);
    if (bsonLen < 5 || 21 + bsonLen > respLength) {
      throw new Error(`Invalid MongoDB BSON payload length: ${bsonLen}`);
    }

    return BSON.deserialize(msg.subarray(21, 21 + bsonLen));
  }

  async close() {
    try {
      await this.reader.cancel();
    } catch {
      // ignore
    }
    try {
      this.reader.releaseLock();
    } catch {
      // ignore
    }
    try {
      this.writer.releaseLock();
    } catch {
      // ignore
    }
    try {
      await this.socket.close();
    } catch {
      // ignore
    }
  }
}

function binaryToUtf8(payload) {
  if (payload instanceof Binary || (payload && payload.buffer instanceof Uint8Array)) {
    const end = typeof payload.position === 'number' ? payload.position : payload.buffer.byteLength;
    return Buffer.from(payload.buffer.subarray(0, end)).toString('utf8');
  }
  if (payload instanceof Uint8Array) {
    return Buffer.from(payload).toString('utf8');
  }
  return String(payload || '');
}

function parseScramFields(text) {
  const fields = new Map();
  for (const part of text.split(',')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex > 0) {
      fields.set(part.slice(0, eqIndex), part.slice(eqIndex + 1));
    }
  }
  return fields;
}

function chooseScramMechanism(requestedMechanism, supportedMechs) {
  if (requestedMechanism) {
    if (requestedMechanism === 'SCRAM-SHA-256' || requestedMechanism === 'SCRAM-SHA-1') {
      return requestedMechanism;
    }
    throw new Error(`Unsupported authMechanism: ${requestedMechanism}`);
  }
  if (Array.isArray(supportedMechs) && supportedMechs.length > 0) {
    if (supportedMechs.includes('SCRAM-SHA-256')) return 'SCRAM-SHA-256';
    if (supportedMechs.includes('SCRAM-SHA-1')) return 'SCRAM-SHA-1';
  }
  return 'SCRAM-SHA-256';
}

async function authenticateScram(conn, config, supportedMechs) {
  const mechanism = chooseScramMechanism(config.authMechanism, supportedMechs);
  const hashAlgo = mechanism === 'SCRAM-SHA-256' ? 'sha256' : 'sha1';
  const keyLen = mechanism === 'SCRAM-SHA-256' ? 32 : 20;

  const escapedUser = config.username.replace(/=/g, '=3D').replace(/,/g, '=2C');
  const clientNonce = crypto.randomBytes(18).toString('base64');
  const clientFirstBare = `n=${escapedUser},r=${clientNonce}`;
  const clientFirst = `n,,${clientFirstBare}`;

  const step1 = await conn.sendCommand(config.authSource, {
    saslStart: 1,
    mechanism,
    payload: new Binary(Buffer.from(clientFirst, 'utf8')),
    autoAuthorize: 1,
  });

  if (step1.ok !== 1) {
    throw new Error(`Authentication failed at saslStart: ${step1.errmsg || 'Unknown error'}`);
  }

  const serverFirst = binaryToUtf8(step1.payload);
  const serverFields = parseScramFields(serverFirst);
  const serverNonce = serverFields.get('r') || '';
  const saltBase64 = serverFields.get('s') || '';
  const iterations = Number(serverFields.get('i') || '0');

  if (!serverNonce.startsWith(clientNonce) || !saltBase64 || !Number.isInteger(iterations) || iterations < 1) {
    throw new Error('Authentication failed: invalid SCRAM server challenge.');
  }

  const passwordInput =
    mechanism === 'SCRAM-SHA-256'
      ? Buffer.from(config.password.normalize('NFKC'), 'utf8')
      : Buffer.from(
          crypto.createHash('md5').update(`${config.username}:mongo:${config.password}`, 'utf8').digest('hex'),
          'utf8',
        );

  const salt = Buffer.from(saltBase64, 'base64');
  const saltedPassword = crypto.pbkdf2Sync(passwordInput, salt, iterations, keyLen, hashAlgo);
  const clientKey = crypto.createHmac(hashAlgo, saltedPassword).update('Client Key').digest();
  const storedKey = crypto.createHash(hashAlgo).update(clientKey).digest();
  const serverKey = crypto.createHmac(hashAlgo, saltedPassword).update('Server Key').digest();

  const clientFinalWithoutProof = `c=biws,r=${serverNonce}`;
  const authMessage = `${clientFirstBare},${serverFirst},${clientFinalWithoutProof}`;
  const clientSignature = crypto.createHmac(hashAlgo, storedKey).update(authMessage).digest();

  const clientProof = Buffer.alloc(clientKey.length);
  for (let i = 0; i < clientKey.length; i += 1) {
    clientProof[i] = clientKey[i] ^ clientSignature[i];
  }

  const clientFinal = `${clientFinalWithoutProof},p=${clientProof.toString('base64')}`;
  const step2 = await conn.sendCommand(config.authSource, {
    saslContinue: 1,
    conversationId: step1.conversationId,
    payload: new Binary(Buffer.from(clientFinal, 'utf8')),
  });

  if (step2.ok !== 1) {
    throw new Error(`Authentication failed at saslContinue: ${step2.errmsg || 'Unknown error'}`);
  }

  const serverFinal = binaryToUtf8(step2.payload);
  const serverFinalFields = parseScramFields(serverFinal);
  const expectedServerSig = crypto.createHmac(hashAlgo, serverKey).update(authMessage).digest();
  const actualServerSig = Buffer.from(serverFinalFields.get('v') || '', 'base64');

  if (
    actualServerSig.length !== expectedServerSig.length ||
    !crypto.timingSafeEqual(actualServerSig, expectedServerSig)
  ) {
    throw new Error('Authentication failed: invalid SCRAM server signature.');
  }

  if (!step2.done) {
    const step3 = await conn.sendCommand(config.authSource, {
      saslContinue: 1,
      conversationId: step2.conversationId,
      payload: new Binary(Buffer.alloc(0)),
    });
    if (step3.ok !== 1 || !step3.done) {
      throw new Error(`Authentication failed at final saslContinue: ${step3.errmsg || 'Incomplete'}`);
    }
  }
}

async function connectAndAuthHost(hostTarget, config) {
  const conn = await MongoWireConnection.open({
    host: hostTarget.host,
    port: hostTarget.port,
    useTls: config.useTls,
  });

  try {
    const helloCmd = { hello: 1 };
    if (config.username != null) {
      helloCmd.saslSupportedMechs = `${config.authSource}.${config.username}`;
    }
    const hello = await conn.sendCommand('admin', helloCmd);
    if (hello.ok !== 1) {
      throw new Error(`MongoDB hello failed: ${hello.errmsg || 'Unknown error'}`);
    }
    if (config.username != null) {
      await authenticateScram(conn, config, hello.saslSupportedMechs);
    }
    return { conn, hello };
  } catch (error) {
    await conn.close();
    throw error;
  }
}

async function openAuthenticatedConnection(config) {
  let lastError = null;
  for (const hostTarget of config.hosts) {
    try {
      return await connectAndAuthHost(hostTarget, config);
    } catch (error) {
      lastError = error;
      if (getErrorCode(error, { MONGODB_URI: '1', MONGODB_DB: '1', MONGODB_COLLECTION: '1' }) === 'MONGODB_AUTH') {
        throw error;
      }
    }
  }
  throw lastError || new Error('MongoDB server selection failed.');
}

function isZeroCursorId(cursorId) {
  if (cursorId === null || cursorId === undefined || cursorId === 0 || cursorId === 0n) return true;
  if (typeof cursorId === 'object' && typeof cursorId.isZero === 'function') {
    return cursorId.isZero();
  }
  return String(cursorId) === '0';
}

function createCollectionAdapter(
  runCommand,
  dbName,
  collectionName,
  { readPreferenceMode = 'primaryPreferred' } = {},
) {
  async function executeFind(filter, options, limitValue) {
    const cmd = {
      find: collectionName,
      filter,
      $readPreference: { mode: readPreferenceMode },
    };
    if (options.projection) {
      cmd.projection = options.projection;
    }
    if (options.collation) {
      cmd.collation = options.collation;
    }
    if (options.sort) {
      cmd.sort = options.sort;
    }
    if (typeof options.skip === 'number' && options.skip > 0) {
      cmd.skip = options.skip;
    }
    if (typeof options.batchSize === 'number' && options.batchSize > 0) {
      cmd.batchSize = options.batchSize;
    }
    if (typeof limitValue === 'number') {
      cmd.limit = limitValue;
    }

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(`MongoDB query failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`);
    }

    const docs = [...(response.cursor?.firstBatch || [])];
    if (!options.drainCursor) {
      return docs;
    }

    let cursorId = response.cursor?.id;
    let safetyPages = 0;
    while (!isZeroCursorId(cursorId) && safetyPages < 50) {
      safetyPages += 1;
      const getMoreCmd = {
        getMore: Long.fromValue(cursorId),
        collection: collectionName,
      };
      if (typeof options.batchSize === 'number' && options.batchSize > 0) {
        getMoreCmd.batchSize = options.batchSize;
      }
      const nextRes = await runCommand(getMoreCmd, dbName);
      if (nextRes.ok !== 1) {
        throw new Error(`MongoDB getMore failed (${nextRes.codeName || nextRes.code || 'Error'}): ${nextRes.errmsg || 'Unknown error'}`);
      }
      const nextBatch = nextRes.cursor?.nextBatch || [];
      docs.push(...nextBatch);
      cursorId = nextRes.cursor?.id;
      if (typeof limitValue === 'number' && docs.length >= limitValue) {
        return docs.slice(0, limitValue);
      }
    }

    return docs;
  }

  async function executeAggregate(pipeline, options = {}) {
    const cmd = {
      aggregate: collectionName,
      pipeline,
      cursor: { batchSize: options.batchSize || 50 },
      $readPreference: { mode: readPreferenceMode },
    };
    if (options.collation) {
      cmd.collation = options.collation;
    }

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(
        `MongoDB aggregate failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`,
      );
    }

    return response.cursor?.firstBatch || [];
  }

  async function executeUpdateOne(filter = {}, update = {}, options = {}) {
    const updateSpec = {
      q: filter,
      u: update,
      upsert: Boolean(options.upsert),
      multi: false,
    };
    if (options.collation) {
      updateSpec.collation = options.collation;
    }

    const cmd = {
      update: collectionName,
      updates: [updateSpec],
      ordered: true,
    };

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(
        `MongoDB updateOne failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`,
      );
    }
    if (Array.isArray(response.writeErrors) && response.writeErrors.length > 0) {
      const firstErr = response.writeErrors[0];
      const err = new Error(
        `MongoDB updateOne writeError (${firstErr.code || 'Error'}): ${firstErr.errmsg || 'Unknown write error'}`,
      );
      err.code = firstErr.code;
      throw err;
    }

    return {
      acknowledged: true,
      matchedCount: Number(response.n) || 0,
      modifiedCount: Number(response.nModified) || 0,
      upsertedCount: Array.isArray(response.upserted) ? response.upserted.length : 0,
    };
  }

  async function executeDelete(filter = {}, { multi = false, collation } = {}) {
    const deleteSpec = {
      q: filter,
      limit: multi ? 0 : 1,
    };
    if (collation) {
      deleteSpec.collation = collation;
    }

    const cmd = {
      delete: collectionName,
      deletes: [deleteSpec],
      ordered: true,
    };

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(
        `MongoDB delete failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`,
      );
    }
    if (Array.isArray(response.writeErrors) && response.writeErrors.length > 0) {
      const firstErr = response.writeErrors[0];
      const err = new Error(
        `MongoDB delete writeError (${firstErr.code || 'Error'}): ${firstErr.errmsg || 'Unknown write error'}`,
      );
      err.code = firstErr.code;
      throw err;
    }

    return {
      acknowledged: true,
      deletedCount: Number(response.n) || 0,
    };
  }

  async function executeCountDocuments(filter = {}, options = {}) {
    const cmd = {
      count: collectionName,
      query: filter,
      $readPreference: { mode: readPreferenceMode },
    };
    if (options.collation) {
      cmd.collation = options.collation;
    }

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(
        `MongoDB count failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`,
      );
    }

    return Number(response.n) || 0;
  }

  async function executeInsertOne(document) {
    const cmd = {
      insert: collectionName,
      documents: [document],
      ordered: true,
    };

    const response = await runCommand(cmd, dbName);
    if (response.ok !== 1) {
      throw new Error(
        `MongoDB insertOne failed (${response.codeName || response.code || 'Error'}): ${response.errmsg || 'Unknown error'}`,
      );
    }
    if (Array.isArray(response.writeErrors) && response.writeErrors.length > 0) {
      const firstErr = response.writeErrors[0];
      const err = new Error(
        `MongoDB insertOne writeError (${firstErr.code || 'Error'}): ${firstErr.errmsg || 'Unknown write error'}`,
      );
      err.code = firstErr.code;
      throw err;
    }

    return {
      acknowledged: true,
      insertedCount: Number(response.n) || 1,
    };
  }

  return {
    find(filter = {}, options = {}) {
      let limitValue = null;
      const cursor = {
        limit(n) {
          limitValue = n;
          return cursor;
        },
        toArray() {
          return executeFind(filter, options, limitValue);
        },
      };
      return cursor;
    },
    async findOne(filter = {}, options = {}) {
      const docs = await executeFind(filter, options, 1);
      return docs[0] || null;
    },
    insertOne(document) {
      return executeInsertOne(document);
    },
    updateOne(filter = {}, update = {}, options = {}) {
      return executeUpdateOne(filter, update, options);
    },
    deleteOne(filter = {}, options = {}) {
      return executeDelete(filter, { ...options, multi: false });
    },
    deleteMany(filter = {}, options = {}) {
      return executeDelete(filter, { ...options, multi: true });
    },
    countDocuments(filter = {}, options = {}) {
      return executeCountDocuments(filter, options);
    },
    aggregate(pipeline = [], options = {}) {
      return {
        toArray() {
          return executeAggregate(pipeline, options);
        },
      };
    },
  };
}

export async function withCustomDatabase(
  { uri, dbName, preferPrimary = false },
  waitUntil,
  callback,
) {
  if (!uri || !dbName) {
    throw new Error('Required MongoDB connection parameters are missing.');
  }

  const config = await parseMongoUri(uri);
  const session = await openAuthenticatedConnection(config);
  const connRef = { current: session.conn };
  let activeHello = session.hello;

  if (preferPrimary && !activeHello?.isWritablePrimary && activeHello?.primary) {
    const primaryTarget = parseHostPort(activeHello.primary);
    if (primaryTarget) {
      await connRef.current.close();
      const primarySession = await connectAndAuthHost(primaryTarget, config);
      connRef.current = primarySession.conn;
      activeHello = primarySession.hello;
    }
  }

  const readPreferenceMode = preferPrimary ? 'primary' : 'primaryPreferred';

  async function runCommand(cmd, targetDb = dbName) {
    let response = await connRef.current.sendCommand(targetDb, cmd);
    if (
      response.ok !== 1 &&
      (NOT_PRIMARY_CODES.has(response.code) || String(response.errmsg || '').toLowerCase().includes('not primary')) &&
      activeHello?.primary
    ) {
      const primaryTarget = parseHostPort(activeHello.primary);
      if (primaryTarget) {
        await connRef.current.close();
        const primarySession = await connectAndAuthHost(primaryTarget, config);
        connRef.current = primarySession.conn;
        activeHello = primarySession.hello;
        response = await connRef.current.sendCommand(targetDb, cmd);
      }
    }
    return response;
  }

  try {
    const db = {
      name: dbName,
      collection(collectionName) {
        return createCollectionAdapter(runCommand, dbName, collectionName, {
          readPreferenceMode,
        });
      },
      command(cmd, targetDb = dbName) {
        return runCommand(cmd, targetDb);
      },
    };
    return await callback(db);
  } finally {
    const closing = connRef.current.close().catch(() => {});
    if (typeof waitUntil === 'function') {
      waitUntil(closing);
    } else {
      await closing;
    }
  }
}

export async function withDatabase(env, waitUntil, callback) {
  if (!env.MONGODB_URI || !env.MONGODB_DB) {
    throw new Error('Required MongoDB environment variables are missing.');
  }
  return withCustomDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB }, waitUntil, callback);
}

export async function withLoaDatabase(env, waitUntil, callback) {
  const uri = String(env.MONGODB_URI || '').trim();
  const dbName = String(env.MONGODB_DB || '').trim();
  if (!uri || !dbName) {
    const err = new Error('Chưa cấu hình biến môi trường MONGODB_URI / MONGODB_DB trên Cloudflare Pages.');
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  return withCustomDatabase({ uri, dbName, preferPrimary: true }, waitUntil, callback);
}

export async function withRaidDatabase(env, waitUntil, callback) {
  const uri = String(env.RAID_MONGODB_URI || '').trim();
  const dbName = String(env.RAID_MONGODB_DB || 'manage').trim();
  if (!uri || !dbName) {
    const err = new Error('Required RAID_MONGODB_URI environment variable is missing.');
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  return withCustomDatabase({ uri, dbName, preferPrimary: true }, waitUntil, callback);
}

export async function withCollection(env, waitUntil, callback) {
  if (!env.MONGODB_COLLECTION) {
    throw new Error('Required MongoDB environment variables are missing.');
  }
  return withDatabase(env, waitUntil, (db) => callback(db.collection(env.MONGODB_COLLECTION)));
}
