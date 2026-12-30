const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_USER_AGENT = 'LA-General-Admin (https://la-general.pages.dev, 1.0)';
const GUILD_CACHE_TTL_SECONDS = 300;
const USER_CACHE_TTL_SECONDS = 1800;
const GUILD_FETCH_TIMEOUT_MS = 6000;
const USER_FETCH_TIMEOUT_MS = 4000;
const MAX_GUILD_PAGES = 10;
const MAX_USER_FETCH_PER_REQUEST = 25;
const USER_FETCH_CONCURRENCY = 5;
const SNOWFLAKE_RE = /^\d{17,20}$/;
export const DEFAULT_LOST_ARK_ROLE_ID = '1185060903515848744';

export function parseGuildIds(env) {
  const seen = new Set();
  const out = [];
  for (const part of String(env?.RAID_GUILD_ID || '').split(/[\s,;]+/)) {
    const trimmed = part.trim();
    if (!SNOWFLAKE_RE.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function parseRoleIds(env) {
  const raw = String(env?.RAID_GUILD_ROLE_ID || '').trim();
  if (!raw) return [DEFAULT_LOST_ARK_ROLE_ID];
  const seen = new Set();
  const out = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const trimmed = part.trim();
    if (!SNOWFLAKE_RE.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.length > 0 ? out : [DEFAULT_LOST_ARK_ROLE_ID];
}

export function buildDefaultDiscordAvatarUrl(discordId, discriminator = '0') {
  const disc = String(discriminator ?? '0').trim();
  if (/^\d{1,4}$/.test(disc) && disc !== '0' && disc !== '0000') {
    const idx = Number(disc) % 5;
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  const idStr = String(discordId || '').trim();
  if (SNOWFLAKE_RE.test(idStr)) {
    const idx = Number((BigInt(idStr) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  return null;
}

export function buildDiscordAvatarUrl({ discordId, userAvatar, memberAvatar, guildId, discriminator }) {
  if (memberAvatar && guildId) {
    const ext = memberAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${discordId}/avatars/${memberAvatar}.${ext}?size=64`;
  }
  if (userAvatar) {
    const ext = userAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${discordId}/${userAvatar}.${ext}?size=64`;
  }
  return buildDefaultDiscordAvatarUrl(discordId, discriminator);
}

async function fetchSingleGuildMembers(botToken, guildId, cache, waitUntil) {
  const cacheKey = new Request(
    `https://cache.la-general.internal/admin/guild-members/v3/${encodeURIComponent(guildId)}`,
  );

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const parsed = await cached.json();
        if (Array.isArray(parsed)) {
          return { ok: true, entries: parsed };
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  const entries = [];
  let after = '0';

  try {
    for (let page = 0; page < MAX_GUILD_PAGES; page += 1) {
      const url = `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/members?limit=1000&after=${encodeURIComponent(after)}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bot ${botToken}`,
          'User-Agent': DISCORD_USER_AGENT,
        },
        signal: AbortSignal.timeout(GUILD_FETCH_TIMEOUT_MS),
      });

      if (!res.ok) {
        console.warn(`[admin] Discord guild members fetch failed for ${guildId} (${res.status})`);
        return { ok: false, entries: [] };
      }

      const batch = await res.json();
      if (!Array.isArray(batch) || batch.length === 0) break;

      for (const member of batch) {
        const user = member?.user;
        const discordId = String(user?.id || '').trim();
        if (!discordId) continue;
        const displayName =
          String(member?.nick || user?.global_name || user?.username || '').trim();
        const username = String(user?.username || '').trim();
        const avatarUrl = buildDiscordAvatarUrl({
          discordId,
          userAvatar: user?.avatar || '',
          memberAvatar: member?.avatar || '',
          guildId,
          discriminator: user?.discriminator,
        });
        const roles = Array.isArray(member?.roles)
          ? member.roles.map((r) => String(r || '').trim()).filter(Boolean)
          : [];
        const isBot = Boolean(user?.bot);
        entries.push({ discordId, displayName, username, avatarUrl, roles, isBot });
      }

      if (batch.length < 1000) break;
      const lastId = batch[batch.length - 1]?.user?.id;
      if (!lastId || lastId === after) break;
      after = String(lastId);
    }

    if (cache && entries.length > 0) {
      const cacheRes = new Response(JSON.stringify(entries), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${GUILD_CACHE_TTL_SECONDS}`,
        },
      });
      const writePromise = cache.put(cacheKey, cacheRes).catch(() => {});
      if (typeof waitUntil === 'function') waitUntil(writePromise);
    }

    return { ok: true, entries };
  } catch (err) {
    console.warn(`[admin] Discord guild enrichment error (${guildId}):`, err?.message || err);
    return { ok: false, entries: [] };
  }
}

export async function fetchGuildMembersCached(env, waitUntil) {
  const botToken = String(env?.RAID_DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  const guildIds = parseGuildIds(env);
  const memberMap = new Map();

  if (!botToken || guildIds.length === 0) {
    return { memberMap, guildChecked: false };
  }

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  const results = await Promise.all(
    guildIds.map((guildId) => fetchSingleGuildMembers(botToken, guildId, cache, waitUntil)),
  );

  let guildChecked = false;
  for (const result of results) {
    if (!result.ok) continue;
    guildChecked = true;
    for (const entry of result.entries) {
      if (!entry?.discordId) continue;
      const existing = memberMap.get(entry.discordId);
      if (!existing) {
        memberMap.set(entry.discordId, {
          displayName: entry.displayName || '',
          username: entry.username || '',
          avatarUrl: entry.avatarUrl || null,
          roles: Array.isArray(entry.roles) ? [...entry.roles] : [],
          isBot: Boolean(entry.isBot),
          inGuild: true,
        });
      } else {
        if (!existing.avatarUrl && entry.avatarUrl) {
          existing.avatarUrl = entry.avatarUrl;
        }
        if (Array.isArray(entry.roles) && entry.roles.length > 0) {
          existing.roles = [...new Set([...(existing.roles || []), ...entry.roles])];
        }
        if (entry.isBot) existing.isBot = true;
      }
    }
  }

  return { memberMap, guildChecked };
}

export function filterGuildMembersByRole(memberMap, roleIds = []) {
  const allowedRoles = new Set(
    (Array.isArray(roleIds) ? roleIds : []).map((id) => String(id || '').trim()).filter(Boolean),
  );
  const members = [];

  for (const [discordId, info] of memberMap.entries()) {
    if (info?.isBot) continue;
    if (allowedRoles.size > 0) {
      const userRoles = Array.isArray(info?.roles) ? info.roles : [];
      if (!userRoles.some((r) => allowedRoles.has(String(r).trim()))) continue;
    }
    members.push({
      discordId,
      displayName: info?.displayName || info?.username || discordId,
      username: info?.username || '',
      avatarUrl: info?.avatarUrl || null,
    });
  }

  members.sort((a, b) =>
    a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' }),
  );
  return members;
}

export async function enrichMissingDiscordUsers(
  env,
  waitUntil,
  discordIds,
  { memberMap = new Map(), guildChecked = false } = {},
) {
  const botToken = String(env?.RAID_DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  if (!botToken) {
    return memberMap.size > 0 || guildChecked ? memberMap : null;
  }

  const missingIds = [
    ...new Set(
      (Array.isArray(discordIds) ? discordIds : [])
        .map((id) => String(id || '').trim())
        .filter((id) => SNOWFLAKE_RE.test(id) && !memberMap.has(id)),
    ),
  ];

  if (missingIds.length === 0) {
    return memberMap.size > 0 || guildChecked ? memberMap : null;
  }

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  const userCacheKeyFor = (id) =>
    new Request(`https://cache.la-general.internal/admin/discord-user/v1/${encodeURIComponent(id)}`);

  const toFetch = [];
  if (cache) {
    const cacheHits = await Promise.all(
      missingIds.map(async (id) => {
        try {
          const hit = await cache.match(userCacheKeyFor(id));
          if (!hit) return { id, data: null };
          const parsed = await hit.json();
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return { id, data: parsed };
          }
        } catch {
          // Ignore cache read failures
        }
        return { id, data: null };
      }),
    );

    for (const { id, data } of cacheHits) {
      if (data) {
        memberMap.set(id, {
          displayName: String(data.displayName || ''),
          username: String(data.username || ''),
          avatarUrl: data.avatarUrl || buildDefaultDiscordAvatarUrl(id),
          inGuild: guildChecked ? false : null,
        });
      } else if (toFetch.length < MAX_USER_FETCH_PER_REQUEST) {
        toFetch.push(id);
      }
    }
  } else {
    for (const id of missingIds) {
      if (toFetch.length < MAX_USER_FETCH_PER_REQUEST) {
        toFetch.push(id);
      }
    }
  }

  let rateLimited = false;

  for (let i = 0; i < toFetch.length && !rateLimited; i += USER_FETCH_CONCURRENCY) {
    const chunk = toFetch.slice(i, i + USER_FETCH_CONCURRENCY);
    await Promise.all(
      chunk.map(async (id) => {
        if (rateLimited) return;
        try {
          const res = await fetch(`${DISCORD_API_BASE}/users/${encodeURIComponent(id)}`, {
            headers: {
              Authorization: `Bot ${botToken}`,
              'User-Agent': DISCORD_USER_AGENT,
            },
            signal: AbortSignal.timeout(USER_FETCH_TIMEOUT_MS),
          });

          if (res.status === 429) {
            rateLimited = true;
            return;
          }
          if (!res.ok) return;

          const user = await res.json();
          const displayName = String(user?.global_name || user?.username || '').trim();
          const username = String(user?.username || '').trim();
          const avatarUrl = buildDiscordAvatarUrl({
            discordId: id,
            userAvatar: user?.avatar || '',
            memberAvatar: '',
            guildId: '',
            discriminator: user?.discriminator,
          });

          const entry = { displayName, username, avatarUrl };
          memberMap.set(id, {
            ...entry,
            inGuild: guildChecked ? false : null,
          });

          if (cache) {
            const cacheRes = new Response(JSON.stringify(entry), {
              headers: {
                'Content-Type': 'application/json',
                'Cache-Control': `public, max-age=${USER_CACHE_TTL_SECONDS}`,
              },
            });
            const writePromise = cache.put(userCacheKeyFor(id), cacheRes).catch(() => {});
            if (typeof waitUntil === 'function') waitUntil(writePromise);
          }
        } catch {
          // Ignore individual user fetch failures
        }
      }),
    );
  }

  return memberMap.size > 0 || guildChecked ? memberMap : null;
}
