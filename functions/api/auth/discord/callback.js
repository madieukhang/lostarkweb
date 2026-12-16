import {
  buildSessionCookie,
  clearStateCookie,
  getDiscordRedirectUri,
  getStateCookieName,
  isManagerId,
  parseCookies,
  parseManagerIds,
  signAdminSession,
} from '../../../lib/adminAuth.js';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_USER_AGENT = 'LA-General-Admin (https://la-general.pages.dev, 1.0)';

function sanitizeNextPath(rawNext) {
  const value = String(rawNext || '').trim();
  if (value.startsWith('/admin') && !value.startsWith('//') && !value.includes('\\')) {
    return value;
  }
  return '/admin/raid-check';
}

function redirectWithStateClear(request, targetUrl) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: targetUrl,
      'Set-Cookie': clearStateCookie(request),
      'Cache-Control': 'no-store, private',
    },
  });
}

function buildUserAvatarUrl(user) {
  if (!user?.id || !user?.avatar) return null;
  const ext = String(user.avatar).startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=64`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;

  if (url.searchParams.get('error')) {
    return redirectWithStateClear(request, `${origin}/admin/login?error=oauth_denied`);
  }

  const clientId = String(env.DISCORD_CLIENT_ID || '').trim();
  const clientSecret = String(env.DISCORD_CLIENT_SECRET || '').trim();
  const sessionSecret = String(env.ADMIN_SESSION_SECRET || '').trim();
  if (!clientId || !clientSecret || sessionSecret.length < 16 || parseManagerIds(env).size === 0) {
    return redirectWithStateClear(request, `${origin}/admin/login?error=config`);
  }

  const code = String(url.searchParams.get('code') || '').trim();
  const stateParam = String(url.searchParams.get('state') || '').trim();
  const cookies = parseCookies(request);
  const rawStateCookie = cookies.get(getStateCookieName(request)) || '';
  const sepIdx = rawStateCookie.indexOf('|');
  const expectedState = sepIdx > 0 ? rawStateCookie.slice(0, sepIdx) : '';
  const nextPath = sanitizeNextPath(sepIdx > 0 ? rawStateCookie.slice(sepIdx + 1) : '');

  if (!code || !stateParam || !expectedState || stateParam !== expectedState) {
    return redirectWithStateClear(request, `${origin}/admin/login?error=state`);
  }

  try {
    const tokenRes = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': DISCORD_USER_AGENT,
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: getDiscordRedirectUri(request, env),
      }).toString(),
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      let discordError = '';
      try {
        const errPayload = await tokenRes.json();
        discordError = typeof errPayload?.error === 'string' ? errPayload.error : '';
      } catch {
        discordError = '';
      }
      console.error('[auth/discord/callback] token exchange failed:', {
        status: tokenRes.status,
        discordError,
      });

      if (discordError === 'invalid_client' || tokenRes.status === 401) {
        return redirectWithStateClear(request, `${origin}/admin/login?error=oauth_client`);
      }
      if (discordError === 'invalid_grant') {
        return redirectWithStateClear(request, `${origin}/admin/login?error=oauth_grant`);
      }
      if (tokenRes.status === 429) {
        return redirectWithStateClear(request, `${origin}/admin/login?error=oauth_rate_limit`);
      }
      return redirectWithStateClear(
        request,
        `${origin}/admin/login?error=oauth_failed&reason=token_${tokenRes.status}`,
      );
    }

    const tokenPayload = await tokenRes.json();
    const accessToken = String(tokenPayload?.access_token || '').trim();
    if (!accessToken) {
      return redirectWithStateClear(request, `${origin}/admin/login?error=oauth_failed`);
    }

    const meRes = await fetch(`${DISCORD_API_BASE}/users/@me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': DISCORD_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    // Discard accessToken immediately after fetching user identity.

    if (!meRes.ok) {
      console.error('[auth/discord/callback] /users/@me failed:', { status: meRes.status });
      return redirectWithStateClear(
        request,
        `${origin}/admin/login?error=oauth_failed&reason=me_${meRes.status}`,
      );
    }

    const discordUser = await meRes.json();
    const discordId = String(discordUser?.id || '').trim();
    if (!isManagerId(discordId, env)) {
      return redirectWithStateClear(request, `${origin}/admin/login?error=forbidden`);
    }

    const sessionToken = await signAdminSession(
      {
        sub: discordId,
        username: String(discordUser?.username || ''),
        displayName: String(discordUser?.global_name || discordUser?.username || discordId),
        avatarUrl: buildUserAvatarUrl(discordUser),
      },
      sessionSecret,
    );

    const headers = new Headers();
    headers.set('Location', `${origin}${nextPath}`);
    headers.set('Cache-Control', 'no-store, private');
    headers.append('Set-Cookie', clearStateCookie(request));
    headers.append('Set-Cookie', buildSessionCookie(request, sessionToken));

    return new Response(null, { status: 302, headers });
  } catch (err) {
    console.error('[auth/discord/callback] error:', err?.name || 'Error', err?.message || err);
    return redirectWithStateClear(
      request,
      `${origin}/admin/login?error=oauth_failed&reason=exception`,
    );
  }
}
