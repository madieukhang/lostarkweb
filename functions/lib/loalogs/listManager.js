export function normalizeNameKey(name) {
  return String(name || '').trim().normalize('NFC').toLowerCase();
}

export const MAX_LOOKUP_NAMES = 100;
export const MAX_LOOKUP_NAME_LENGTH = 64;

export function normalizeLookupNames(rawNames) {
  if (!Array.isArray(rawNames)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawNames) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > MAX_LOOKUP_NAME_LENGTH) continue;
    const key = normalizeNameKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ name: trimmed, key });
    if (out.length >= MAX_LOOKUP_NAMES) break;
  }
  return out;
}

export const LIST_REASON_MAX_LENGTH = 1000;
export const MAX_ALTS_COUNT = 60;
export const MAX_EVIDENCE_IMAGE_BYTES = 4 * 1024 * 1024;
export const SNOWFLAKE_RE = /^\d{17,20}$/;

export function detectImageType(bytes) {
  if (!bytes || bytes.byteLength < 12) return null;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function sanitizeEvidenceFilename(rawName, ext = 'png') {
  const safeExt = /^[a-z0-9]{2,5}$/i.test(String(ext || '')) ? String(ext).toLowerCase() : 'png';
  const base = String(rawName || '')
    .trim()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
  return base ? `${base}.${safeExt}` : `evidence.${safeExt}`;
}

export const LIST_COLLECTIONS = Object.freeze({
  black: { type: 'black', collection: 'blacklist', scoped: true, hasNameKey: true },
  watch: { type: 'watch', collection: 'watchlist', scoped: false, hasNameKey: true },
  white: { type: 'white', collection: 'whitelist', scoped: false, hasNameKey: true },
  trusted: { type: 'trusted', collection: 'trustedusers', scoped: false, hasNameKey: false },
});

export const VALID_LIST_TYPES = Object.freeze(Object.keys(LIST_COLLECTIONS));
export const MOVABLE_LIST_TYPES = Object.freeze(['black', 'watch', 'white']);

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isSafeHttpUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return true;
  try {
    const parsed = new URL(text);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeAlts(rawAlts, canonicalName = '') {
  const tokens = [];
  if (Array.isArray(rawAlts)) {
    for (const item of rawAlts) {
      if (typeof item === 'string') tokens.push(item);
    }
  } else if (typeof rawAlts === 'string') {
    for (const part of rawAlts.split(/[,;\n\r]+/)) {
      tokens.push(part);
    }
  }

  const seen = new Set();
  const result = [];

  const pushUnique = (name) => {
    const trimmed = String(name || '').trim().replace(/[\u0000-\u001f\u007f]/g, '');
    if (!trimmed) return;
    const key = normalizeNameKey(trimmed);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(trimmed);
  };

  if (canonicalName) pushUnique(canonicalName);
  for (const token of tokens) {
    if (result.length >= MAX_ALTS_COUNT) break;
    pushUnique(token);
  }
  return result.slice(0, MAX_ALTS_COUNT);
}

export function validateEntryPayload(body, { mode = 'create', currentType = '' } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_BODY', message: 'Dữ liệu không hợp lệ.' };
  }

  const rawType = mode === 'create' ? body.type : body.targetType || body.type || currentType;
  const listType = String(rawType || '').trim();
  if (!LIST_COLLECTIONS[listType]) {
    return { ok: false, code: 'INVALID_TYPE', message: 'Loại danh sách không hợp lệ.' };
  }

  if (mode === 'edit') {
    if (!LIST_COLLECTIONS[currentType]) {
      return { ok: false, code: 'INVALID_CURRENT_TYPE', message: 'Loại danh sách hiện tại không hợp lệ.' };
    }
    if (currentType !== listType && (currentType === 'trusted' || listType === 'trusted')) {
      return {
        ok: false,
        code: 'INVALID_MOVE',
        message: 'Không thể di chuyển giữa Trusted Users và các danh sách Blacklist / Watchlist / Whitelist.',
      };
    }
  }

  const data = { listType };

  if (body.name !== undefined || mode === 'create') {
    const name = String(body.name || '')
      .trim()
      .replace(/[\u0000-\u001f\u007f]/g, '');
    if (name.length < 2 || name.length > 32) {
      return {
        ok: false,
        code: 'INVALID_NAME',
        message: 'Tên nhân vật phải từ 2 đến 32 ký tự.',
      };
    }
    data.name = name;
  }

  if (body.reason !== undefined || mode === 'create') {
    const reason = String(body.reason || '').trim();
    if (reason.length > LIST_REASON_MAX_LENGTH) {
      return {
        ok: false,
        code: 'REASON_TOO_LONG',
        message: `Lý do tối đa ${LIST_REASON_MAX_LENGTH} ký tự.`,
      };
    }
    if (mode === 'create' && listType !== 'trusted' && !reason) {
      return {
        ok: false,
        code: 'REASON_REQUIRED',
        message: 'Vui lòng nhập lý do khi thêm vào Blacklist / Watchlist / Whitelist.',
      };
    }
    data.reason = reason;
  }

  if (listType !== 'trusted') {
    if (body.raid !== undefined || mode === 'create') {
      const raid = String(body.raid || '').trim().replace(/[\u0000-\u001f\u007f]/g, '');
      if (raid.length > 80) {
        return { ok: false, code: 'RAID_TOO_LONG', message: 'Tên raid tối đa 80 ký tự.' };
      }
      data.raid = raid;
    }

    if (body.logsUrl !== undefined || mode === 'create') {
      const logsUrl = String(body.logsUrl || '').trim();
      if (logsUrl.length > 500 || !isSafeHttpUrl(logsUrl)) {
        return {
          ok: false,
          code: 'INVALID_LOGS_URL',
          message: 'Link logs phải bắt đầu bằng http:// hoặc https://.',
        };
      }
      data.logsUrl = logsUrl;
    }
  }

  if (listType === 'black') {
    if (mode === 'create' || body.scope !== undefined || body.guildId !== undefined) {
      const scope = body.scope === undefined ? 'global' : String(body.scope || '').trim();
      if (scope !== 'global' && scope !== 'server') {
        return { ok: false, code: 'INVALID_SCOPE', message: 'scope phải là "global" hoặc "server".' };
      }
      if (scope === 'server') {
        const guildId = String(body.guildId || '').trim();
        if (!SNOWFLAKE_RE.test(guildId)) {
          return {
            ok: false,
            code: 'INVALID_GUILD_ID',
            message: 'Blacklist server-scoped cần Discord Guild ID hợp lệ (17–20 chữ số).',
          };
        }
        data.scope = 'server';
        data.guildId = guildId;
      } else {
        data.scope = 'global';
        data.guildId = '';
      }
    }
  }

  if (body.allCharacters !== undefined || mode === 'create') {
    data.rawAlts = body.allCharacters;
  }

  if (mode === 'edit' && listType !== 'trusted') {
    const noteMode = body.noteMode === undefined ? 'overwrite' : String(body.noteMode || '').trim();
    if (noteMode !== 'overwrite' && noteMode !== 'append') {
      return {
        ok: false,
        code: 'INVALID_NOTE_MODE',
        message: 'noteMode phải là "overwrite" hoặc "append".',
      };
    }
    data.noteMode = noteMode;
  }

  return { ok: true, data };
}

export function applyEditToNotes(
  existingEntry,
  { reason, raid, noteMode = 'overwrite', audit = {}, now = new Date() } = {},
) {
  const existingNotes = Array.isArray(existingEntry?.notes)
    ? existingEntry.notes.map((n) => ({
        ...(n?.at ? { at: n.at } : {}),
        reason: String(n?.reason || '').trim(),
        raid: String(n?.raid || '').trim(),
        byUserId: String(n?.byUserId || '').trim(),
        byName: String(n?.byName || '').trim(),
        ...(n?.requestId ? { requestId: String(n.requestId) } : {}),
      }))
    : [];

  const byUserId = String(audit?.discordId || audit?.userId || '').trim();
  const byName = String(audit?.displayName || audit?.username || audit?.userTag || 'Admin').trim();

  const nextReason = reason !== undefined ? reason : String(existingEntry?.reason || '').trim();
  const nextRaid = raid !== undefined ? raid : String(existingEntry?.raid || '').trim();

  if (noteMode === 'append') {
    const notes = [...existingNotes];
    if (notes.length === 0 && (existingEntry?.reason || existingEntry?.raid)) {
      notes.push({
        at: existingEntry?.addedAt || now,
        reason: String(existingEntry?.reason || '').trim(),
        raid: String(existingEntry?.raid || '').trim(),
        byUserId: String(existingEntry?.addedByUserId || '').trim(),
        byName: String(existingEntry?.addedByDisplayName || existingEntry?.addedByTag || '').trim(),
      });
    }
    notes.push({
      at: now,
      reason: nextReason,
      raid: nextRaid,
      byUserId,
      byName,
    });
    return notes;
  }

  // Overwrite latest note
  if (existingNotes.length === 0) {
    return [
      {
        at: existingEntry?.addedAt || now,
        reason: nextReason,
        raid: nextRaid,
        byUserId: byUserId || String(existingEntry?.addedByUserId || '').trim(),
        byName: byName || String(existingEntry?.addedByDisplayName || '').trim(),
      },
    ];
  }

  const updated = [...existingNotes];
  const last = updated[updated.length - 1];
  updated[updated.length - 1] = {
    ...last,
    reason: nextReason,
    raid: nextRaid,
    byUserId: byUserId || last.byUserId,
    byName: byName || last.byName,
  };
  return updated;
}

export function serializeAdminEntry(
  doc,
  listType,
  { evidenceIdMap = new Map(), guildMetaMap = new Map() } = {},
) {
  if (!doc) return null;
  const rawSha = String(doc.imageSha256 || '').trim().toLowerCase();
  const msgId = String(doc.imageMessageId || '').trim();
  const mappedSha = msgId ? String(evidenceIdMap.get(msgId) || '').trim().toLowerCase() : '';
  const evidenceId = rawSha || mappedSha;
  const safeImageUrl = isSafeHttpUrl(doc.imageUrl) ? String(doc.imageUrl || '').trim() : '';

  let evidenceStatus = 'none';
  if (evidenceId || msgId) {
    evidenceStatus = 'archived';
  } else if (safeImageUrl) {
    evidenceStatus = 'legacy';
  }

  const notes = Array.isArray(doc.notes)
    ? doc.notes.map((n) => ({
        at: toIsoString(n?.at),
        reason: String(n?.reason || '').trim(),
        raid: String(n?.raid || '').trim(),
        byUserId: String(n?.byUserId || '').trim(),
        byName: String(n?.byName || '').trim(),
      }))
    : [];

  if (notes.length === 0 && listType !== 'trusted' && (doc.reason || doc.raid)) {
    notes.push({
      at: toIsoString(doc.addedAt),
      reason: String(doc.reason || '').trim(),
      raid: String(doc.raid || '').trim(),
      byUserId: String(doc.addedByUserId || '').trim(),
      byName: String(doc.addedByDisplayName || doc.addedByName || doc.addedByTag || '').trim(),
    });
  }

  const scope = listType === 'black' ? (doc.scope === 'server' ? 'server' : 'global') : null;
  const guildId = scope === 'server' ? String(doc.guildId || '').trim() : '';
  const guildMeta = guildId ? guildMetaMap.get(guildId) : null;
  const guildName = guildMeta?.name || (guildId ? `Guild ${guildId.slice(-4)}` : '');

  const rawLogsUrl = String(doc.logsUrl || '').trim();

  return {
    id: String(doc._id || ''),
    listType,
    name: String(doc.name || '').trim(),
    nameKey: String(doc.nameKey || '').trim(),
    reason: String(doc.reason || '').trim(),
    raid: String(doc.raid || '').trim(),
    logsUrl: isSafeHttpUrl(rawLogsUrl) ? rawLogsUrl : '',
    scope,
    guildId,
    guildName,
    allCharacters: Array.isArray(doc.allCharacters)
      ? doc.allCharacters.map((c) => String(c || '').trim()).filter(Boolean)
      : [],
    enrichmentSource: doc.enrichmentSource || null,
    enrichedAt: toIsoString(doc.enrichedAt),
    addedByUserId: String(doc.addedByUserId || '').trim(),
    addedByDisplayName: String(
      doc.addedByDisplayName || doc.addedByName || doc.addedByTag || '',
    ).trim(),
    addedByTag: String(doc.addedByTag || '').trim(),
    addedAt: toIsoString(doc.addedAt),
    notes,
    imageUrl: safeImageUrl,
    imageSha256: rawSha,
    imageMessageId: msgId,
    evidenceId,
    evidenceUrl: evidenceId ? `/api/admin/loalogs/evidence?id=${encodeURIComponent(evidenceId)}` : '',
    evidenceStatus,
  };
}
