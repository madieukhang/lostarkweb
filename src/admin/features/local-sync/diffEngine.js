// Pure diff & grouping engine for Admin Local Log Sync.
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

const MAX_ENCOUNTER_PARTICIPANTS = 16;

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value) {
  return cleanStr(value).toLowerCase();
}

export function computeWeeklyResetStartMs(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const cursor = new Date(date.getTime());
  for (let i = 0; i < 8; i += 1) {
    const day = cursor.getUTCDay();
    if (day === 3 && cursor.getUTCHours() >= 10) {
      return Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        10,
        0,
        0,
        0,
      );
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    cursor.setUTCHours(23, 59, 59, 999);
  }
  return date.getTime() - 7 * 24 * 60 * 60 * 1000;
}

export function buildCatalogIndexes(catalog = {}) {
  const bossMap = new Map(
    (Array.isArray(catalog?.bossToRaidGate) ? catalog.bossToRaidGate : []).map(([boss, target]) => [
      cleanStr(boss),
      { raidKey: target?.raidKey, gate: target?.gate },
    ]),
  );
  const difficultyMap = catalog?.difficultyToModeKey || {};
  const raids = catalog?.raids || {};
  const classesById = catalog?.classesById || {};
  return { bossMap, difficultyMap, raids, classesById };
}

export function normalizeDifficulty(raw, catalogOrIndexes) {
  const diffMap = catalogOrIndexes?.difficultyMap || catalogOrIndexes?.difficultyToModeKey || {};
  const key = cleanStr(raw).toLowerCase();
  return Object.hasOwn(diffMap, key) ? diffMap[key] : null;
}

export function getRaidGateForBoss(boss, catalogOrIndexes) {
  const bossMap = catalogOrIndexes?.bossMap;
  const key = cleanStr(boss);
  if (bossMap instanceof Map) {
    return bossMap.get(key) || null;
  }
  const pairs = Array.isArray(catalogOrIndexes?.bossToRaidGate)
    ? catalogOrIndexes.bossToRaidGate
    : [];
  const found = pairs.find(([b]) => cleanStr(b) === key);
  return found ? found[1] : null;
}

/**
 * Parse LOA Logs `players` column (`classId:CharName,classId:CharName,...`)
 * preserving the local player even when `playersRaw` is empty.
 */
export function parseEncounterParticipants(playersRaw, localCharName = '', classesById = {}) {
  const byName = new Map();
  const localNorm = normalizeName(localCharName);

  const upsert = (rawName, rawClassId = '') => {
    const charName = cleanStr(rawName).slice(0, 128);
    const key = normalizeName(charName);
    if (!key) return;
    const classIdStr = cleanStr(String(rawClassId || ''));
    const classMeta = classIdStr && Object.hasOwn(classesById, classIdStr)
      ? classesById[classIdStr]
      : null;

    const existing = byName.get(key);
    if (existing) {
      if (!existing.className && classMeta) {
        existing.classId = classMeta.bibleId || '';
        existing.className = classMeta.className || '';
        existing.iconUrl = classMeta.iconUrl || null;
      }
      return;
    }
    if (byName.size >= MAX_ENCOUNTER_PARTICIPANTS) return;
    byName.set(key, {
      charName,
      normalizedName: key,
      classId: classMeta?.bibleId || '',
      className: classMeta?.className || '',
      iconUrl: classMeta?.iconUrl || null,
      isLocalPlayer: Boolean(localNorm && key === localNorm),
    });
  };

  for (const item of String(playersRaw || '').split(',')) {
    const match = /^(\d+):(.*)$/.exec(item.trim());
    if (!match) continue;
    upsert(match[2], match[1]);
  }
  // Ensure local player is always included even if missing from `players`
  if (localCharName) {
    upsert(localCharName, '');
  }

  return [...byName.values()];
}

function indexRegisteredCharacters(members) {
  const index = new Map();
  for (const member of Array.isArray(members) ? members : []) {
    const accounts = Array.isArray(member?.accounts) ? member.accounts : [];
    const hasMultipleAccounts = accounts.length > 1;
    for (const account of accounts) {
      for (const character of Array.isArray(account?.characters) ? account.characters : []) {
        const key = normalizeName(character?.name);
        if (!key) continue;
        const list = index.get(key) || [];
        list.push({
          member,
          account,
          character,
          hasMultipleAccounts,
        });
        index.set(key, list);
      }
    }
  }
  return index;
}

export function buildClientKey({ discordId, accountKey, characterId, raidKey, modeKey }) {
  return `${discordId}::${accountKey}::${characterId}::${raidKey}::${modeKey}`;
}

function evaluateCharacterRaidState({
  character,
  raidKey,
  modeKey,
  targetGateIndex,
  raidMeta,
  indexes,
  weekStartMs,
}) {
  const gates = Array.isArray(raidMeta?.gates) && raidMeta.gates.length > 0
    ? raidMeta.gates
    : ['G1', 'G2'];
  const modeMeta = raidMeta?.modes?.[modeKey];
  const minItemLevel = Number(modeMeta?.minItemLevel) || 0;
  const itemLevel = Number(character?.itemLevel) || 0;
  const modeLabel = modeMeta?.label || modeKey;
  const assignedRaid = character?.assignedRaids?.[raidKey] || {};
  const gateMap = assignedRaid?.gates || {};

  const existingClearedGates = [];
  let existingClearedModeKey = null;
  for (const g of gates) {
    const entry = gateMap[g];
    const completedDate = Number(entry?.completedDate);
    if (Number.isFinite(completedDate) && completedDate >= weekStartMs) {
      existingClearedGates.push(g);
      if (!existingClearedModeKey) {
        existingClearedModeKey =
          normalizeDifficulty(entry?.difficulty, indexes) ||
          normalizeDifficulty(assignedRaid?.modeKey, indexes) ||
          assignedRaid?.modeKey ||
          null;
      }
    }
  }

  // Normalize existing cleared mode key cleanly against raidMeta labels
  if (existingClearedModeKey && !raidMeta?.modes?.[existingClearedModeKey]) {
    const matched = Object.entries(raidMeta?.modes || {}).find(
      ([k, m]) =>
        k === existingClearedModeKey ||
        cleanStr(m?.label).toLowerCase() === existingClearedModeKey,
    );
    existingClearedModeKey = matched ? matched[0] : existingClearedModeKey;
  }

  const storedModeKey = assignedRaid?.modeKey || null;
  const storedModeLabel = storedModeKey ? raidMeta?.modes?.[storedModeKey]?.label || storedModeKey : null;
  const storedMinIlvl = storedModeKey ? Number(raidMeta?.modes?.[storedModeKey]?.minItemLevel) || 0 : 0;
  const totalGates = gates.length;
  const isFullClear = targetGateIndex >= totalGates - 1;

  if (itemLevel < minItemLevel) {
    return {
      status: 'ineligible',
      defaultSelected: false,
      requiresOverwrite: false,
      isPartialUpgrade: false,
      isFullClear,
      totalGates,
      existingModeKey: existingClearedModeKey,
      existingModeLabel: existingClearedModeKey
        ? raidMeta?.modes?.[existingClearedModeKey]?.label || existingClearedModeKey
        : null,
      existingClearedGates,
      willPreserveBaselineMode: false,
      baselineModeLabel: null,
      minItemLevel,
      gates: gates.slice(0, targetGateIndex + 1),
      modeLabel,
    };
  }

  if (
    existingClearedGates.length > 0 &&
    existingClearedModeKey &&
    existingClearedModeKey !== modeKey
  ) {
    return {
      status: 'conflict',
      defaultSelected: false,
      requiresOverwrite: true,
      isPartialUpgrade: false,
      isFullClear,
      totalGates,
      existingModeKey: existingClearedModeKey,
      existingModeLabel: raidMeta?.modes?.[existingClearedModeKey]?.label || existingClearedModeKey,
      existingClearedGates,
      willPreserveBaselineMode: Boolean(
        !assignedRaid?.pendingModeKey && storedModeKey && itemLevel >= storedMinIlvl,
      ),
      baselineModeLabel: assignedRaid?.pendingModeKey
        ? raidMeta?.modes?.[assignedRaid.pendingModeKey]?.label || assignedRaid.pendingModeKey
        : storedModeLabel,
      minItemLevel,
      gates: gates.slice(0, targetGateIndex + 1),
      modeLabel,
    };
  }

  const requiredGates = gates.slice(0, targetGateIndex + 1);
  const allRequiredCleared =
    existingClearedGates.length > 0 &&
    requiredGates.every((g) => existingClearedGates.includes(g));

  if (allRequiredCleared) {
    return {
      status: 'synced',
      defaultSelected: false,
      requiresOverwrite: false,
      isPartialUpgrade: false,
      isFullClear,
      totalGates,
      existingModeKey: existingClearedModeKey || modeKey,
      existingModeLabel: modeLabel,
      existingClearedGates,
      willPreserveBaselineMode: false,
      baselineModeLabel: null,
      minItemLevel,
      gates: requiredGates,
      modeLabel,
    };
  }

  const isPartialUpgrade = existingClearedGates.length > 0;
  const willPreserveBaselineMode = Boolean(
    existingClearedGates.length === 0 &&
      !assignedRaid?.pendingModeKey &&
      storedModeKey &&
      storedModeKey !== modeKey &&
      itemLevel >= storedMinIlvl,
  );

  return {
    status: 'new',
    defaultSelected: isFullClear,
    requiresOverwrite: false,
    isPartialUpgrade,
    isFullClear,
    totalGates,
    existingModeKey: existingClearedModeKey,
    existingModeLabel: existingClearedModeKey
      ? raidMeta?.modes?.[existingClearedModeKey]?.label || existingClearedModeKey
      : null,
    existingClearedGates,
    willPreserveBaselineMode,
    baselineModeLabel: willPreserveBaselineMode ? storedModeLabel : null,
    minItemLevel,
    gates: requiredGates,
    modeLabel,
  };
}

/**
 * Build both views from raw LOA Logs encounter rows + allowlisted snapshot:
 *   1. `memberGroups` — aggregated per (member, char, raid, mode) for Tab 1
 *   2. `encounters`   — chronological cleared runs (newest first) for Tab 2
 *   3. `summary`      — KPI totals
 */
export function computeAdminLocalSyncView({
  rawRows = [],
  snapshot = null,
  catalog = null,
  weekStartMs = 0,
} = {}) {
  const effectiveCatalog = catalog || snapshot?.catalog || {};
  const members = Array.isArray(snapshot?.members) ? snapshot.members : [];
  const indexes = buildCatalogIndexes(effectiveCatalog);
  const charIndex = indexRegisteredCharacters(members);
  const floorMs = Math.max(0, Number(weekStartMs) || computeWeeklyResetStartMs());

  const aggregated = new Map();
  const encounters = [];

  const sortedRows = [...(Array.isArray(rawRows) ? rawRows : [])].sort(
    (a, b) => (Number(b?.[4]) || 0) - (Number(a?.[4]) || 0),
  );

  for (let rowIdx = 0; rowIdx < sortedRows.length; rowIdx += 1) {
    const row = sortedRows[rowIdx];
    if (!Array.isArray(row)) continue;
    const [bossRaw, difficultyRaw, clearedRaw, localCharRaw, clearedMsRaw, playersRaw] = row;
    if (Number(clearedRaw) !== 1) continue;

    const clearedAt = Number(clearedMsRaw) || 0;
    if (clearedAt < floorMs) continue;

    const gateInfo = getRaidGateForBoss(bossRaw, indexes);
    if (!gateInfo) continue;

    const modeKey = normalizeDifficulty(difficultyRaw, indexes);
    if (!modeKey) continue;

    const raidMeta = indexes.raids[gateInfo.raidKey];
    if (!raidMeta?.modes?.[modeKey]) continue;

    const officialGates = Array.isArray(raidMeta.gates) ? raidMeta.gates : ['G1', 'G2'];
    const gateIndex = officialGates.indexOf(gateInfo.gate);
    if (gateIndex < 0) continue;

    const localCharName = cleanStr(localCharRaw);
    const localCharNorm = normalizeName(localCharName);

    // Solo isolation: NEVER expand teammates on Solo encounters.
    const rawParticipants = modeKey === 'solo'
      ? (localCharName
          ? parseEncounterParticipants('', localCharName, indexes.classesById)
          : [])
      : parseEncounterParticipants(playersRaw, localCharName, indexes.classesById);

    if (rawParticipants.length === 0) continue;

    const encounterParticipants = [];
    let managedCount = 0;
    let newCount = 0;
    let conflictCount = 0;
    let hasCoRaidManaged = false;

    for (const part of rawParticipants) {
      const regs = charIndex.get(part.normalizedName);
      if (!regs || regs.length === 0) {
        encounterParticipants.push({
          charName: part.charName,
          classId: part.classId,
          className: part.className,
          iconUrl: part.iconUrl,
          isLocalPlayer: part.isLocalPlayer,
          managed: false,
          status: 'pug',
          clientKey: null,
          existingModeLabel: null,
          itemLevel: 0,
        });
        continue;
      }

      const duplicateNameWarning = regs.length > 1;

      for (const reg of regs) {
        managedCount += 1;
        const isCoRaid = Boolean(localCharNorm && part.normalizedName !== localCharNorm);
        if (isCoRaid) hasCoRaidManaged = true;

        const { member, account, character, hasMultipleAccounts } = reg;
        const clientKey = buildClientKey({
          discordId: member.discordId,
          accountKey: account.accountKey,
          characterId: character.id,
          raidKey: gateInfo.raidKey,
          modeKey,
        });

        const rawEvalState = evaluateCharacterRaidState({
          character,
          raidKey: gateInfo.raidKey,
          modeKey,
          targetGateIndex: gateIndex,
          raidMeta,
          indexes,
          weekStartMs: floorMs,
        });
        const evalState = {
          ...rawEvalState,
          duplicateNameWarning,
          defaultSelected: duplicateNameWarning ? false : rawEvalState.defaultSelected,
        };

        if (evalState.status === 'new') newCount += 1;
        else if (evalState.status === 'conflict') conflictCount += 1;

        const existingAgg = aggregated.get(clientKey);
        if (!existingAgg) {
          aggregated.set(clientKey, {
            clientKey,
            discordId: member.discordId,
            memberDisplayName: member.displayName,
            memberUsername: member.username,
            memberAvatarUrl: member.avatarUrl,
            memberIsManager: member.isManager === true,
            accountKey: account.accountKey,
            accountName: account.accountName,
            hasMultipleAccounts,
            characterId: character.id,
            characterName: character.name,
            classId: character.classId || part.classId,
            className: character.className || part.className,
            iconUrl: character.classId
              ? `/class-icons/${character.classId}.png`
              : part.iconUrl,
            role: character.role || 'dps',
            itemLevel: Number(character.itemLevel) || 0,
            raidKey: gateInfo.raidKey,
            raidLabel: raidMeta.label || gateInfo.raidKey,
            modeKey,
            modeLabel: evalState.modeLabel,
            gateIndex,
            gate: officialGates[gateIndex],
            gates: evalState.gates,
            clearedAt,
            sourceCharName: localCharName || character.name,
            isCoRaid,
            encounterCount: 1,
            supersededByModeLabel: null,
            ...evalState,
          });
        } else {
          existingAgg.encounterCount += 1;
          if (isCoRaid) existingAgg.isCoRaid = true;
          if (duplicateNameWarning) {
            existingAgg.duplicateNameWarning = true;
            existingAgg.defaultSelected = false;
          }
          if (gateIndex > existingAgg.gateIndex) {
            existingAgg.gateIndex = gateIndex;
            existingAgg.gate = officialGates[gateIndex];
            existingAgg.clearedAt = clearedAt;
            existingAgg.sourceCharName = localCharName || existingAgg.sourceCharName;
            Object.assign(existingAgg, evalState);
          } else if (gateIndex === existingAgg.gateIndex && clearedAt > existingAgg.clearedAt) {
            existingAgg.clearedAt = clearedAt;
            existingAgg.sourceCharName = localCharName || existingAgg.sourceCharName;
          }
        }

        encounterParticipants.push({
          charName: character.name,
          classId: character.classId || part.classId,
          className: character.className || part.className,
          iconUrl: character.classId ? `/class-icons/${character.classId}.png` : part.iconUrl,
          isLocalPlayer: part.isLocalPlayer,
          managed: true,
          isCoRaid,
          duplicateNameWarning,
          discordId: member.discordId,
          memberDisplayName: member.displayName,
          memberIsManager: member.isManager === true,
          accountName: hasMultipleAccounts || duplicateNameWarning ? account.accountName : '',
          itemLevel: Number(character.itemLevel) || 0,
          status: evalState.status,
          clientKey,
          defaultSelected: evalState.defaultSelected,
          existingModeLabel: evalState.existingModeLabel,
          willPreserveBaselineMode: evalState.willPreserveBaselineMode,
          baselineModeLabel: evalState.baselineModeLabel,
          isPartialUpgrade: evalState.isPartialUpgrade,
          isFullClear: evalState.isFullClear,
          totalGates: evalState.totalGates,
        });
      }
    }

    // Sort managed participants first (local player + Leader-first), then PUGs
    encounterParticipants.sort((a, b) => {
      if (a.managed !== b.managed) return a.managed ? -1 : 1;
      if (a.managed && b.managed) {
        if (Boolean(b.memberIsManager) !== Boolean(a.memberIsManager)) {
          return b.memberIsManager ? 1 : -1;
        }
        return a.charName.localeCompare(b.charName, 'vi', { sensitivity: 'base' });
      }
      if (a.isLocalPlayer !== b.isLocalPlayer) return a.isLocalPlayer ? -1 : 1;
      return a.charName.localeCompare(b.charName, 'vi', { sensitivity: 'base' });
    });

    encounters.push({
      id: `${clearedAt}:${gateInfo.raidKey}:${modeKey}:${gateInfo.gate}:${localCharNorm}:${rowIdx}`,
      boss: cleanStr(bossRaw),
      raidKey: gateInfo.raidKey,
      raidLabel: raidMeta.label || gateInfo.raidKey,
      modeKey,
      modeLabel: raidMeta.modes[modeKey]?.label || modeKey,
      gate: gateInfo.gate,
      gateIndex,
      clearedAt,
      localCharName,
      managedCount,
      totalParticipants: encounterParticipants.length,
      actionableCount: newCount + conflictCount,
      newCount,
      conflictCount,
      hasCoRaidManaged,
      participants: encounterParticipants,
    });
  }

  // Resolve split-gate dual modes for the same (member, account, char, raid):
  // when multiple `new` modes exist in one week (e.g. G1 Hard + G2 Normal),
  // auto-select only the winning mode (highest gate, tie-break latest clear).
  const newByCharRaid = new Map();
  for (const item of aggregated.values()) {
    if (item.status !== 'new') continue;
    const charRaidKey = `${item.discordId}::${item.accountKey}::${item.characterId}::${item.raidKey}`;
    const list = newByCharRaid.get(charRaidKey) || [];
    list.push(item);
    newByCharRaid.set(charRaidKey, list);
  }
  for (const list of newByCharRaid.values()) {
    if (list.length <= 1) continue;
    list.sort((a, b) => b.gateIndex - a.gateIndex || (b.clearedAt || 0) - (a.clearedAt || 0));
    const winner = list[0];
    for (let i = 1; i < list.length; i += 1) {
      list[i].defaultSelected = false;
      list[i].supersededByModeLabel = winner.modeLabel;
    }
  }

  // Group aggregated items by member for Tab 1
  const byMember = new Map();
  let newCount = 0;
  let coRaidNewCount = 0;
  let conflictCount = 0;
  let syncedCount = 0;
  let ineligibleCount = 0;

  for (const item of aggregated.values()) {
    if (item.status === 'new') {
      newCount += 1;
      if (item.isCoRaid) coRaidNewCount += 1;
    } else if (item.status === 'conflict') {
      conflictCount += 1;
    } else if (item.status === 'synced') {
      syncedCount += 1;
    } else if (item.status === 'ineligible') {
      ineligibleCount += 1;
    }

    let group = byMember.get(item.discordId);
    if (!group) {
      group = {
        discordId: item.discordId,
        displayName: item.memberDisplayName,
        username: item.memberUsername,
        avatarUrl: item.memberAvatarUrl,
        isManager: item.memberIsManager,
        newCount: 0,
        conflictCount: 0,
        syncedCount: 0,
        ineligibleCount: 0,
        coRaidCount: 0,
        items: [],
      };
      byMember.set(item.discordId, group);
    }

    group.items.push(item);
    if (item.status === 'new') group.newCount += 1;
    else if (item.status === 'conflict') group.conflictCount += 1;
    else if (item.status === 'synced') group.syncedCount += 1;
    else if (item.status === 'ineligible') group.ineligibleCount += 1;
    if (item.isCoRaid) group.coRaidCount += 1;
  }

  const statusRank = { conflict: 0, new: 1, ineligible: 2, synced: 3 };
  const memberGroups = [...byMember.values()].map((group) => {
    group.items.sort((a, b) => {
      const rankDiff = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return (b.clearedAt || 0) - (a.clearedAt || 0);
    });
    return group;
  });

  // Leader-first ordering, then actionable count desc, then displayName
  memberGroups.sort((a, b) => {
    if (Boolean(b.isManager) !== Boolean(a.isManager)) {
      return b.isManager ? 1 : -1;
    }
    const actionDiff = b.newCount + b.conflictCount - (a.newCount + a.conflictCount);
    if (actionDiff !== 0) return actionDiff;
    return String(a.displayName || '').localeCompare(String(b.displayName || ''), 'vi', {
      sensitivity: 'base',
    });
  });

  return {
    itemsByKey: aggregated,
    memberGroups,
    encounters,
    summary: {
      newCount,
      coRaidNewCount,
      conflictCount,
      syncedCount,
      ineligibleCount,
      matchedMemberCount: memberGroups.length,
      encounterCount: encounters.length,
      coRaidEncounterCount: encounters.filter((enc) => enc.hasCoRaidManaged).length,
    },
  };
}
