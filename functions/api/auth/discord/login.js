import {
  buildStateCookie,
  getDiscordRedirectUri,
  parseManagerIds,
} from '../../../lib/adminAuth.js';

function sanitizeNextPath(rawNext) {
  const value = String(rawNext || '').trim();
  if (value.startsWith('/admin') && !value.startsWith('//') && !value.includes('\\')) {
    return value;
  }
  return '/admin/raid-check';
}

function randomStateHex() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const clientId = String(env.DISCORD_CLIENT_ID || '').trim();
  const clientSecret = String(env.DISCORD_CLIENT_SECRET || '').trim();
  const sessionSecret = String(env.ADMIN_SESSION_SECRET || '').trim();
  const managerIds = parseManagerIds(env);

  if (!clientId || !clientSecret || sessionSecret.length < 16 || managerIds.size === 0) {
    return Response.redirect(`${url.origin}/admin/login?error=config`, 302);
  }

  const state = randomStateHex();
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));
  const redirectUri = getDiscordRedirectUri(request, env);

  const authUrl = new URL('https://discord.com/oauth2/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'identify');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'none');

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': buildStateCookie(request, `${state}|${nextPath}`),
      'Cache-Control': 'no-store, private',
    },
  });
}
