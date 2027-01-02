import {
  GOLD_RAID_CAP_PER_CHARACTER,
  RAID_CHECK_MIN_ITEM_LEVEL,
  ROSTER_NOTE_WINDOW_MS,
  ensureAssignedRaids,
  getGoldOverride,
  parseCombatScore,
  resolveClassInfo,
} from './characterViewModel.js';
import { buildAccountKey } from './dto.js';
import {
  RAID_ORDER,
  RAID_REQUIREMENTS,
  getGatesForRaid,
  getRaidLabel,
  getRaidModeDisplayLabel,
  getRaidRequirementMap,
  hasRaidMode,
  normalizeModeKey,
} from './raidCatalog.js';
import { ensureFreshWeekInMemory, getTargetResetKey } from './weeklyReset.js';

export const GOLD_EARNER_CAP_PER_ACCOUNT = 6;
export const MAX_CHARACTERS_PER_ACCOUNT = 20;
export const MAX_RAID_SET_BATCH_ITEMS = 120;
const VALID_RAID_KEYS = new Set(RAID_ORDER);
const VALID_ACTIONS = new Set(['complete', 'process', 'reset']);
const ALLOWED_MUTATION_EXTRA_SET_FIELDS = new Set(['lastLocalSyncAt']);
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

function clonePlain(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(code, status, message, details = null) {
  return { ok: false, code, status, message, details };
}

function getCompletedGateKeys(raidData) {
  return Object.keys(raidData || {})
    .filter((k) => /^G\d+$/i.test(k) && Number(raidData[k]?.completedDate) > 0)
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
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

function resolveCurrentRaidModeKey(character, raidKey) {
  const normalized = ensureAssignedRaids(character)[raidKey] || {};
  const explicit = normalizeModeKey(normalized.modeKey);
  if (explicit && RAID_REQUIREMENT_MAP[`${raidKey}_${explicit}`]) return explicit;

  const gateDiff = normalizeModeKey(normalized.G1?.difficulty || normalized.G2?.difficulty);
  if (gateDiff === 'nm' || gateDiff === 'level 1') return 'normal';
  if (gateDiff === 'hm' || gateDiff === 'level 2') return 'hard';
  if (gateDiff === 'level 3' || gateDiff === 'the first' || gateDiff === 'tf') return 'nightmare';
  if (gateDiff && RAID_REQUIREMENT_MAP[`${raidKey}_${gateDiff}`]) return gateDiff;
  return 'normal';
}

function preserveBaselineModeOnClear(
  raidData,
  raidKey,
  { previousModeKey = null, nextModeKey = null, itemLevel = 0 } = {},
) {
  const targetModeKey = normalizeModeKey(nextModeKey);
  if (!raidData || !targetModeKey || !RAID_REQUIREMENT_MAP[`${raidKey}_${targetModeKey}`]) {
    return raidData;
  }

  const rawExistingPending = normalizeModeKey(raidData.pendingModeKey);
  const existingPending =
    rawExistingPending && RAID_REQUIREMENT_MAP[`${raidKey}_${rawExistingPending}`]
      ? rawExistingPending
      : null;

  if (existingPending && existingPending === targetModeKey) {
    delete raidData.pendingModeKey;
    delete raidData.pendingModeAuto;
    return raidData;
  }
  if (existingPending) {
    return raidData;
  }

  const previous = normalizeModeKey(previousModeKey);
  if (!previous || previous === targetModeKey) return raidData;

  const requirement = RAID_REQUIREMENT_MAP[`${raidKey}_${previous}`];
  if (!requirement || (Number(itemLevel) || 0) < requirement.minItemLevel) {
    return raidData;
  }

  raidData.pendingModeKey = previous;
  raidData.pendingModeAuto = true;
  return raidData;
}

function restorePendingModeIfCleared(raidData, raidKey, { itemLevel = 0 } = {}) {
  if (!raidData?.pendingModeKey) {
    return { restored: false, clearedPending: false, modeKey: null };
  }
  if (getCompletedGateKeys(raidData).length > 0) {
    return { restored: false, clearedPending: false, modeKey: null };
  }

  const pendingModeKey = normalizeModeKey(raidData.pendingModeKey);
  const requirement = pendingModeKey ? RAID_REQUIREMENT_MAP[`${raidKey}_${pendingModeKey}`] || null : null;
  if (!requirement || (Number(itemLevel) || 0) < requirement.minItemLevel) {
    delete raidData.pendingModeKey;
    delete raidData.pendingModeAuto;
    return { restored: false, clearedPending: true, modeKey: null };
  }

  raidData.modeKey = pendingModeKey;
  delete raidData.pendingModeKey;
  delete raidData.pendingModeAuto;
  const label = getRaidModeDisplayLabel(raidKey, pendingModeKey);
  for (const gate of getGatesForRaid(raidKey)) {
    raidData[gate] = { difficulty: label, completedDate: null };
  }
  return { restored: true, clearedPending: true, modeKey: pendingModeKey };
}

function reseedAccountName(userDoc, account) {
  const otherNames = new Set(
    (userDoc.accounts || [])
      .filter((other) => other !== account)
      .map((other) => normalizeName(other?.accountName))
      .filter(Boolean),
  );
  const candidate = (account.characters || []).find((c) => {
    const nameKey = normalizeName(getCharacterName(c));
    return nameKey && !otherNames.has(nameKey);
  });
  if (!candidate) return null;
  const nextName = getCharacterName(candidate);
  account.accountName = nextName;
  return nextName;
}

/**
 * Execute a read-modify-write cycle on a full User document in `manage.users`
 * using Mongoose-compatible `__v` optimistic concurrency.
 * Never uses field projection on read so private fields (sideTasks,
 * sharedTasks, tasks, lastLocalSyncToken, etc.) remain untouched.
 */
export async function mutateUserWithOptimisticLock({
  collection,
  discordId,
  mutateFn,
  now = new Date(),
  maxAttempts = 5,
}) {
  const cleanDiscordId = cleanStr(discordId);
  if (!cleanDiscordId) {
    return fail('INVALID_INPUT', 400, 'Thiếu discordId hợp lệ.');
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const existingDoc = await collection.findOne({ discordId: cleanDiscordId });
    if (!existingDoc) {
      return fail('NOT_FOUND', 404, 'Không tìm thấy member trong cơ sở dữ liệu.');
    }

    const workingDoc = clonePlain(existingDoc);
    const didRollWeek = ensureFreshWeekInMemory(workingDoc, nowDate);
    const outcome = await mutateFn(workingDoc, { nowDate, nowMs, didRollWeek });

    if (!outcome?.ok) {
      return outcome;
    }

    if (!outcome.changed && !didRollWeek) {
      return { ...outcome, saved: false, userDoc: workingDoc };
    }

    const hasNumericVersion = typeof existingDoc.__v === 'number';
    const filter = hasNumericVersion
      ? { _id: existingDoc._id, __v: existingDoc.__v }
      : { _id: existingDoc._id, __v: { $exists: false } };

    const setDoc = {
      accounts: workingDoc.accounts,
      weeklyResetKey: workingDoc.weeklyResetKey,
      updatedAt: new Date(nowMs),
    };
    if (outcome.extraSet && typeof outcome.extraSet === 'object') {
      for (const [field, value] of Object.entries(outcome.extraSet)) {
        if (
          ALLOWED_MUTATION_EXTRA_SET_FIELDS.has(field) &&
          value !== undefined &&
          !(typeof value === 'number' && !Number.isFinite(value))
        ) {
          setDoc[field] = value;
          workingDoc[field] = value;
        }
      }
    }

    const update = hasNumericVersion
      ? {
          $set: setDoc,
          $inc: { __v: 1 },
        }
      : {
          $set: {
            ...setDoc,
            __v: 1,
          },
        };

    const result = await collection.updateOne(filter, update);
    if (result?.matchedCount === 1) {
      return {
        ...outcome,
        saved: true,
        didRollWeek,
        userDoc: workingDoc,
      };
    }

    if (attempt < maxAttempts) {
      await sleep(40 * attempt);
    }
  }

  return fail(
    'VERSION_CONFLICT',
    409,
    'Dữ liệu vừa được cập nhật song song (bot hoặc phiên khác). Vui lòng thử lại.',
  );
}

/**
 * Pure mutation matching bot `/raid-set` semantics (complete, cumulative process, reset).
 */
export function applyAdminRaidSet(
  userDoc,
  {
    accountKey = '',
    accountName = '',
    characterId = '',
    characterName = '',
    raidKey = '',
    modeKey = '',
    action = '',
    gate = '',
    expectedResetKey = '',
    now = new Date(),
  } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const currentResetKey = getTargetResetKey(nowDate);

  if (expectedResetKey && cleanStr(expectedResetKey) !== currentResetKey) {
    return fail(
      'WEEK_ROLLED_OVER',
      409,
      `Đã sang tuần reset mới (${currentResetKey}). Vui lòng tải lại dữ liệu trước khi cập nhật.`,
      { expectedResetKey: cleanStr(expectedResetKey), currentResetKey },
    );
  }

  const cleanRaidKey = cleanStr(raidKey);
  if (!VALID_RAID_KEYS.has(cleanRaidKey)) {
    return fail('INVALID_RAID', 400, 'Raid không hợp lệ.');
  }

  const cleanAction = cleanStr(action).toLowerCase();
  if (!VALID_ACTIONS.has(cleanAction)) {
    return fail('INVALID_ACTION', 400, 'Hành động raid-set không hợp lệ (complete, process, reset).');
  }

  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];
  const charIndex = resolveCharacterIndex(account, { characterId, characterName });
  if (charIndex < 0) {
    return fail('CHARACTER_NOT_FOUND', 404, 'Không tìm thấy nhân vật trong roster.');
  }

  const character = account.characters[charIndex];
  if (!character.assignedRaids || typeof character.assignedRaids !== 'object') {
    character.assignedRaids = {};
  }

  const currentModeKey = resolveCurrentRaidModeKey(character, cleanRaidKey);
  const requestedModeKey = normalizeModeKey(modeKey);
  const targetModeKey = requestedModeKey || currentModeKey;
  const requirement = RAID_REQUIREMENT_MAP[`${cleanRaidKey}_${targetModeKey}`] || null;
  if (!requirement) {
    return fail('INVALID_MODE', 400, 'Độ khó raid không hợp lệ.');
  }

  const officialGates = getGatesForRaid(cleanRaidKey);
  const existingRaw = character.assignedRaids[cleanRaidKey] || {};
  const nextRaid = { ...existingRaw };

  // Preserve persistent metadata fields
  const goldOverride = getGoldOverride(existingRaw);
  delete nextRaid.goldDisabled;
  delete nextRaid.goldForced;
  if (goldOverride) nextRaid.goldOverride = goldOverride;
  else delete nextRaid.goldOverride;

  if (existingRaw.hidden === true) nextRaid.hidden = true;
  else delete nextRaid.hidden;

  const modeLabel = getRaidModeDisplayLabel(cleanRaidKey, targetModeKey);
  const itemLevel = Number(character?.itemLevel) || 0;

  let changed = false;

  if (cleanAction === 'reset') {
    const keepLabel = getRaidModeDisplayLabel(cleanRaidKey, currentModeKey) || modeLabel;
    for (const g of officialGates) {
      const prevTs = Number(existingRaw[g]?.completedDate) || 0;
      if (prevTs > 0) changed = true;
      nextRaid[g] = {
        difficulty: cleanStr(existingRaw[g]?.difficulty) || keepLabel,
        completedDate: null,
      };
    }
    const restoreResult = restorePendingModeIfCleared(nextRaid, cleanRaidKey, { itemLevel });
    if (restoreResult.restored || restoreResult.clearedPending) {
      changed = true;
    }
    const finalModeKey = restoreResult.restored ? restoreResult.modeKey : currentModeKey;
    const finalModeLabel = restoreResult.restored
      ? getRaidModeDisplayLabel(cleanRaidKey, finalModeKey)
      : keepLabel;
    character.assignedRaids[cleanRaidKey] = nextRaid;
    return {
      ok: true,
      changed,
      actionResult: {
        action: cleanAction,
        raidKey: cleanRaidKey,
        modeKey: finalModeKey,
        raidLabel: getRaidLabel(cleanRaidKey),
        modeLabel: finalModeLabel,
        characterName: getCharacterName(character),
        gate: null,
      },
    };
  }

  if (itemLevel < requirement.minItemLevel) {
    return fail(
      'INELIGIBLE_ITEM_LEVEL',
      400,
      `${getCharacterName(character)} (${itemLevel.toFixed(0)}) chưa đủ iLvl ${requirement.minItemLevel} cho ${requirement.label}.`,
    );
  }

  let targetGateIndex = officialGates.length - 1;
  if (cleanAction === 'process') {
    const cleanGate = cleanStr(gate).toUpperCase();
    const idx = officialGates.findIndex((g) => g.toUpperCase() === cleanGate);
    if (idx < 0) {
      return fail('INVALID_GATE', 400, `Gate "${gate}" không hợp lệ cho ${getRaidLabel(cleanRaidKey)}.`);
    }
    targetGateIndex = idx;
  }

  const modeSwitched = Boolean(requestedModeKey && requestedModeKey !== currentModeKey);
  if (modeSwitched) {
    changed = true;
  }
  preserveBaselineModeOnClear(nextRaid, cleanRaidKey, {
    previousModeKey: currentModeKey,
    nextModeKey: targetModeKey,
    itemLevel,
  });
  if (
    normalizeModeKey(nextRaid.pendingModeKey) !== normalizeModeKey(existingRaw.pendingModeKey) ||
    Boolean(nextRaid.pendingModeAuto) !== Boolean(existingRaw.pendingModeAuto)
  ) {
    changed = true;
  }
  if (normalizeModeKey(existingRaw.modeKey) !== targetModeKey) {
    changed = true;
  }
  nextRaid.modeKey = targetModeKey;

  for (let i = 0; i < officialGates.length; i += 1) {
    const g = officialGates[i];
    const shouldBeDone = i <= targetGateIndex;
    const prevEntry = existingRaw[g] || {};
    const prevDone = Number(prevEntry.completedDate) > 0;
    const prevDiff = normalizeName(prevEntry.difficulty);
    const sameDiff = prevDiff === normalizeName(modeLabel);

    if (shouldBeDone) {
      if (!prevDone || !sameDiff || modeSwitched) {
        nextRaid[g] = { difficulty: modeLabel, completedDate: nowMs };
        changed = true;
      } else {
        nextRaid[g] = { difficulty: modeLabel, completedDate: Number(prevEntry.completedDate) };
      }
    } else {
      if (prevDone || !sameDiff) {
        changed = true;
      }
      nextRaid[g] = { difficulty: modeLabel, completedDate: null };
    }
  }

  character.assignedRaids[cleanRaidKey] = nextRaid;

  return {
    ok: true,
    changed,
    actionResult: {
      action: cleanAction,
      raidKey: cleanRaidKey,
      modeKey: targetModeKey,
      raidLabel: getRaidLabel(cleanRaidKey),
      modeLabel,
      characterName: getCharacterName(character),
      gate: cleanAction === 'process' ? officialGates[targetGateIndex] : null,
    },
  };
}

/**
 * Pure batch mutation applying multiple `/raid-set` actions onto one user
 * document under a single optimistic lock cycle. Deduplicates targets keeping
 * the last requested action per (account, character, raid).
 */
export function applyAdminRaidSetBatch(
  userDoc,
  items = [],
  { expectedResetKey = '', now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const currentResetKey = getTargetResetKey(nowDate);

  if (expectedResetKey && cleanStr(expectedResetKey) !== currentResetKey) {
    return fail(
      'WEEK_ROLLED_OVER',
      409,
      `Đã sang tuần reset mới (${currentResetKey}). Vui lòng tải lại dữ liệu trước khi lưu.`,
      { expectedResetKey: cleanStr(expectedResetKey), currentResetKey },
    );
  }

  const applied = [];
  const skipped = [];
  const failed = [];
  const discordId = cleanStr(userDoc?.discordId);

  const deduped = new Map();
  const order = [];
  for (const rawItem of Array.isArray(items) ? items : []) {
    const accountToken = normalizeName(rawItem?.accountKey || rawItem?.accountName);
    const charToken = normalizeName(rawItem?.characterId || rawItem?.characterName);
    const raidToken = normalizeName(rawItem?.raidKey);
    const dedupeKey = `${accountToken}|${charToken}|${raidToken}`;
    if (deduped.has(dedupeKey)) {
      const prev = deduped.get(dedupeKey);
      const prevKey = cleanStr(prev?.key || prev?.clientKey);
      skipped.push({
        key: prevKey,
        discordId,
        characterName: cleanStr(prev?.characterName),
        raidKey: cleanStr(prev?.raidKey),
        raidLabel: '',
        reason: 'SUPERSEDED_IN_BATCH',
      });
    } else {
      order.push(dedupeKey);
    }
    deduped.set(dedupeKey, rawItem);
  }

  for (const dedupeKey of order) {
    const item = deduped.get(dedupeKey);
    const itemKey = cleanStr(item?.key || item?.clientKey);
    const outcome = applyAdminRaidSet(userDoc, {
      accountKey: item?.accountKey,
      accountName: item?.accountName,
      characterId: item?.characterId,
      characterName: item?.characterName,
      raidKey: item?.raidKey,
      modeKey: item?.modeKey,
      action: item?.action,
      gate: item?.gate,
      expectedResetKey,
      now: nowDate,
    });

    if (!outcome.ok) {
      failed.push({
        key: itemKey,
        discordId,
        characterName: cleanStr(item?.characterName),
        raidKey: cleanStr(item?.raidKey),
        reason: outcome.code || 'WRITE_ERROR',
        message: outcome.message || 'Không thể cập nhật raid này.',
      });
      continue;
    }

    if (outcome.changed) {
      applied.push({
        key: itemKey,
        discordId,
        ...outcome.actionResult,
      });
    } else {
      skipped.push({
        key: itemKey,
        discordId,
        characterName: outcome.actionResult?.characterName || cleanStr(item?.characterName),
        raidKey: outcome.actionResult?.raidKey || cleanStr(item?.raidKey),
        raidLabel: outcome.actionResult?.raidLabel || '',
        reason: 'ALREADY_IN_STATE',
      });
    }
  }

  return {
    ok: true,
    changed: applied.length > 0,
    applied,
    skipped,
    failed,
  };
}

/**
 * Pure mutation updating which characters in an account earn weekly gold (max 6).
 */
export function applyAdminGoldEarners(
  userDoc,
  { accountKey = '', accountName = '', characterIds = [] } = {},
) {
  if (!Array.isArray(characterIds)) {
    return fail('INVALID_INPUT', 400, 'Danh sách characterIds phải là mảng.');
  }

  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];
  const chars = Array.isArray(account?.characters) ? account.characters : [];
  const validIdSet = new Set(chars.map((c) => cleanStr(c?.id) || getCharacterName(c).toLowerCase()));
  const selectedIds = [...new Set(characterIds.map(cleanStr).filter(Boolean))];

  for (const id of selectedIds) {
    if (!validIdSet.has(id)) {
      return fail('CHARACTER_NOT_FOUND', 400, `Nhân vật "${id}" không thuộc roster ${account.accountName}.`);
    }
  }

  if (selectedIds.length > GOLD_EARNER_CAP_PER_ACCOUNT) {
    return fail(
      'GOLD_EARNER_CAP_EXCEEDED',
      400,
      `Mỗi roster chỉ chọn tối đa ${GOLD_EARNER_CAP_PER_ACCOUNT} nhân vật nhận gold.`,
    );
  }

  const selectedSet = new Set(selectedIds);
  let changed = false;

  for (const char of chars) {
    const charKey = cleanStr(char?.id) || getCharacterName(char).toLowerCase();
    const shouldEarn = selectedSet.has(charKey);
    const current = char?.isGoldEarner !== false;
    if (current !== shouldEarn) {
      char.isGoldEarner = shouldEarn;
      changed = true;
    }
  }

  return {
    ok: true,
    changed,
    actionResult: {
      accountName: account.accountName,
      goldEarnerCount: selectedIds.length,
    },
  };
}

/**
 * Pure mutation updating difficulty (immediate or deferred pendingModeKey),
 * goldOverride (include max 3 / exclude / auto), and hidden flag on one character raid.
 */
export function applyAdminCharacterRaidConfig(
  userDoc,
  {
    accountKey = '',
    accountName = '',
    characterId = '',
    characterName = '',
    raidKey = '',
    modeKey,
    cancelPendingMode = false,
    goldOverride,
    hidden,
  } = {},
) {
  const cleanRaidKey = cleanStr(raidKey);
  if (!VALID_RAID_KEYS.has(cleanRaidKey)) {
    return fail('INVALID_RAID', 400, 'Raid không hợp lệ.');
  }

  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];
  const charIndex = resolveCharacterIndex(account, { characterId, characterName });
  if (charIndex < 0) {
    return fail('CHARACTER_NOT_FOUND', 404, 'Không tìm thấy nhân vật trong roster.');
  }

  const character = account.characters[charIndex];
  if (!character.assignedRaids || typeof character.assignedRaids !== 'object') {
    character.assignedRaids = {};
  }

  const existingRaw = character.assignedRaids[cleanRaidKey] || {};
  let nextRaid = { ...existingRaw };
  let changed = false;
  let modeOutcome = null;

  // 1. Difficulty / pendingModeKey update
  if (cancelPendingMode === true) {
    if (nextRaid.pendingModeKey || nextRaid.pendingModeAuto !== undefined) {
      delete nextRaid.pendingModeKey;
      delete nextRaid.pendingModeAuto;
      changed = true;
      modeOutcome = 'cancelled';
    } else {
      modeOutcome = 'noop';
    }
  } else if (modeKey !== undefined && modeKey !== null && cleanStr(modeKey) !== '') {
    const requestedMode = normalizeModeKey(modeKey);
    if (!hasRaidMode(cleanRaidKey, requestedMode)) {
      return fail('INVALID_MODE', 400, 'Độ khó raid không hợp lệ.');
    }
    const modeDef = RAID_REQUIREMENTS[cleanRaidKey].modes[requestedMode];
    const itemLevel = Number(character?.itemLevel) || 0;
    if (itemLevel < (Number(modeDef.minItemLevel) || 0)) {
      return fail(
        'INELIGIBLE_ITEM_LEVEL',
        400,
        `${getCharacterName(character)} (${itemLevel.toFixed(0)}) chưa đủ iLvl ${modeDef.minItemLevel} cho ${getRaidLabel(cleanRaidKey)} ${modeDef.label}.`,
      );
    }

    const currentMode = resolveCurrentRaidModeKey(character, cleanRaidKey);
    const hasCompletedGates = getCompletedGateKeys(existingRaw).length > 0;

    if (!hasCompletedGates) {
      if (requestedMode === currentMode && !nextRaid.pendingModeKey && nextRaid.pendingModeAuto === undefined) {
        modeOutcome = 'noop';
      } else {
        nextRaid.modeKey = requestedMode;
        delete nextRaid.pendingModeKey;
        delete nextRaid.pendingModeAuto;
        const label = getRaidModeDisplayLabel(cleanRaidKey, requestedMode);
        for (const g of getGatesForRaid(cleanRaidKey)) {
          nextRaid[g] = { difficulty: label, completedDate: null };
        }
        changed = true;
        modeOutcome = 'immediate';
      }
    } else if (requestedMode === currentMode) {
      if (nextRaid.pendingModeKey || nextRaid.pendingModeAuto !== undefined) {
        delete nextRaid.pendingModeKey;
        delete nextRaid.pendingModeAuto;
        changed = true;
        modeOutcome = 'cancelled';
      } else {
        modeOutcome = 'noop';
      }
    } else if (normalizeModeKey(nextRaid.pendingModeKey) === requestedMode) {
      if (nextRaid.pendingModeAuto === true) {
        delete nextRaid.pendingModeAuto;
        changed = true;
        modeOutcome = 'deferred';
      } else {
        modeOutcome = 'noop';
      }
    } else {
      nextRaid.pendingModeKey = requestedMode;
      delete nextRaid.pendingModeAuto;
      changed = true;
      modeOutcome = 'deferred';
    }
  }

  // 2. Gold override update
  if (goldOverride !== undefined) {
    const cleanOverride = goldOverride === null ? 'auto' : cleanStr(goldOverride).toLowerCase();
    if (!['auto', 'include', 'exclude'].includes(cleanOverride)) {
      return fail('INVALID_GOLD_OVERRIDE', 400, 'Trạng thái ghim gold không hợp lệ.');
    }

    const prevOverride = getGoldOverride(nextRaid);
    if (cleanOverride === 'include' && prevOverride !== 'include') {
      let pinnedCount = 0;
      for (const otherKey of RAID_ORDER) {
        if (otherKey === cleanRaidKey) continue;
        if (getGoldOverride(character.assignedRaids[otherKey]) === 'include') {
          pinnedCount += 1;
        }
      }
      if (pinnedCount >= GOLD_RAID_CAP_PER_CHARACTER) {
        return fail(
          'GOLD_PIN_CAP_EXCEEDED',
          400,
          `Mỗi nhân vật chỉ ghim tối đa ${GOLD_RAID_CAP_PER_CHARACTER} raid nhận gold.`,
        );
      }
    }

    const nextVal = cleanOverride === 'auto' ? null : cleanOverride;
    if (prevOverride !== nextVal || nextRaid.goldDisabled !== undefined || nextRaid.goldForced !== undefined) {
      delete nextRaid.goldDisabled;
      delete nextRaid.goldForced;
      if (nextVal) nextRaid.goldOverride = nextVal;
      else delete nextRaid.goldOverride;
      changed = true;
    }
  }

  // 3. Hidden flag update
  if (typeof hidden === 'boolean') {
    const prevHidden = nextRaid.hidden === true;
    if (prevHidden !== hidden) {
      if (hidden) nextRaid.hidden = true;
      else delete nextRaid.hidden;
      changed = true;
    }
  }

  if (changed) {
    character.assignedRaids[cleanRaidKey] = nextRaid;
  }

  return {
    ok: true,
    changed,
    actionResult: {
      raidKey: cleanRaidKey,
      characterName: getCharacterName(character),
      modeOutcome,
    },
  };
}

/**
 * Pure mutation removing one character from a roster, re-seeding accountName
 * if the seed character was removed.
 */
export function applyAdminRemoveCharacter(
  userDoc,
  { accountKey = '', accountName = '', characterId = '', characterName = '' } = {},
) {
  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];
  const charIndex = resolveCharacterIndex(account, { characterId, characterName });
  if (charIndex < 0) {
    return fail('CHARACTER_NOT_FOUND', 404, 'Không tìm thấy nhân vật trong roster.');
  }

  const removed = account.characters[charIndex];
  const removedName = getCharacterName(removed);
  const wasSeed = normalizeName(account.accountName) === normalizeName(removedName);

  account.characters.splice(charIndex, 1);

  const reseededTo =
    wasSeed && account.characters.length > 0 ? reseedAccountName(userDoc, account) : null;

  return {
    ok: true,
    changed: true,
    actionResult: {
      removedName,
      reseededTo,
      remainingCharacters: account.characters.length,
      accountName: account.accountName,
    },
  };
}

/**
 * Pure mutation removing an entire roster account from a user document.
 */
export function applyAdminRemoveAccount(
  userDoc,
  { accountKey = '', accountName = '' } = {},
) {
  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];
  const removedAccountName = cleanStr(account?.accountName) || 'Main Roster';
  const removedCharacterCount = Array.isArray(account?.characters) ? account.characters.length : 0;

  userDoc.accounts.splice(accountIndex, 1);

  return {
    ok: true,
    changed: true,
    actionResult: {
      removedAccountName,
      removedCharacterCount,
      remainingAccounts: userDoc.accounts.length,
    },
  };
}

function generateCharacterId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `char_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Compare fetched lostark.bible characters against an existing saved account
 * (when editing) and tag each entry with status + default selection.
 */
export function buildBibleRosterPreview({
  bibleCharacters = [],
  existingAccount = null,
  mode = 'add',
} = {}) {
  const existingChars = Array.isArray(existingAccount?.characters) ? existingAccount.characters : [];
  const byCid = new Map();
  const byName = new Map();

  for (const ch of existingChars) {
    const nameKey = normalizeName(getCharacterName(ch));
    if (nameKey) byName.set(nameKey, ch);
    const cid = Number(ch?.bibleCid);
    if (Number.isFinite(cid) && cid > 0) byCid.set(cid, ch);
  }

  const matchedExisting = new Set();
  const preview = [];

  for (const bc of Array.isArray(bibleCharacters) ? bibleCharacters : []) {
    const charName = cleanStr(bc?.charName || bc?.name);
    const itemLevel = Number(bc?.itemLevel) || 0;
    if (!charName || !(itemLevel > 0)) continue;

    const cid = Number(bc?.cid);
    const hasCid = Number.isFinite(cid) && cid > 0;
    const classInfo = resolveClassInfo(bc?.className || bc?.class || bc?.classId);

    const existingByCid = hasCid ? byCid.get(cid) : null;
    const existingByName = byName.get(normalizeName(charName));
    const existing = existingByCid || existingByName || null;

    let status = 'new';
    let savedId = null;
    let savedName = null;
    let defaultSelected = mode === 'add' ? itemLevel >= RAID_CHECK_MIN_ITEM_LEVEL : false;

    if (existing) {
      matchedExisting.add(existing);
      savedId = cleanStr(existing?.id) || null;
      savedName = getCharacterName(existing) || null;
      const renamed = normalizeName(savedName) !== normalizeName(charName);
      status = renamed ? 'renamed' : 'existing';
      defaultSelected = true;
    }

    preview.push({
      key: hasCid ? `cid:${cid}` : `name:${normalizeName(charName)}`,
      charName,
      classId: classInfo.classId,
      className: classInfo.className,
      role: classInfo.role,
      itemLevel,
      combatScore: cleanStr(bc?.combatScore) || '?',
      cid: hasCid ? cid : null,
      status,
      savedId,
      savedName,
      defaultSelected,
    });
  }

  // Fallback for add mode: if no char is >= 1720, pre-select top 6 by CP (itemLevel tiebreak)
  if (mode === 'add' && preview.length > 0 && !preview.some((p) => p.defaultSelected)) {
    const sortedTop = [...preview]
      .sort((a, b) => {
        const cpDiff = parseCombatScore(b.combatScore) - parseCombatScore(a.combatScore);
        if (cpDiff !== 0) return cpDiff;
        return b.itemLevel - a.itemLevel;
      })
      .slice(0, Math.min(6, MAX_CHARACTERS_PER_ACCOUNT));
    const topKeys = new Set(sortedTop.map((p) => p.key));
    for (const item of preview) {
      item.defaultSelected = topKeys.has(item.key);
    }
  }

  // Append saved characters missing from Bible so admins don't accidentally drop them
  if (mode === 'edit') {
    for (const ch of existingChars) {
      if (matchedExisting.has(ch)) continue;
      const savedName = getCharacterName(ch);
      if (!savedName) continue;
      const classInfo = resolveClassInfo(ch?.class || ch?.className);
      const cid = Number(ch?.bibleCid);
      const hasCid = Number.isFinite(cid) && cid > 0;
      preview.push({
        key: cleanStr(ch?.id) ? `saved:${cleanStr(ch.id)}` : `saved:${normalizeName(savedName)}`,
        charName: savedName,
        classId: classInfo.classId,
        className: classInfo.className,
        role: classInfo.role,
        itemLevel: Number(ch?.itemLevel) || 0,
        combatScore: cleanStr(ch?.combatScore) || '?',
        cid: hasCid ? cid : null,
        status: 'missing',
        savedId: cleanStr(ch?.id) || null,
        savedName,
        defaultSelected: true,
      });
    }
  }

  return preview;
}

const PRESERVED_ROSTER_CHAR_FIELDS = [
  'bibleSerial',
  'bibleCid',
  'bibleRid',
  'publicLogDisabled',
  'publicLogDisabledAt',
  'renamedFrom',
  'renamedAt',
];

function buildSavedCharacterRecord(picked, existing, nowMs) {
  const { className } = resolveClassInfo(picked?.className || picked?.class || picked?.classId);
  const existingName = existing ? getCharacterName(existing) : '';
  const pickedName = cleanStr(picked?.charName || picked?.name);
  const renamed = Boolean(existing && existingName && normalizeName(existingName) !== normalizeName(pickedName));

  const record = {
    id: cleanStr(existing?.id) || generateCharacterId(),
    name: pickedName,
    class: className || cleanStr(picked?.className || existing?.class),
    itemLevel: Number(picked?.itemLevel) || Number(existing?.itemLevel) || 0,
    isGoldEarner: existing ? existing.isGoldEarner !== false : true,
    combatScore: cleanStr(picked?.combatScore || existing?.combatScore),
    assignedRaids: ensureAssignedRaids(
      existing
        ? {
            ...existing,
            itemLevel: Number(picked?.itemLevel) || Number(existing?.itemLevel) || 0,
          }
        : {
            itemLevel: Number(picked?.itemLevel) || 0,
            assignedRaids: {},
          },
    ),
    tasks: Array.isArray(existing?.tasks) ? existing.tasks : [],
    sideTasks: Array.isArray(existing?.sideTasks) ? existing.sideTasks : [],
  };

  if (existing) {
    for (const field of PRESERVED_ROSTER_CHAR_FIELDS) {
      if (Object.hasOwn(existing, field) && existing[field] !== undefined) {
        record[field] = existing[field];
      }
    }
  }

  const cid = Number(picked?.cid);
  if (Number.isFinite(cid) && cid > 0) {
    record.bibleCid = cid;
  }

  if (renamed) {
    record.renamedFrom = existingName;
    record.renamedAt = nowMs;
  }

  return record;
}

/**
 * Pure mutation adding a new roster or editing an existing roster using
 * characters selected from a `lostark.bible` preview.
 * Preserves existing raid progress, sideTasks, tasks, gold earner flag, and
 * Public Log state for kept/renamed characters.
 */
export function applyAdminAddOrEditRoster(
  userDoc,
  {
    mode = 'add',
    accountKey = '',
    accountName = '',
    seedCharacterName = '',
    selectedCharacters = [],
    fetchedCids = [],
    managerDiscordId = null,
    now = new Date(),
  } = {},
) {
  const cleanMode = cleanStr(mode).toLowerCase();
  if (cleanMode !== 'add' && cleanMode !== 'edit') {
    return fail('INVALID_MODE', 400, 'Chế độ không hợp lệ (add hoặc edit).');
  }

  if (!Array.isArray(selectedCharacters) || selectedCharacters.length === 0) {
    return fail('INVALID_INPUT', 400, 'Vui lòng chọn ít nhất 1 nhân vật.');
  }

  if (selectedCharacters.length > MAX_CHARACTERS_PER_ACCOUNT) {
    return fail(
      'ROSTER_CHAR_CAP_EXCEEDED',
      400,
      `Mỗi roster chỉ lưu tối đa ${MAX_CHARACTERS_PER_ACCOUNT} nhân vật.`,
    );
  }

  // Validate & deduplicate selected entries
  const normalizedSelected = [];
  const seenPickedNames = new Set();
  for (const item of selectedCharacters) {
    const charName = cleanStr(item?.charName || item?.name);
    if (!charName) continue;
    const key = normalizeName(charName);
    if (seenPickedNames.has(key)) continue;
    seenPickedNames.add(key);
    normalizedSelected.push({
      charName,
      className: cleanStr(item?.className || item?.class),
      classId: cleanStr(item?.classId),
      itemLevel: Number(item?.itemLevel) || 0,
      combatScore: cleanStr(item?.combatScore) || '?',
      cid: Number.isFinite(Number(item?.cid)) && Number(item?.cid) > 0 ? Number(item.cid) : null,
      savedId: cleanStr(item?.savedId) || null,
    });
  }

  if (normalizedSelected.length === 0) {
    return fail('INVALID_INPUT', 400, 'Danh sách nhân vật không hợp lệ.');
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  if (!Array.isArray(userDoc.accounts)) userDoc.accounts = [];

  const cleanKnownCids = [
    ...new Set(
      (Array.isArray(fetchedCids) ? fetchedCids : [])
        .map((c) => Number(c))
        .filter((c) => Number.isFinite(c) && c > 0),
    ),
  ];

  if (cleanMode === 'add') {
    const desiredName =
      cleanStr(accountName) || cleanStr(seedCharacterName) || normalizedSelected[0].charName;
    const desiredNameKey = normalizeName(desiredName);

    const colliding = userDoc.accounts.find((acc) => {
      if (normalizeName(acc?.accountName) === desiredNameKey) return true;
      return (acc?.characters || []).some((ch) => {
        const chKey = normalizeName(getCharacterName(ch));
        return chKey && seenPickedNames.has(chKey);
      });
    });

    if (colliding) {
      return fail(
        'DUPLICATE_ROSTER',
        409,
        `Roster này trùng tên hoặc nhân vật với roster "${colliding.accountName}" đã tồn tại.`,
      );
    }

    const characters = normalizedSelected.map((picked) =>
      buildSavedCharacterRecord(picked, null, nowMs),
    );
    const mergedCids = [
      ...new Set([
        ...cleanKnownCids,
        ...characters.map((c) => Number(c.bibleCid)).filter((c) => Number.isFinite(c) && c > 0),
      ]),
    ];

    const newAccount = {
      accountName: desiredName,
      characters,
      lastRefreshedAt: nowMs,
      knownBibleCids: mergedCids,
      newRosterChars: [],
      sharedTasks: [],
    };
    if (managerDiscordId && cleanStr(managerDiscordId) !== cleanStr(userDoc.discordId)) {
      newAccount.registeredBy = cleanStr(managerDiscordId);
    }

    userDoc.accounts.push(newAccount);

    return {
      ok: true,
      changed: true,
      actionResult: {
        mode: 'add',
        accountName: desiredName,
        addedCount: characters.length,
        keptCount: 0,
        removedCount: 0,
        renamedCount: 0,
        totalCharacters: characters.length,
      },
    };
  }

  // Edit mode
  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const account = userDoc.accounts[accountIndex];

  // Prevent duplicating a character that already belongs to another roster of this user
  const collidingSibling = userDoc.accounts.find((acc, idx) => {
    if (idx === accountIndex) return false;
    return (acc?.characters || []).some((ch) => {
      const chKey = normalizeName(getCharacterName(ch));
      return chKey && seenPickedNames.has(chKey);
    });
  });
  if (collidingSibling) {
    return fail(
      'DUPLICATE_CHARACTER',
      409,
      `Nhân vật trùng với roster "${collidingSibling.accountName}" của member này.`,
    );
  }

  const existingChars = Array.isArray(account?.characters) ? account.characters : [];
  const prevAccountNameKey = normalizeName(account?.accountName);
  const hadSeedChar = existingChars.some(
    (ch) => normalizeName(getCharacterName(ch)) === prevAccountNameKey,
  );
  const byId = new Map();
  const byCid = new Map();
  const byName = new Map();

  for (const ch of existingChars) {
    const id = cleanStr(ch?.id);
    if (id) byId.set(id, ch);
    const cid = Number(ch?.bibleCid);
    if (Number.isFinite(cid) && cid > 0) byCid.set(cid, ch);
    const nameKey = normalizeName(getCharacterName(ch));
    if (nameKey) byName.set(nameKey, ch);
  }

  const matchedOld = new Set();
  let addedCount = 0;
  let keptCount = 0;
  let renamedCount = 0;

  const updatedChars = normalizedSelected.map((picked) => {
    const existing =
      (picked.savedId && byId.get(picked.savedId)) ||
      (picked.cid && byCid.get(picked.cid)) ||
      byName.get(normalizeName(picked.charName)) ||
      null;

    if (existing) {
      matchedOld.add(existing);
      keptCount += 1;
      if (normalizeName(getCharacterName(existing)) !== normalizeName(picked.charName)) {
        renamedCount += 1;
      }
    } else {
      addedCount += 1;
    }

    return buildSavedCharacterRecord(picked, existing, nowMs);
  });

  const removedCount = existingChars.filter((ch) => !matchedOld.has(ch)).length;
  const prevKnownCids = Array.isArray(account.knownBibleCids) ? account.knownBibleCids : [];
  account.characters = updatedChars;
  account.lastRefreshedAt = nowMs;
  account.knownBibleCids = [
    ...new Set([
      ...prevKnownCids,
      ...cleanKnownCids,
      ...updatedChars.map((c) => Number(c.bibleCid)).filter((c) => Number.isFinite(c) && c > 0),
    ]),
  ];

  // Re-seed accountName if the seed character was removed/renamed out during Bible sync
  const stillHasAccountNameChar = updatedChars.some(
    (c) => normalizeName(getCharacterName(c)) === prevAccountNameKey,
  );
  const reseededTo =
    hadSeedChar && !stillHasAccountNameChar && updatedChars.length > 0
      ? reseedAccountName(userDoc, account)
      : null;

  // Clear resolved entries from newRosterChars
  if (Array.isArray(account.newRosterChars) && account.newRosterChars.length > 0) {
    const savedNames = new Set(updatedChars.map((c) => normalizeName(c.name)));
    account.newRosterChars = account.newRosterChars.filter(
      (entry) => !savedNames.has(normalizeName(entry?.name)),
    );
  }

  return {
    ok: true,
    changed: true,
    actionResult: {
      mode: 'edit',
      accountName: account.accountName,
      reseededTo,
      addedCount,
      keptCount,
      removedCount,
      renamedCount,
      totalCharacters: updatedChars.length,
    },
  };
}

/**
 * Update an existing user with optimistic lock, or create a brand-new user doc
 * matching bot onboarding defaults when `discordId` is not yet in `manage.users`.
 */
export async function upsertUserAndSaveRoster({
  collection,
  discordId,
  guildMember = null,
  mutateFn,
  now = new Date(),
  maxAttempts = 5,
}) {
  const cleanDiscordId = cleanStr(discordId);
  if (!cleanDiscordId) {
    return fail('INVALID_INPUT', 400, 'Thiếu discordId hợp lệ.');
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();

  const existingOutcome = await mutateUserWithOptimisticLock({
    collection,
    discordId: cleanDiscordId,
    mutateFn,
    now: nowDate,
    maxAttempts,
  });

  if (existingOutcome.code !== 'NOT_FOUND') {
    return existingOutcome;
  }

  const newDoc = {
    discordId: cleanDiscordId,
    discordUsername: cleanStr(guildMember?.username),
    discordGlobalName: cleanStr(guildMember?.globalName || guildMember?.displayName),
    discordDisplayName: cleanStr(guildMember?.displayName),
    weeklyResetKey: getTargetResetKey(nowDate),
    accounts: [],
    autoManageEnabled: false,
    localSyncEnabled: true,
    language: 'vi',
    __v: 0,
    createdAt: new Date(nowMs),
    updatedAt: new Date(nowMs),
  };

  const outcome = await mutateFn(newDoc, { nowDate, nowMs, didRollWeek: false });
  if (!outcome?.ok) return outcome;

  try {
    await collection.insertOne(newDoc);
    return {
      ...outcome,
      saved: true,
      createdUser: true,
      userDoc: newDoc,
    };
  } catch (err) {
    // Handle concurrent first-time insert race (E11000)
    if (err?.code === 11000) {
      return mutateUserWithOptimisticLock({
        collection,
        discordId: cleanDiscordId,
        mutateFn,
        now: nowDate,
        maxAttempts,
      });
    }
    throw err;
  }
}

export function foldCharacterName(value) {
  return String(value || '')
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function buildFetchedRosterIndexes(fetchedChars) {
  const byExact = new Map();
  const byFolded = new Map();
  const byCid = new Map();

  for (const item of Array.isArray(fetchedChars) ? fetchedChars : []) {
    const name = cleanStr(item?.charName || item?.name);
    if (!name) continue;
    const exact = name.toLowerCase();
    const folded = foldCharacterName(name);
    const cid = Number(item?.cid);
    if (!byExact.has(exact)) byExact.set(exact, item);
    if (folded && !byFolded.has(folded)) byFolded.set(folded, item);
    if (Number.isInteger(cid) && cid > 0 && !byCid.has(cid)) byCid.set(cid, item);
  }

  return { byExact, byFolded, byCid };
}

function findFetchedMatchForCharacter(character, indexes) {
  const name = getCharacterName(character);
  const exact = normalizeName(name);
  if (exact && indexes.byExact.has(exact)) {
    return { match: indexes.byExact.get(exact), matchType: 'exact' };
  }
  const folded = foldCharacterName(name);
  if (folded && indexes.byFolded.has(folded)) {
    return { match: indexes.byFolded.get(folded), matchType: 'folded' };
  }
  return null;
}

function applyFetchedDisplayFields(character, match) {
  const nextIlvl = Number(match?.itemLevel);
  if (Number.isFinite(nextIlvl) && nextIlvl > 0) {
    character.itemLevel = nextIlvl;
  }
  const nextCombatScore = cleanStr(match?.combatScore);
  if (nextCombatScore) {
    const nextCp = parseCombatScore(nextCombatScore);
    const prevCp = parseCombatScore(character?.combatScore);
    // Never overwrite a valid stored CP with "?" or missing estimate from Bible
    if (nextCp > 0 || prevCp === 0) {
      character.combatScore = nextCombatScore;
    }
  }
  const nextClassName = cleanStr(match?.className);
  if (nextClassName) {
    character.class = nextClassName;
  }
}

/**
 * Pure quick roster refresh mutation matching `lostark-manage-raid-bot/bot/services/roster/refresh.js`.
 * Updates iLvl, combatScore, class, tracks in-game renames by bibleCid, tracks newly discovered
 * roster characters, and adopts resolvedSeed when it does not collide with sibling accounts.
 */
export function applyAdminQuickRosterRefresh(
  userDoc,
  {
    accountKey = '',
    accountName = '',
    fetchedChars = null,
    resolvedSeed = null,
    attempted = false,
    now = new Date(),
  } = {},
) {
  const accountIndex = resolveAccountIndex(userDoc, { accountKey, accountName });
  if (accountIndex < 0) {
    return fail('ACCOUNT_NOT_FOUND', 404, 'Không tìm thấy roster tương ứng.');
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const account = userDoc.accounts[accountIndex];

  if (attempted) {
    account.lastRefreshAttemptAt = nowMs;
  }

  if (!Array.isArray(fetchedChars) || fetchedChars.length === 0) {
    return {
      ok: true,
      changed: Boolean(attempted),
      refreshed: false,
      reason: 'EMPTY_FETCH',
      summary: {
        updatedCount: 0,
        renamedChars: [],
        newChars: [],
        resolvedSeed: null,
        lastRefreshedAt: Number(account.lastRefreshedAt) || null,
      },
    };
  }

  const indexes = buildFetchedRosterIndexes(fetchedChars);
  const claimed = new Set();
  const unmatched = [];
  const renamedChars = [];

  // Pass 1: exact name, then accent-folded name (disproved if known bibleCids contradict)
  for (const character of Array.isArray(account.characters) ? account.characters : []) {
    const matchInfo = findFetchedMatchForCharacter(character, indexes);
    const savedCid = Number(character?.bibleCid);
    const fetchedCid = Number(matchInfo?.match?.cid);
    const foldedContradictsCid =
      matchInfo?.matchType === 'folded' &&
      Number.isInteger(savedCid) &&
      savedCid > 0 &&
      Number.isInteger(fetchedCid) &&
      fetchedCid > 0 &&
      savedCid !== fetchedCid;

    if (!matchInfo || foldedContradictsCid) {
      unmatched.push(character);
      continue;
    }

    const match = matchInfo.match;
    claimed.add(match);
    const currentName = getCharacterName(character);
    const matchedName = cleanStr(match.charName || match.name);
    if (matchedName && currentName !== matchedName) {
      character.name = matchedName;
      character.bibleSerial = null;
      character.bibleCid = null;
      character.bibleRid = null;
    }
    if (Number.isInteger(fetchedCid) && fetchedCid > 0 && !character.bibleCid) {
      character.bibleCid = fetchedCid;
    }
    applyFetchedDisplayFields(character, match);
  }

  // Pass 2: follow in-game renames by bibleCid
  for (const character of unmatched) {
    const savedCid = Number(character?.bibleCid);
    if (!Number.isInteger(savedCid) || savedCid <= 0) continue;
    const match = indexes.byCid.get(savedCid);
    if (!match || claimed.has(match)) continue;
    claimed.add(match);
    const oldName = getCharacterName(character);
    const newName = cleanStr(match.charName || match.name);
    if (newName && oldName !== newName) {
      character.renamedFrom = oldName;
      character.renamedAt = nowMs;
      character.name = newName;
      renamedChars.push({ from: oldName, to: newName });
    }
    applyFetchedDisplayFields(character, match);
  }

  if (claimed.size === 0) {
    return {
      ok: true,
      changed: Boolean(attempted),
      refreshed: false,
      reason: 'ZERO_OVERLAP',
      summary: {
        updatedCount: 0,
        renamedChars: [],
        newChars: [],
        resolvedSeed: null,
        lastRefreshedAt: Number(account.lastRefreshedAt) || null,
      },
    };
  }

  // Track newly discovered Bible characters (matches bot's 7-day window)
  const newChars = [];
  const fetchedWithIds = fetchedChars.filter(
    (c) => Number.isInteger(Number(c?.cid)) && Number(c.cid) > 0,
  );
  if (fetchedWithIds.length > 0) {
    const known = new Set(
      (Array.isArray(account.knownBibleCids) ? account.knownBibleCids : [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    );
    const isFirstRead = known.size === 0;
    const notes = (Array.isArray(account.newRosterChars) ? account.newRosterChars : [])
      .filter((note) => nowMs - Number(note?.seenAt) < ROSTER_NOTE_WINDOW_MS)
      .map((note) => ({ name: note.name, seenAt: Number(note.seenAt) }));

    for (const c of fetchedWithIds) {
      const cid = Number(c.cid);
      const name = cleanStr(c.charName || c.name);
      if (!isFirstRead && !known.has(cid) && !claimed.has(c) && name) {
        notes.push({ name, seenAt: nowMs });
        newChars.push(name);
      }
      known.add(cid);
    }
    account.knownBibleCids = [...known];
    account.newRosterChars = notes;
  }

  // Adopt resolved seed name if it differs and doesn't collide with sibling accounts
  let adoptedSeed = null;
  const cleanSeed = cleanStr(resolvedSeed);
  if (cleanSeed && account.accountName !== cleanSeed) {
    const seedNorm = normalizeName(cleanSeed);
    const collides = (userDoc.accounts || []).some(
      (other, idx) => idx !== accountIndex && normalizeName(other?.accountName) === seedNorm,
    );
    if (!collides) {
      account.accountName = cleanSeed;
      adoptedSeed = cleanSeed;
    }
  }

  account.lastRefreshedAt = nowMs;

  return {
    ok: true,
    changed: true,
    refreshed: true,
    reason: null,
    summary: {
      updatedCount: claimed.size,
      renamedChars,
      newChars,
      resolvedSeed: adoptedSeed,
      lastRefreshedAt: nowMs,
    },
  };
}

export const VALID_ADMIN_SYNC_MODES = Object.freeze(['local', 'auto', 'off']);
const VALID_ADMIN_SYNC_MODE_SET = new Set(VALID_ADMIN_SYNC_MODES);

export function normalizeAdminSyncMode(value) {
  const clean = cleanStr(value).toLowerCase();
  if (clean === 'bible' || clean === 'public' || clean === 'auto') return 'auto';
  if (clean === 'local') return 'local';
  if (clean === 'manual' || clean === 'off') return 'off';
  return '';
}

export function resolveUserSyncMode(userDoc) {
  if (userDoc?.localSyncEnabled) return 'local';
  if (userDoc?.autoManageEnabled) return 'auto';
  return 'off';
}

/**
 * Compute the atomic Mongo `$set` fields for switching a member's sync mode,
 * matching `lostarkbotmanageraid/bot/services/local-sync/core/state.js` mutex
 * semantics (revokes shared companion token, clears conflicting flags, and
 * clears today's daily settlement gate on Bible Auto enable so the bot's
 * 5-minute scheduler picks the member up automatically without falsely marking
 * an unattempted switch as a failed sync).
 */
export function buildAdminSyncModeUpdate(userDoc, targetMode, now = new Date()) {
  const normalizedTarget = normalizeAdminSyncMode(targetMode);
  if (!VALID_ADMIN_SYNC_MODE_SET.has(normalizedTarget)) {
    return fail(
      'INVALID_SYNC_MODE',
      400,
      'Chế độ đồng bộ không hợp lệ (chỉ chấp nhận: local, auto, off).',
    );
  }

  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const isLocal = userDoc?.localSyncEnabled === true;
  const isAuto = userDoc?.autoManageEnabled === true;
  const previousMode = resolveUserSyncMode(userDoc);
  const hasDualConflict = isLocal && isAuto;

  const alreadyExact =
    !hasDualConflict &&
    ((normalizedTarget === 'local' && isLocal) ||
      (normalizedTarget === 'auto' && isAuto) ||
      (normalizedTarget === 'off' && !isLocal && !isAuto));

  if (alreadyExact) {
    return {
      ok: true,
      changed: false,
      previousMode,
      syncMode: normalizedTarget,
      setFields: null,
    };
  }

  const revokedTokenFields = {
    lastLocalSyncToken: null,
    lastLocalSyncTokenExpAt: null,
  };

  let setFields;
  if (normalizedTarget === 'local') {
    setFields = {
      localSyncEnabled: true,
      localSyncLinkedAt: nowMs,
      autoManageEnabled: false,
      ...revokedTokenFields,
      updatedAt: new Date(nowMs),
    };
  } else if (normalizedTarget === 'auto') {
    setFields = {
      autoManageEnabled: true,
      lastAutoManageAttemptAt: null,
      lastAutoManageDailyFinishedDayKey: null,
      autoManageDailyNextAttemptAt: null,
      lastAutoManageDailyOutcome: null,
      localSyncEnabled: false,
      localSyncLinkedAt: null,
      ...revokedTokenFields,
      updatedAt: new Date(nowMs),
    };
  } else {
    setFields = {
      localSyncEnabled: false,
      localSyncLinkedAt: null,
      autoManageEnabled: false,
      ...revokedTokenFields,
      updatedAt: new Date(nowMs),
    };
  }

  return {
    ok: true,
    changed: true,
    previousMode,
    syncMode: normalizedTarget,
    setFields,
  };
}

/**
 * Atomically update a member's sync mode in `manage.users` using optimistic
 * `__v` locking so in-flight bot commits observe the new mode cleanly.
 */
export async function updateAdminMemberSyncMode({
  collection,
  discordId,
  syncMode,
  now = new Date(),
  maxAttempts = 5,
}) {
  const cleanDiscordId = cleanStr(discordId);
  if (!cleanDiscordId) {
    return fail('INVALID_INPUT', 400, 'Thiếu discordId của member.');
  }

  const normalizedTarget = normalizeAdminSyncMode(syncMode);
  if (!VALID_ADMIN_SYNC_MODE_SET.has(normalizedTarget)) {
    return fail(
      'INVALID_SYNC_MODE',
      400,
      'Chế độ đồng bộ không hợp lệ (chỉ chấp nhận: local, auto, off).',
    );
  }

  const nowDate = now instanceof Date ? now : new Date(now);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const existingDoc = await collection.findOne(
      { discordId: cleanDiscordId },
      {
        projection: {
          _id: 1,
          discordId: 1,
          __v: 1,
          localSyncEnabled: 1,
          localSyncLinkedAt: 1,
          autoManageEnabled: 1,
          lastAutoManageAttemptAt: 1,
        },
      },
    );
    if (!existingDoc) {
      return fail('NOT_FOUND', 404, 'Không tìm thấy member trong cơ sở dữ liệu.');
    }

    const plan = buildAdminSyncModeUpdate(existingDoc, normalizedTarget, nowDate);
    if (!plan.ok) return plan;

    if (!plan.changed) {
      return {
        ok: true,
        changed: false,
        saved: false,
        discordId: cleanDiscordId,
        previousMode: plan.previousMode,
        syncMode: plan.syncMode,
        localSyncLinkedAt: Number(existingDoc.localSyncLinkedAt) || null,
        lastAutoManageAttemptAt: Number(existingDoc.lastAutoManageAttemptAt) || null,
      };
    }

    const hasNumericVersion = typeof existingDoc.__v === 'number';
    const filter = hasNumericVersion
      ? { _id: existingDoc._id, __v: existingDoc.__v }
      : { _id: existingDoc._id, __v: { $exists: false } };

    const update = hasNumericVersion
      ? { $set: plan.setFields, $inc: { __v: 1 } }
      : { $set: { ...plan.setFields, __v: 1 } };

    const result = await collection.updateOne(filter, update);
    if (result?.matchedCount === 1) {
      return {
        ok: true,
        changed: true,
        saved: true,
        discordId: cleanDiscordId,
        previousMode: plan.previousMode,
        syncMode: plan.syncMode,
        localSyncLinkedAt:
          plan.setFields.localSyncLinkedAt !== undefined
            ? plan.setFields.localSyncLinkedAt
            : Number(existingDoc.localSyncLinkedAt) || null,
        lastAutoManageAttemptAt:
          plan.setFields.lastAutoManageAttemptAt !== undefined
            ? plan.setFields.lastAutoManageAttemptAt
            : Number(existingDoc.lastAutoManageAttemptAt) || null,
      };
    }

    if (attempt < maxAttempts) {
      await sleep(40 * attempt);
    }
  }

  return fail(
    'VERSION_CONFLICT',
    409,
    'Dữ liệu vừa được cập nhật song song (bot hoặc phiên khác). Vui lòng thử lại.',
  );
}
