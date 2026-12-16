const DISCORD_API_BASE = 'https://discord.com/api/v10';
const CACHE_TTL_SECONDS = 300;
const FETCH_TIMEOUT_MS = 6000;
const MAX_PAGES = 3;

function buildDiscordAvatarUrl({ discordId, userAvatar, memberAvatar, guildId }) {
  if (memberAvatar && guildId) {
    const ext = memberAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${discordId}/avatars/${memberAvatar}.${ext}?size=64`;
  }
  if (userAvatar) {
    const ext = userAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${discordId}/${userAvatar}.${ext}?size=64`;
  }
  return null;
}

function serializeGuildMemberMap(entries) {
  const map = new Map();
  for (const entry of entries || []) {
    if (!entry?.discordId) continue;
    map.set(entry.discordId, {
      displayName: entry.displayName || '',
      username: entry.username || '',
      avatarUrl: entry.avatarUrl || null,
    });
  }
  return map;
}

export async function fetchGuildMembersCached(env, waitUntil) {
  const botToken = String(env.RAID_DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  const guildId = String(env.RAID_GUILD_ID || '').trim();
  if (!botToken || !guildId) {
    return null;
  }

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  const cacheKey = new Request(`https://cache.la-general.internal/admin/guild-members/${encodeURIComponent(guildId)}`);

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const parsed = await cached.json();
        if (Array.isArray(parsed)) {
          return serializeGuildMemberMap(parsed);
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  const entries = [];
  let after = '0';

  try {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const url = `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/members?limit=1000&after=${encodeURIComponent(after)}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bot ${botToken}`,
          'User-Agent': 'LA-General-Admin (https://la-general.pages.dev, 1.0)',
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!res.ok) {
        console.warn(`[admin] Discord guild members fetch failed (${res.status})`);
        return null;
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
        });
        entries.push({ discordId, displayName, username, avatarUrl });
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
          'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
        },
      });
      const writePromise = cache.put(cacheKey, cacheRes).catch(() => {});
      if (typeof waitUntil === 'function') waitUntil(writePromise);
    }

    return serializeGuildMemberMap(entries);
  } catch (err) {
    console.warn('[admin] Discord guild enrichment error:', err?.message || err);
    return null;
  }
}
