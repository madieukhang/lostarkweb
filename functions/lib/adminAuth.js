export const SNOWFLAKE_RE = /^\d{17,20}$/;
export const PRODUCTION_ORIGIN = 'https://la-general.pages.dev';
export const ADMIN_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const ADMIN_SESSION_REFRESH_WINDOW_SECONDS = 15 * 24 * 60 * 60;
export const OAUTH_STATE_TTL_SECONDS = 10 * 60;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function parseManagerIds(env) {
  const ids = new Set();
  for (const part of String(env?.RAID_MANAGER_ID || '').split(/[\s,;]+/)) {
    const trimmed = part.trim();
    if (SNOWFLAKE_RE.test(trimmed)) ids.add(trimmed);
  }
  return ids;
}

export function isManagerId(discordId, env) {
  const id = String(discordId || '').trim();
  if (!SNOWFLAKE_RE.test(id)) return false;
  return parseManagerIds(env).has(id);
}

export function isHttpsRequest(request) {
  try {
    const url = new URL(request.url);
    return url.protocol === 'https:';
  } catch {
    return true;
  }
}

export function getSessionCookieName(request) {
  return isHttpsRequest(request) ? '__Host-la_admin' : 'la_admin';
}

export function getStateCookieName(request) {
  return isHttpsRequest(request) ? '__Host-la_admin_state' : 'la_admin_state';
}

function toBase64Url(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret) {
  const trimmed = String(secret || '').trim();
  if (trimmed.length < 16) {
    throw new Error('ADMIN_SESSION_SECRET must be at least 16 characters.');
  }
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(trimmed),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signAdminSession(payload, secret, nowMs = Date.now()) {
  const key = await importHmacKey(secret);
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ADMIN_SESSION_TTL_SECONDS;
  const body = { ...payload, iat, exp };
  const encodedPayload = toBase64Url(textEncoder.encode(JSON.stringify(body)));
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(encodedPayload));
  return `${encodedPayload}.${toBase64Url(new Uint8Array(sigBuf))}`;
}

export async function verifyAdminSession(token, secret, nowMs = Date.now()) {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const encodedPayload = token.slice(0, dotIdx);
  const encodedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !encodedSig || encodedSig.includes('.')) return null;

  try {
    const key = await importHmacKey(secret);
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, textEncoder.encode(encodedPayload)),
    );
    const actualSig = fromBase64Url(encodedSig);
    if (!timingSafeEqualBytes(expectedSig, actualSig)) return null;

    const payload = JSON.parse(textDecoder.decode(fromBase64Url(encodedPayload)));
    const nowSec = Math.floor(nowMs / 1000);
    if (!payload || !SNOWFLAKE_RE.test(String(payload.sub || ''))) return null;
    if (!Number.isFinite(payload.exp) || payload.exp <= nowSec) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const map = new Map();
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      map.set(key, decodeURIComponent(val));
    } catch {
      map.set(key, val);
    }
  }
  return map;
}

export function buildSessionCookie(request, token, maxAgeSec = ADMIN_SESSION_TTL_SECONDS) {
  const name = getSessionCookieName(request);
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`;
}

export function clearSessionCookie(request) {
  const name = getSessionCookieName(request);
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${name}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function buildStateCookie(request, value) {
  const name = getStateCookieName(request);
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${OAUTH_STATE_TTL_SECONDS}${secure}`;
}

export function clearStateCookie(request) {
  const name = getStateCookieName(request);
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function getDiscordRedirectUri(request, env) {
  const configured = String(env?.DISCORD_REDIRECT_URI || '').trim();
  if (configured) return configured;
  try {
    const url = new URL(request.url);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return `${url.origin}/api/auth/discord/callback`;
    }
  } catch {
    // ignore
  }
  return `${PRODUCTION_ORIGIN}/api/auth/discord/callback`;
}

export function isSafeOrigin(request, env) {
  const originHeader = request.headers.get('Origin');
  if (!originHeader) return false;
  try {
    const reqUrl = new URL(request.url);
    const allowedOrigins = new Set([reqUrl.origin, PRODUCTION_ORIGIN]);
    if (env?.DISCORD_REDIRECT_URI) {
      allowedOrigins.add(new URL(env.DISCORD_REDIRECT_URI).origin);
    }
    return allowedOrigins.has(originHeader);
  } catch {
    return false;
  }
}

export async function readAdminSession(request, env) {
  const secret = String(env?.ADMIN_SESSION_SECRET || '').trim();
  const managerIds = parseManagerIds(env);
  if (secret.length < 16 || managerIds.size === 0) {
    return { ok: false, code: 'CONFIG_ERROR', status: 503, message: 'Admin auth is not configured.' };
  }

  const cookies = parseCookies(request);
  const token = cookies.get(getSessionCookieName(request));
  if (!token) {
    return { ok: false, code: 'UNAUTHENTICATED', status: 401, message: 'Vui lòng đăng nhập Discord.' };
  }

  const payload = await verifyAdminSession(token, secret);
  if (!payload) {
    return { ok: false, code: 'UNAUTHENTICATED', status: 401, message: 'Phiên đăng nhập đã hết hạn.' };
  }

  if (!managerIds.has(String(payload.sub))) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      status: 403,
      message: 'Tài khoản Discord này không có quyền Raid Manager.',
    };
  }

  return {
    ok: true,
    session: {
      discordId: String(payload.sub),
      username: String(payload.username || ''),
      displayName: String(payload.displayName || payload.username || payload.sub),
      avatarUrl: payload.avatarUrl ? String(payload.avatarUrl) : null,
      exp: payload.exp,
    },
  };
}

export function shouldRefreshAdminSession(session, nowMs = Date.now()) {
  const exp = Number(session?.exp);
  if (!Number.isFinite(exp)) return false;
  const remainingSec = exp - Math.floor(nowMs / 1000);
  return remainingSec > 0 && remainingSec <= ADMIN_SESSION_REFRESH_WINDOW_SECONDS;
}

export async function maybeRefreshSessionCookie(request, session, env, nowMs = Date.now()) {
  if (!shouldRefreshAdminSession(session, nowMs)) return null;
  const secret = String(env?.ADMIN_SESSION_SECRET || '').trim();
  if (secret.length < 16 || !session?.discordId) return null;

  const nextToken = await signAdminSession(
    {
      sub: session.discordId,
      username: String(session.username || ''),
      displayName: String(session.displayName || session.username || session.discordId),
      avatarUrl: session.avatarUrl ? String(session.avatarUrl) : null,
    },
    secret,
    nowMs,
  );
  const exp = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS;
  return {
    cookie: buildSessionCookie(request, nextToken),
    exp,
  };
}

export function adminHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, private',
    'X-Robots-Tag': 'noindex, nofollow',
    ...extra,
  };
}

export function adminOk(data, meta = {}, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify({ ok: true, data, meta }), {
    status,
    headers: adminHeaders(extraHeaders),
  });
}

export function adminError(code, message, status = 400, details = null, extraHeaders = {}) {
  const error = details ? { code, message, details } : { code, message };
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: adminHeaders(extraHeaders),
  });
}
