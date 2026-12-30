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

const GUILD_CHANNELS_CACHE_TTL_SECONDS = 300;
const GUILD_META_CACHE_TTL_SECONDS = 600;

export function buildDiscordGuildIconUrl(guildId, iconHash) {
  const id = String(guildId || '').trim();
  const hash = String(iconHash || '').trim();
  if (!SNOWFLAKE_RE.test(id) || !hash) return null;
  const ext = hash.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/icons/${id}/${hash}.${ext}?size=64`;
}

async function fetchSingleGuildChannels(botToken, guildId, cache, waitUntil) {
  const cacheKey = new Request(
    `https://cache.la-general.internal/admin/guild-channels/v1/${encodeURIComponent(guildId)}`,
  );

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const parsed = await hit.json();
        if (Array.isArray(parsed)) {
          return { ok: true, channels: parsed };
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  try {
    const res = await fetch(
      `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/channels`,
      {
        headers: {
          Authorization: `Bot ${botToken}`,
          'User-Agent': DISCORD_USER_AGENT,
        },
        signal: AbortSignal.timeout(GUILD_FETCH_TIMEOUT_MS),
      },
    );

    if (!res.ok) {
      console.warn(`[admin] Discord guild channels fetch failed for ${guildId} (${res.status})`);
      return { ok: false, channels: [] };
    }

    const raw = await res.json();
    if (!Array.isArray(raw)) return { ok: false, channels: [] };

    const channels = raw
      .filter((ch) => ch && (ch.type === 0 || ch.type === 5) && SNOWFLAKE_RE.test(String(ch.id || '')))
      .map((ch) => ({
        id: String(ch.id),
        name: String(ch.name || '').trim() || String(ch.id),
        type: ch.type,
        parentId: ch.parent_id ? String(ch.parent_id) : null,
        position: Number(ch.position) || 0,
      }))
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'en'));

    if (cache) {
      const cacheRes = new Response(JSON.stringify(channels), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${GUILD_CHANNELS_CACHE_TTL_SECONDS}`,
        },
      });
      const writePromise = cache.put(cacheKey, cacheRes).catch(() => {});
      if (typeof waitUntil === 'function') waitUntil(writePromise);
    }

    return { ok: true, channels };
  } catch (err) {
    console.warn(`[admin] Discord guild channels error (${guildId}):`, err?.message || err);
    return { ok: false, channels: [] };
  }
}

export async function fetchGuildChannelsCached(env, waitUntil, guildIds = []) {
  const botToken = String(env?.RAID_DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  const cleanIds = [...new Set((Array.isArray(guildIds) ? guildIds : []).map((id) => String(id || '').trim()).filter((id) => SNOWFLAKE_RE.test(id)))];
  const resultMap = new Map();

  if (!botToken || cleanIds.length === 0) {
    for (const id of cleanIds) resultMap.set(id, { ok: false, channels: [] });
    return resultMap;
  }

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  await Promise.all(
    cleanIds.map(async (guildId) => {
      const res = await fetchSingleGuildChannels(botToken, guildId, cache, waitUntil);
      resultMap.set(guildId, res);
    }),
  );

  return resultMap;
}

async function fetchSingleGuildMeta(botToken, guildId, cache, waitUntil) {
  const fallback = {
    id: guildId,
    name: `Guild ${guildId.slice(-4)}`,
    iconUrl: null,
  };

  const cacheKey = new Request(
    `https://cache.la-general.internal/admin/guild-meta/v1/${encodeURIComponent(guildId)}`,
  );

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const parsed = await hit.json();
        if (parsed && typeof parsed === 'object' && parsed.id) {
          return parsed;
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  try {
    const res = await fetch(`${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}`, {
      headers: {
        Authorization: `Bot ${botToken}`,
        'User-Agent': DISCORD_USER_AGENT,
      },
      signal: AbortSignal.timeout(GUILD_FETCH_TIMEOUT_MS),
    });

    if (!res.ok) return fallback;

    const guild = await res.json();
    const meta = {
      id: guildId,
      name: String(guild?.name || '').trim() || fallback.name,
      iconUrl: buildDiscordGuildIconUrl(guildId, guild?.icon),
    };

    if (cache) {
      const cacheRes = new Response(JSON.stringify(meta), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${GUILD_META_CACHE_TTL_SECONDS}`,
        },
      });
      const writePromise = cache.put(cacheKey, cacheRes).catch(() => {});
      if (typeof waitUntil === 'function') waitUntil(writePromise);
    }

    return meta;
  } catch {
    return fallback;
  }
}

export async function fetchGuildMetaCached(env, waitUntil, guildIds = []) {
  const botToken = String(env?.RAID_DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  const cleanIds = [...new Set((Array.isArray(guildIds) ? guildIds : []).map((id) => String(id || '').trim()).filter((id) => SNOWFLAKE_RE.test(id)))];
  const resultMap = new Map();

  for (const id of cleanIds) {
    resultMap.set(id, { id, name: `Guild ${id.slice(-4)}`, iconUrl: null });
  }

  if (!botToken || cleanIds.length === 0) return resultMap;

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  await Promise.all(
    cleanIds.map(async (guildId) => {
      const meta = await fetchSingleGuildMeta(botToken, guildId, cache, waitUntil);
      resultMap.set(guildId, meta);
    }),
  );

  return resultMap;
}
