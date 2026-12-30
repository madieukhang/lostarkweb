import { adminError, adminOk } from '../../../lib/adminAuth.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import { fetchBibleRoster } from '../../../lib/raidCheck/bibleRosterParser.js';
import { buildAccountKey } from '../../../lib/raidCheck/dto.js';
import {
  applyAdminQuickRosterRefresh,
  foldCharacterName,
  mutateUserWithOptimisticLock,
} from '../../../lib/raidCheck/userMutations.js';

const MAX_SEEDS_PER_REQUEST = 4;

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value) {
  return cleanStr(value).toLowerCase();
}

function findAccount(userDoc, { accountKey = '', accountName = '' } = {}) {
  const accounts = Array.isArray(userDoc?.accounts) ? userDoc.accounts : [];
  const targetKey = cleanStr(accountKey);
  const targetName = normalizeName(accountName);

  if (targetKey) {
    const seen = new Map();
    for (let idx = 0; idx < accounts.length; idx += 1) {
      const baseKey = buildAccountKey(accounts[idx], idx);
      const count = seen.get(baseKey) || 0;
      seen.set(baseKey, count + 1);
      const computedKey = count === 0 ? baseKey : `${baseKey}#${count}`;
      if (computedKey === targetKey) return accounts[idx];
    }
  }

  if (targetName) {
    return accounts.find((acc) => normalizeName(acc?.accountName) === targetName) || null;
  }

  return null;
}

function buildSearchState(account) {
  const seeds = [];
  const seenSeed = new Set();
  const savedNames = new Set();
  const savedFolded = new Set();
  const savedCids = new Set();

  const addSeed = (raw) => {
    const query = cleanStr(raw);
    const norm = normalizeName(query);
    if (norm && !seenSeed.has(norm) && seeds.length < MAX_SEEDS_PER_REQUEST) {
      seenSeed.add(norm);
      seeds.push(query);
    }
  };

  addSeed(account?.accountName);
  const chars = Array.isArray(account?.characters) ? account.characters : [];
  for (const ch of chars) {
    const name = cleanStr(ch?.name || ch?.charName);
    if (name) {
      savedNames.add(normalizeName(name));
      savedFolded.add(foldCharacterName(name));
    }
    const cid = Number(ch?.bibleCid);
    if (Number.isInteger(cid) && cid > 0) savedCids.add(cid);
  }
  // Prefer highest item-level characters when filling the 4-seed cap
  const sortedByIlvl = [...chars].sort(
    (a, b) => (Number(b?.itemLevel) || 0) - (Number(a?.itemLevel) || 0),
  );
  for (const ch of sortedByIlvl) {
    addSeed(ch?.name || ch?.charName);
  }

  return { seeds, savedNames, savedFolded, savedCids };
}

export async function onRequestPost({ request, env, waitUntil }) {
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

  const discordId = cleanStr(body?.discordId);
  const accountKey = cleanStr(body?.accountKey);
  const accountName = cleanStr(body?.accountName);
  if (!discordId || (!accountKey && !accountName)) {
    return adminError('INVALID_INPUT', 'Thiếu discordId hoặc thông tin roster.', 400);
  }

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
            'accounts.characters.name': 1,
            'accounts.characters.charName': 1,
            'accounts.characters.itemLevel': 1,
            'accounts.characters.bibleCid': 1,
          },
        },
      ),
    );

    if (!userDoc) {
      return adminError('NOT_FOUND', 'Không tìm thấy member trong cơ sở dữ liệu.', 404);
    }

    const account = findAccount(userDoc, { accountKey, accountName });
    if (!account) {
      return adminError('ACCOUNT_NOT_FOUND', 'Không tìm thấy roster tương ứng.', 404);
    }

    const { seeds, savedNames, savedFolded, savedCids } = buildSearchState(account);
    if (seeds.length === 0) {
      return adminError('EMPTY_ROSTER', 'Roster này chưa có nhân vật nào để refresh.', 400);
    }

    let attempted = false;
    let fetchedChars = null;
    let resolvedSeed = null;
    let zeroOverlapCount = 0;
    let abortError = null;

    for (const seed of seeds) {
      attempted = true;
      let probe;
      try {
        probe = await fetchBibleRoster(seed);
      } catch (err) {
        console.warn(`[admin/roster/refresh] fetch failed for "${seed}":`, err?.message || err);
        continue;
      }

      if (!probe.ok) {
        if (probe.httpStatus === 429) {
          abortError = {
            code: 'BIBLE_RATE_LIMITED',
            status: 429,
            message: 'lostark.bible đang giới hạn tốc độ (429). Vui lòng thử lại sau ít phút.',
          };
          break;
        }
        if (probe.blockedByChallenge) {
          abortError = {
            code: 'BIBLE_BLOCKED',
            status: 502,
            message: `lostark.bible tạm thời chặn truy cập (${probe.challengeReason || probe.httpStatus}).`,
          };
          break;
        }
        continue;
      }

      const chars = Array.isArray(probe.characters) ? probe.characters : [];
      if (chars.length === 0) continue;

      const hasOverlap = chars.some((c) => {
        const nameNorm = normalizeName(c?.charName);
        const nameFold = foldCharacterName(c?.charName);
        const cid = Number(c?.cid);
        return (
          (nameNorm && savedNames.has(nameNorm)) ||
          (nameFold && savedFolded.has(nameFold)) ||
          (Number.isInteger(cid) && cid > 0 && savedCids.has(cid))
        );
      });

      if (!hasOverlap) {
        zeroOverlapCount += 1;
        continue;
      }

      fetchedChars = chars;
      resolvedSeed = seed;
      break;
    }

    if (abortError) {
      try {
        await withRaidDatabase(env, waitUntil, (db) =>
          mutateUserWithOptimisticLock({
            collection: db.collection(collectionName),
            discordId,
            mutateFn: (workingDoc) =>
              applyAdminQuickRosterRefresh(workingDoc, {
                accountKey,
                accountName,
                fetchedChars: null,
                resolvedSeed: null,
                attempted,
                now: new Date(),
              }),
          }),
        );
      } catch (stampErr) {
        console.warn('[admin/roster/refresh] failed to stamp attempt after abort:', stampErr?.message || stampErr);
      }
      return adminError(abortError.code, abortError.message, abortError.status);
    }

    const commitOutcome = await withRaidDatabase(env, waitUntil, (db) =>
      mutateUserWithOptimisticLock({
        collection: db.collection(collectionName),
        discordId,
        mutateFn: (workingDoc) =>
          applyAdminQuickRosterRefresh(workingDoc, {
            accountKey,
            accountName,
            fetchedChars,
            resolvedSeed,
            attempted,
            now: new Date(),
          }),
      }),
    );

    if (!commitOutcome.ok) {
      return adminError(commitOutcome.code, commitOutcome.message, commitOutcome.status || 500);
    }

    const finalReason =
      !commitOutcome.refreshed && zeroOverlapCount > 0 && !fetchedChars
        ? 'ZERO_OVERLAP'
        : commitOutcome.reason;

    return adminOk({
      discordId,
      accountKey,
      accountName: account.accountName,
      refreshed: Boolean(commitOutcome.refreshed),
      reason: finalReason || null,
      summary: commitOutcome.summary,
    });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/roster/refresh] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể refresh roster lúc này. Vui lòng thử lại sau.',
      503,
      { reason: mongoErr.code },
    );
  }
}
