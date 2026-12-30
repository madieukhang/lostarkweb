import { adminError, adminOk } from '../../../lib/adminAuth.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import { fetchBibleRoster } from '../../../lib/raidCheck/bibleRosterParser.js';
import { buildAccountKey } from '../../../lib/raidCheck/dto.js';
import { buildBibleRosterPreview } from '../../../lib/raidCheck/userMutations.js';

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value) {
  return cleanStr(value).toLowerCase();
}

function findMatchingAccount(userDoc, { accountKey = '', accountName = '' } = {}) {
  const accounts = Array.isArray(userDoc?.accounts) ? userDoc.accounts : [];
  if (accountKey) {
    const seen = new Map();
    for (let idx = 0; idx < accounts.length; idx += 1) {
      const base = buildAccountKey(accounts[idx], idx);
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      const key = count === 0 ? base : `${base}#${count}`;
      if (key === accountKey) return accounts[idx];
    }
  }
  if (accountName) {
    const target = normalizeName(accountName);
    return accounts.find((acc) => normalizeName(acc?.accountName) === target) || null;
  }
  return null;
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Dữ liệu gửi lên không hợp lệ.', 400);
  }

  const seedCharacterName = cleanStr(body?.seedCharacterName);
  const mode = cleanStr(body?.mode || 'add').toLowerCase() === 'edit' ? 'edit' : 'add';
  const discordId = cleanStr(body?.discordId);
  const accountKey = cleanStr(body?.accountKey);
  const accountName = cleanStr(body?.accountName);

  if (!seedCharacterName) {
    return adminError('INVALID_INPUT', 'Vui lòng nhập tên 1 nhân vật trên lostark.bible.', 400);
  }
  if (seedCharacterName.length > 40) {
    return adminError('INVALID_INPUT', 'Tên nhân vật quá dài (tối đa 40 ký tự).', 400);
  }

  try {
    const fetchResult = await fetchBibleRoster(seedCharacterName);

    if (!fetchResult.ok) {
      if (fetchResult.httpStatus === 404) {
        return adminError(
          'ROSTER_NOT_FOUND_ON_BIBLE',
          `Không tìm thấy nhân vật "${seedCharacterName}" trên lostark.bible (NA).`,
          404,
        );
      }
      if (fetchResult.blockedByChallenge) {
        return adminError(
          'BIBLE_BLOCKED',
          `lostark.bible đang chặn hoặc giới hạn yêu cầu (${fetchResult.challengeReason || fetchResult.httpStatus}). Vui lòng thử lại sau.`,
          502,
          { httpStatus: fetchResult.httpStatus, reason: fetchResult.challengeReason },
        );
      }
      return adminError(
        'BIBLE_FETCH_FAILED',
        `Không thể lấy roster từ lostark.bible (HTTP ${fetchResult.httpStatus}).`,
        502,
        { httpStatus: fetchResult.httpStatus },
      );
    }

    if (fetchResult.characters.length === 0) {
      return adminError(
        'ROSTER_NOT_FOUND_ON_BIBLE',
        `Roster của "${seedCharacterName}" đang ẩn hoặc không có nhân vật hiển thị trên lostark.bible.`,
        404,
      );
    }

    let existingAccount = null;
    if (mode === 'edit' && discordId && String(env.RAID_MONGODB_URI || '').trim()) {
      const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
      try {
        const userDoc = await withRaidDatabase(env, waitUntil, (db) =>
          db.collection(collectionName).findOne(
            { discordId },
            {
              projection: {
                _id: 0,
                discordId: 1,
                'accounts.accountName': 1,
                'accounts.characters.id': 1,
                'accounts.characters.name': 1,
                'accounts.characters.charName': 1,
                'accounts.characters.class': 1,
                'accounts.characters.className': 1,
                'accounts.characters.itemLevel': 1,
                'accounts.characters.combatScore': 1,
                'accounts.characters.bibleCid': 1,
              },
            },
          ),
        );
        existingAccount = findMatchingAccount(userDoc, { accountKey, accountName });
      } catch (err) {
        const mongoErr = serializeMongoError(err, {
          MONGODB_URI: env.RAID_MONGODB_URI,
          MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
          MONGODB_COLLECTION: collectionName,
        });
        console.error('[admin/roster/preview-bible] db lookup failed:', mongoErr);
        return adminError(
          'UPSTREAM_UNAVAILABLE',
          'Không thể đọc roster hiện tại từ MongoDB để so sánh. Vui lòng thử lại.',
          503,
          { reason: mongoErr.code },
        );
      }
    }

    const characters = buildBibleRosterPreview({
      bibleCharacters: fetchResult.characters,
      existingAccount,
      mode,
    });
    const fetchedCids = fetchResult.characters
      .map((c) => Number(c?.cid))
      .filter((c) => Number.isFinite(c) && c > 0);

    return adminOk({
      seedCharacterName,
      mode,
      elapsedMs: fetchResult.elapsedMs,
      characters,
      fetchedCids,
      existingAccountName: existingAccount?.accountName || accountName || null,
    });
  } catch (err) {
    console.error('[admin/roster/preview-bible] failed:', err?.message || err);
    return adminError(
      'UPSTREAM_ERROR',
      err?.message || 'Lỗi khi kết nối tới lostark.bible.',
      502,
    );
  }
}
