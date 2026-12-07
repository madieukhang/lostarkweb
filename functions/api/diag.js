import { connect } from 'cloudflare:sockets';
import net from 'node:net';
import tls from 'node:tls';

const FALLBACK_HOST = 'ac-wtyzxjf-shard-00-00.l3cuo8e.mongodb.net';
const FALLBACK_PORT = 27017;
const PROBE_TIMEOUT_MS = 5000;
const HOST_PATTERN = /^[a-z0-9.-]+(:\d+)?$/i;

function parseEnvInfo(env) {
  const rawUri = typeof env.MONGODB_URI === 'string' ? env.MONGODB_URI.trim() : '';
  const hasUri = rawUri.length > 0;
  const hasDb = typeof env.MONGODB_DB === 'string' && env.MONGODB_DB.trim().length > 0;
  const hasCollection = typeof env.MONGODB_COLLECTION === 'string' && env.MONGODB_COLLECTION.trim().length > 0;

  let uriScheme = 'unknown';
  if (rawUri.startsWith('mongodb+srv://')) {
    uriScheme = 'mongodb+srv';
  } else if (rawUri.startsWith('mongodb://')) {
    uriScheme = 'mongodb';
  }

  let hosts = [];
  let paramKeys = [];

  if (uriScheme !== 'unknown') {
    const withoutScheme = rawUri.replace(/^mongodb(\+srv)?:\/\//, '');
    const queryIndex = withoutScheme.indexOf('?');
    const authorityAndPath = queryIndex >= 0 ? withoutScheme.slice(0, queryIndex) : withoutScheme;
    const queryString = queryIndex >= 0 ? withoutScheme.slice(queryIndex + 1) : '';

    if (queryString) {
      paramKeys = Array.from(new Set(new URLSearchParams(queryString).keys()));
    }

    const slashIndex = authorityAndPath.indexOf('/');
    const authority = slashIndex >= 0 ? authorityAndPath.slice(0, slashIndex) : authorityAndPath;
    const atIndex = authority.lastIndexOf('@');
    const hostListPart = atIndex >= 0 ? authority.slice(atIndex + 1) : authority;

    hosts = hostListPart
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => HOST_PATTERN.test(entry));
  }

  return { hasUri, hasDb, hasCollection, uriScheme, hosts, paramKeys };
}

function resolveTarget(envInfo) {
  if (envInfo.uriScheme === 'mongodb' && envInfo.hosts.length > 0) {
    const first = envInfo.hosts[0];
    const [host, portText] = first.split(':');
    const parsedPort = portText ? Number(portText) : FALLBACK_PORT;
    if (host && Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535) {
      return { host, port: parsedPort };
    }
  }
  return { host: FALLBACK_HOST, port: FALLBACK_PORT };
}

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

async function runCfSocketProbe(hostname, port, secureTransport, checkWriterReady) {
  const start = Date.now();
  let socket;
  let writer;
  try {
    socket = connect({ hostname, port }, { secureTransport });
    const info = await withTimeout(socket.opened, PROBE_TIMEOUT_MS, 'socket.opened');
    if (checkWriterReady) {
      writer = socket.writable.getWriter();
      await withTimeout(writer.ready, PROBE_TIMEOUT_MS, 'writer.ready');
      writer.releaseLock();
      writer = undefined;
    }
    return {
      ok: true,
      ms: Date.now() - start,
      remoteAddress: info?.remoteAddress ?? null,
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      ms: Date.now() - start,
      remoteAddress: null,
      error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    };
  } finally {
    try {
      writer?.releaseLock();
    } catch {
      // ignore
    }
    try {
      await socket?.close();
    } catch {
      // ignore
    }
  }
}

function runNodeSocketProbe(createSocket, isTls) {
  const start = Date.now();
  const events = [];
  const elapsed = () => Date.now() - start;

  return new Promise((resolve) => {
    let settled = false;
    let socket;
    let hardTimer;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      try {
        socket?.destroy();
      } catch {
        // ignore
      }
      resolve({ ok, ms: elapsed(), events });
    };

    hardTimer = setTimeout(() => {
      events.push({ event: 'hardTimeout', ms: elapsed() });
      finish(false);
    }, PROBE_TIMEOUT_MS + 500);

    try {
      socket = createSocket();
      socket.setTimeout(PROBE_TIMEOUT_MS);

      socket.on('lookup', (err, address, family) => {
        events.push({
          event: 'lookup',
          ms: elapsed(),
          detail: err ? `err:${err.message}` : `${address || 'none'} (family:${family ?? 'none'})`,
        });
      });

      socket.on('connect', () => {
        events.push({ event: 'connect', ms: elapsed() });
        if (!isTls) {
          finish(true);
        }
      });

      if (isTls) {
        socket.on('secureConnect', () => {
          events.push({
            event: 'secureConnect',
            ms: elapsed(),
            detail: {
              authorized: socket.authorized ?? null,
              authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
            },
          });
          finish(true);
        });
      }

      socket.on('error', (error) => {
        events.push({
          event: 'error',
          ms: elapsed(),
          detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        });
        finish(false);
      });

      socket.on('timeout', () => {
        events.push({ event: 'timeout', ms: elapsed() });
        finish(false);
      });

      socket.on('close', (hadError) => {
        events.push({ event: 'close', ms: elapsed(), detail: { hadError: Boolean(hadError) } });
        finish(false);
      });
    } catch (error) {
      events.push({
        event: 'syncError',
        ms: elapsed(),
        detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      });
      finish(false);
    }
  });
}

export async function onRequestGet({ request, env }) {
  const envInfo = parseEnvInfo(env);
  const target = resolveTarget(envInfo);

  const [
    baseline_cf_sockets_https,
    cf_sockets_tcp,
    cf_sockets_tls,
    node_net_tcp,
    node_tls_minimal,
    node_tls_mongodb_opts,
  ] = await Promise.all([
    runCfSocketProbe('example.com', 443, 'on', false),
    runCfSocketProbe(target.host, target.port, 'off', false),
    runCfSocketProbe(target.host, target.port, 'on', true),
    runNodeSocketProbe(() => net.createConnection({ host: target.host, port: target.port }), false),
    runNodeSocketProbe(
      () => tls.connect({ host: target.host, port: target.port, servername: target.host }),
      true,
    ),
    runNodeSocketProbe(() => {
      const s = tls.connect({
        host: target.host,
        port: target.port,
        servername: target.host,
        autoSelectFamily: false,
        keepAlive: true,
        keepAliveInitialDelay: 120000,
        noDelay: true,
      });
      if (typeof s.disableRenegotiation === 'function') {
        s.disableRenegotiation();
      }
      return s;
    }, true),
  ]);

  return new Response(
    JSON.stringify(
      {
        colo: request.cf?.colo || null,
        target,
        envInfo,
        probes: {
          baseline_cf_sockets_https,
          cf_sockets_tcp,
          cf_sockets_tls,
          node_net_tcp,
          node_tls_minimal,
          node_tls_mongodb_opts,
        },
      },
      null,
      2,
    ),
    {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
}
