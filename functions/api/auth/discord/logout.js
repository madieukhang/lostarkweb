import {
  adminError,
  adminOk,
  clearSessionCookie,
  isSafeOrigin,
} from '../../../lib/adminAuth.js';

export async function onRequestPost({ request, env }) {
  if (!isSafeOrigin(request, env)) {
    return adminError('FORBIDDEN', 'Origin không hợp lệ.', 403);
  }
  return adminOk(
    { loggedOut: true },
    {},
    200,
    { 'Set-Cookie': clearSessionCookie(request) },
  );
}
