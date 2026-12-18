import {
  adminError,
  isSafeOrigin,
  maybeRefreshSessionCookie,
  readAdminSession,
} from '../../lib/adminAuth.js';

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (!isSafeOrigin(request, env)) {
      return adminError('FORBIDDEN', 'Origin không hợp lệ.', 403);
    }
  }

  const auth = await readAdminSession(request, env);
  if (!auth.ok) {
    return adminError(auth.code, auth.message, auth.status);
  }

  let refreshed = null;
  try {
    refreshed = await maybeRefreshSessionCookie(request, auth.session, env);
  } catch (err) {
    console.warn('[admin/_middleware] sliding session refresh failed:', err?.message || err);
  }

  context.data.adminSession = refreshed
    ? { ...auth.session, exp: refreshed.exp }
    : auth.session;

  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store, private');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (refreshed?.cookie) {
    headers.append('Set-Cookie', refreshed.cookie);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
