import {
  GOLD_RAID_CAP_PER_CHARACTER,
  RAID_CHECK_MIN_ITEM_LEVEL,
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
  normalizeModeKey,
} from './raidCatalog.js';
import { ensureFreshWeekInMemory, getTargetResetKey } from './weeklyReset.js';

export const GOLD_EARNER_CAP_PER_ACCOUNT = 6;
export const MAX_CHARACTERS_PER_ACCOUNT = 20;
const VALID_RAID_KEYS = new Set(RAID_ORDER);
const VALID_ACTIONS = new Set(['complete', 'process', 'reset']);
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

    const update = hasNumericVersion
      ? {
          $set: {
            accounts: workingDoc.accounts,
            weeklyResetKey: workingDoc.weeklyResetKey,
            updatedAt: new Date(nowMs),
          },
          $inc: { __v: 1 },
        }
      : {
          $set: {
            accounts: workingDoc.accounts,
            weeklyResetKey: workingDoc.weeklyResetKey,
            updatedAt: new Date(nowMs),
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
    character.assignedRaids[cleanRaidKey] = nextRaid;
    return {
      ok: true,
      changed,
      actionResult: {
        action: cleanAction,
        raidKey: cleanRaidKey,
        modeKey: currentModeKey,
        raidLabel: getRaidLabel(cleanRaidKey),
        modeLabel: keepLabel,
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
    delete nextRaid.pendingModeKey;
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
    if (nextRaid.pendingModeKey) {
      delete nextRaid.pendingModeKey;
      changed = true;
      modeOutcome = 'cancelled';
    } else {
      modeOutcome = 'noop';
    }
  } else if (modeKey !== undefined && modeKey !== null && cleanStr(modeKey) !== '') {
    const requestedMode = normalizeModeKey(modeKey);
    const modeDef = RAID_REQUIREMENTS[cleanRaidKey]?.modes?.[requestedMode];
    if (!modeDef) {
      return fail('INVALID_MODE', 400, 'Độ khó raid không hợp lệ.');
    }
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
      if (requestedMode === currentMode && !nextRaid.pendingModeKey) {
        modeOutcome = 'noop';
      } else {
        nextRaid.modeKey = requestedMode;
        delete nextRaid.pendingModeKey;
        const label = getRaidModeDisplayLabel(cleanRaidKey, requestedMode);
        for (const g of getGatesForRaid(cleanRaidKey)) {
          nextRaid[g] = { difficulty: label, completedDate: null };
        }
        changed = true;
        modeOutcome = 'immediate';
      }
    } else if (requestedMode === currentMode) {
      if (nextRaid.pendingModeKey) {
        delete nextRaid.pendingModeKey;
        changed = true;
        modeOutcome = 'cancelled';
      } else {
        modeOutcome = 'noop';
      }
    } else if (nextRaid.pendingModeKey === requestedMode) {
      modeOutcome = 'noop';
    } else {
      nextRaid.pendingModeKey = requestedMode;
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
