import { buildAccountKey } from '../raidCheck/dto.js';
import {
  RAID_ORDER,
  getGatesForRaid,
  getRaidLabel,
  getRaidModeDisplayLabel,
  getRaidRequirementMap,
  normalizeModeKey,
} from '../raidCheck/raidCatalog.js';
import { applyAdminRaidSet } from '../raidCheck/userMutations.js';
import { getTargetResetKey, weeklyResetStartMs } from '../raidCheck/weeklyReset.js';
import { normalizeLocalSyncDifficulty } from './catalog.js';

export const MAX_LOCAL_SYNC_BATCH_ITEMS = 120;

const VALID_RAID_KEYS = new Set(RAID_ORDER);
const RAID_REQUIREMENT_MAP = getRaidRequirementMap();

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value) {
  return cleanStr(value).toLowerCase();
}

function getCharacterName(character) {
  return cleanStr(character?.name || character?.charName);
}

function resolveAccountIndex(userDoc, { accountKey = '', accountName = '' } = {}) {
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
      if (computedKey === targetKey) return idx;
    }
  }

  if (targetName) {
    return accounts.findIndex((acc) => normalizeName(acc?.accountName) === targetName);
  }

  return -1;
}

function resolveCharacterIndex(account, { characterId = '', characterName = '' } = {}) {
  const chars = Array.isArray(account?.characters) ? account.characters : [];
  const targetId = cleanStr(characterId);
  const targetName = normalizeName(characterName);

  if (targetId) {
    const byId = chars.findIndex((c) => cleanStr(c?.id) === targetId);
    if (byId >= 0) return byId;
  }

  if (targetName) {
    return chars.findIndex((c) => normalizeName(getCharacterName(c)) === targetName);
  }

  return -1;
}

function resolveGateIndex(raidKey, rawGate) {
  const gates = getGatesForRaid(raidKey);
  const cleanGate = cleanStr(rawGate).toUpperCase();
  if (!cleanGate) return -1;
  return gates.findIndex((g) => g.toUpperCase() === cleanGate);
}

function deduplicateItems(rawItems) {
  const merged = new Map();
  const invalid = [];

  for (const item of Array.isArray(rawItems) ? rawItems : []) {
    const discordId = cleanStr(item?.discordId);
    const accountKey = cleanStr(item?.accountKey);
    const accountName = cleanStr(item?.accountName);
    const characterId = cleanStr(item?.characterId);
    const characterName = cleanStr(item?.characterName);
    const raidKey = cleanStr(item?.raidKey);
    const modeKey = normalizeModeKey(item?.modeKey);
    const clientKey = cleanStr(item?.clientKey);

    if (!discordId || !VALID_RAID_KEYS.has(raidKey) || !modeKey || !RAID_REQUIREMENT_MAP[`${raidKey}_${modeKey}`]) {
      invalid.push({
        clientKey,
        discordId,
        characterName,
        raidKey,
        modeKey,
        reason: 'INVALID_TARGET',
        message: 'Mục đồng bộ không hợp lệ.',
      });
      continue;
    }

    const officialGates = getGatesForRaid(raidKey);
    const gateIndex = resolveGateIndex(raidKey, item?.gate);
    if (gateIndex < 0) {
      invalid.push({
        clientKey,
        discordId,
        characterName,
        raidKey,
        modeKey,
        reason: 'INVALID_GATE',
        message: `Gate "${cleanStr(item?.gate)}" không hợp lệ cho ${getRaidLabel(raidKey)}.`,
      });
      continue;
    }

    const clearedAtRaw = Number(item?.clearedAt);
    const clearedAt = Number.isFinite(clearedAtRaw) && clearedAtRaw > 0 ? clearedAtRaw : 0;

    const dedupKey = [
      discordId,
      accountKey || normalizeName(accountName),
      characterId || normalizeName(characterName),
      raidKey,
      modeKey,
    ].join('::');

    const existing = merged.get(dedupKey);
    if (!existing) {
      merged.set(dedupKey, {
        discordId,
        accountKey,
        accountName,
        characterId,
        characterName,
        raidKey,
        modeKey,
        gateIndex,
        gate: officialGates[gateIndex],
        clearedAt,
        allowModeOverwrite: item?.allowModeOverwrite === true,
        clientKeys: clientKey ? [clientKey] : [],
      });
    } else {
      if (gateIndex > existing.gateIndex) {
        existing.gateIndex = gateIndex;
        existing.gate = officialGates[gateIndex];
      }
      if (clearedAt > existing.clearedAt) {
        existing.clearedAt = clearedAt;
      }
      existing.allowModeOverwrite = existing.allowModeOverwrite || item?.allowModeOverwrite === true;
      if (clientKey && !existing.clientKeys.includes(clientKey)) {
        existing.clientKeys.push(clientKey);
      }
    }
  }

  // Sort oldest-first (matching bot apply-targets.js) so a newer clear remains
  // the source of truth when a character splits gates across difficulties.
  const sorted = [...merged.values()].sort(
    (a, b) => (a.clearedAt - b.clearedAt) || (a.gateIndex - b.gateIndex),
  );

  return { items: sorted, invalid };
}

/**
 * Pure batch mutation for a single User document (intended to run inside
 * `mutateUserWithOptimisticLock`). Enforces server-side safety rules:
 * - Rejects stale `expectedResetKey` with 409 `WEEK_ROLLED_OVER`.
 * - Refuses to overwrite existing current-week clears in a different difficulty
 *   unless `allowModeOverwrite === true`.
 * - Skips already-synced gates without touching timestamps.
 */
export function applyAdminLocalSyncBatch(
  userDoc,
  rawItems,
  { expectedResetKey = '', now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const currentResetKey = getTargetResetKey(nowDate);
  const weekStartMs = weeklyResetStartMs(nowDate);

  if (expectedResetKey && cleanStr(expectedResetKey) !== currentResetKey) {
    return {
      ok: false,
      code: 'WEEK_ROLLED_OVER',
      status: 409,
      message: `Đã sang tuần reset mới (${currentResetKey}). Vui lòng tải lại dữ liệu trước khi ghi.`,
      details: { expectedResetKey: cleanStr(expectedResetKey), currentResetKey },
    };
  }

  const { items, invalid } = deduplicateItems(rawItems);
  const applied = [];
  const skipped = [];
  const failed = [...invalid];
  const completedRaidsInBatch = new Set();
  let changed = false;

  for (const item of items) {
    const accountIndex = resolveAccountIndex(userDoc, {
      accountKey: item.accountKey,
      accountName: item.accountName,
    });
    if (accountIndex < 0) {
      failed.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: item.characterName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        reason: 'ACCOUNT_NOT_FOUND',
        message: 'Không tìm thấy roster tương ứng.',
      });
      continue;
    }

    const account = userDoc.accounts[accountIndex];
    const charIndex = resolveCharacterIndex(account, {
      characterId: item.characterId,
      characterName: item.characterName,
    });
    if (charIndex < 0) {
      failed.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: item.characterName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        reason: 'CHARACTER_NOT_FOUND',
        message: 'Không tìm thấy nhân vật trong roster.',
      });
      continue;
    }

    const character = account.characters[charIndex];
    const resolvedCharName = getCharacterName(character);
    const officialGates = getGatesForRaid(item.raidKey);
    const existingRaid = character?.assignedRaids?.[item.raidKey] || {};
    const existingClearedGates = [];
    let existingClearedModeKey = null;

    for (const g of officialGates) {
      const entry = existingRaid[g];
      const completedAt = Number(entry?.completedDate);
      if (Number.isFinite(completedAt) && completedAt >= weekStartMs) {
        existingClearedGates.push(g);
        if (!existingClearedModeKey) {
          existingClearedModeKey =
            normalizeLocalSyncDifficulty(entry?.difficulty) ||
            normalizeModeKey(existingRaid.modeKey) ||
            null;
        }
      }
    }

    const batchRaidKey = `${accountIndex}::${charIndex}::${item.raidKey}`;
    if (completedRaidsInBatch.has(batchRaidKey)) {
      const isDifferentMode = Boolean(existingClearedModeKey && existingClearedModeKey !== item.modeKey);
      skipped.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: item.gate,
        existingModeKey: existingClearedModeKey || null,
        existingModeLabel: existingClearedModeKey
          ? getRaidModeDisplayLabel(item.raidKey, existingClearedModeKey)
          : null,
        reason: isDifferentMode ? 'mode_conflict' : 'already_synced',
      });
      continue;
    }

    // Safety Rule: never overwrite a different difficulty cleared this week
    // unless the admin explicitly ticked overwrite.
    if (
      existingClearedGates.length > 0 &&
      existingClearedModeKey &&
      existingClearedModeKey !== item.modeKey &&
      item.allowModeOverwrite !== true
    ) {
      skipped.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: item.gate,
        existingModeKey: existingClearedModeKey,
        existingModeLabel: getRaidModeDisplayLabel(item.raidKey, existingClearedModeKey),
        reason: 'mode_conflict',
      });
      continue;
    }

    // Skip if every requested gate is already completed this week in matching mode.
    const sameModeOrUnset = !existingClearedModeKey || existingClearedModeKey === item.modeKey;
    const highestExistingSameModeGateIndex =
      existingClearedGates.length > 0 && sameModeOrUnset
        ? Math.max(...existingClearedGates.map((g) => officialGates.indexOf(g)))
        : -1;

    const requiredGates = officialGates.slice(0, item.gateIndex + 1);
    const alreadySynced =
      existingClearedGates.length > 0 &&
      sameModeOrUnset &&
      requiredGates.every((g) => existingClearedGates.includes(g));

    if (alreadySynced) {
      if (existingClearedGates.length >= officialGates.length) {
        completedRaidsInBatch.add(batchRaidKey);
      }
      skipped.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: item.gate,
        reason: 'already_synced',
      });
      continue;
    }

    // Prevent gate regression (e.g. if DB has G2 cleared without G1 and batch sends G1)
    const effectiveGateIndex =
      sameModeOrUnset && highestExistingSameModeGateIndex > item.gateIndex
        ? highestExistingSameModeGateIndex
        : item.gateIndex;
    const effectiveGate = officialGates[effectiveGateIndex];
    const action = effectiveGateIndex >= officialGates.length - 1 ? 'complete' : 'process';

    const outcome = applyAdminRaidSet(userDoc, {
      accountKey: item.accountKey,
      accountName: item.accountName,
      characterId: item.characterId,
      characterName: item.characterName,
      raidKey: item.raidKey,
      modeKey: item.modeKey,
      action,
      gate: effectiveGate,
      expectedResetKey,
      now: nowDate,
    });

    if (!outcome.ok) {
      failed.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: effectiveGate,
        reason: outcome.code,
        message: outcome.message,
      });
      continue;
    }

    if (outcome.changed) {
      changed = true;
      if (effectiveGateIndex >= officialGates.length - 1) {
        completedRaidsInBatch.add(batchRaidKey);
      }
      applied.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        raidLabel: getRaidLabel(item.raidKey),
        modeKey: item.modeKey,
        modeLabel: getRaidModeDisplayLabel(item.raidKey, item.modeKey),
        gate: effectiveGate,
        overwroteMode:
          existingClearedGates.length > 0 &&
          Boolean(existingClearedModeKey && existingClearedModeKey !== item.modeKey),
        previousModeKey:
          existingClearedGates.length > 0 && existingClearedModeKey !== item.modeKey
            ? existingClearedModeKey
            : null,
      });
    } else {
      skipped.push({
        clientKeys: item.clientKeys,
        discordId: item.discordId,
        characterName: resolvedCharName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: effectiveGate,
        reason: 'already_synced',
      });
    }
  }

  let extraSet = null;
  const nowMs = nowDate.getTime();
  if (applied.length > 0 && userDoc?.localSyncEnabled === true && Number.isFinite(nowMs) && nowMs > 0) {
    const existingLocalSyncAt = Number(userDoc?.lastLocalSyncAt);
    const prevLocalSyncAt =
      Number.isFinite(existingLocalSyncAt) && existingLocalSyncAt > 0
        ? existingLocalSyncAt
        : 0;
    const nextLocalSyncAt = Math.max(prevLocalSyncAt, nowMs);
    userDoc.lastLocalSyncAt = nextLocalSyncAt;
    extraSet = { lastLocalSyncAt: nextLocalSyncAt };
  }

  return {
    ok: true,
    changed,
    ...(extraSet ? { extraSet } : {}),
    result: { applied, skipped, failed },
  };
}
