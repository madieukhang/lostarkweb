import { adminError, adminOk } from '../../../lib/adminAuth.js';
import {
  ANNOUNCEMENT_META,
  GUILD_CONFIG_COLLECTION,
  GUILD_CONFIG_PROJECTION,
  normalizeGuildConfigDoc,
  validateGuildConfigPatch,
} from '../../../lib/botSettings/guildConfig.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import {
  fetchGuildChannelsCached,
  fetchGuildMetaCached,
  parseGuildIds,
} from '../../../lib/raidCheck/discordGuildCache.js';

export async function onRequestGet({ env, waitUntil }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  try {
    const envGuildIds = parseGuildIds(env);
    const dbDocs = await withRaidDatabase(env, waitUntil, (db) =>
      db
        .collection(GUILD_CONFIG_COLLECTION)
        .find({}, { projection: GUILD_CONFIG_PROJECTION, batchSize: 100, drainCursor: true })
        .toArray(),
    );

    const docByGuildId = new Map();
    for (const doc of dbDocs) {
      const gid = String(doc?.guildId || '').trim();
      if (gid) docByGuildId.set(gid, doc);
    }

    const orderedGuildIds = [];
    const seen = new Set();
    for (const gid of envGuildIds) {
      if (!seen.has(gid)) {
        seen.add(gid);
        orderedGuildIds.push(gid);
      }
    }
    for (const gid of docByGuildId.keys()) {
      if (!seen.has(gid)) {
        seen.add(gid);
        orderedGuildIds.push(gid);
      }
    }

    const [metaMap, channelsMap] = await Promise.all([
      fetchGuildMetaCached(env, waitUntil, orderedGuildIds),
      fetchGuildChannelsCached(env, waitUntil, orderedGuildIds),
    ]);

    const guilds = orderedGuildIds.map((guildId) => {
      const normalized = normalizeGuildConfigDoc(docByGuildId.get(guildId) || null, guildId);
      const guildMeta = metaMap.get(guildId) || {
        id: guildId,
        name: `Guild ${guildId.slice(-4)}`,
        iconUrl: null,
      };
      const channelsInfo = channelsMap.get(guildId) || { ok: false, channels: [] };
      return {
        ...normalized,
        name: guildMeta.name,
        iconUrl: guildMeta.iconUrl,
        channelsLoaded: channelsInfo.ok,
        channels: channelsInfo.channels,
      };
    });

    return adminOk(
      { guilds, announcementMeta: ANNOUNCEMENT_META },
      {
        generatedAt: Date.now(),
        guildCount: guilds.length,
        botTokenConfigured: Boolean(String(env.RAID_DISCORD_BOT_TOKEN || '').trim()),
      },
    );
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: GUILD_CONFIG_COLLECTION,
    });
    console.error('[admin/bot-settings] GET failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải cấu hình Bot từ MongoDB lúc này. Vui lòng thử lại sau.',
      503,
      { reason: mongoErr.code },
    );
  }
}

export async function onRequestPatch({ request, env, waitUntil }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
  }

  const validated = validateGuildConfigPatch(body);
  if (!validated.ok) {
    return adminError(validated.code, validated.message, validated.status);
  }

  const allowedEnvGuildIds = new Set(parseGuildIds(env));

  try {
    const result = await withRaidDatabase(env, waitUntil, async (db) => {
      const col = db.collection(GUILD_CONFIG_COLLECTION);
      const existing = await col.findOne(
        { guildId: validated.guildId },
        { projection: { _id: 1, guildId: 1 } },
      );

      if (!existing && !allowedEnvGuildIds.has(validated.guildId)) {
        return { forbidden: true };
      }

      await col.updateOne(
        { guildId: validated.guildId },
        { $set: validated.$set, $setOnInsert: validated.$setOnInsert },
        { upsert: true },
      );

      const updatedDoc = await col.findOne(
        { guildId: validated.guildId },
        { projection: GUILD_CONFIG_PROJECTION },
      );

      return { forbidden: false, doc: updatedDoc };
    });

    if (result.forbidden) {
      return adminError(
        'GUILD_NOT_ALLOWED',
        'Guild ID này chưa nằm trong RAID_GUILD_ID và chưa có trong database.',
        403,
      );
    }

    return adminOk(
      { guild: normalizeGuildConfigDoc(result.doc, validated.guildId) },
      { generatedAt: Date.now() },
    );
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: GUILD_CONFIG_COLLECTION,
    });
    console.error('[admin/bot-settings] PATCH failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể lưu cấu hình Bot lúc này. Vui lòng thử lại sau.',
      503,
      { reason: mongoErr.code },
    );
  }
}
