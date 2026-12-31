export function makeQuickTickKey(discordId, accountKey, characterId, raidKey) {
  return `${discordId}:${accountKey}:${characterId}:${raidKey}`;
}

function getRaidList(character, raids) {
  return Array.isArray(raids) ? raids : Array.isArray(character?.raids) ? character.raids : [];
}

function buildStagedEntry(key, { member, account, character, raid, action }) {
  return {
    key,
    discordId: member.discordId,
    memberName: member.displayName || member.username || member.discordId,
    accountKey: account.accountKey,
    accountName: account.accountName,
    characterId: character.id,
    characterName: character.name,
    raidKey: raid.raidKey,
    raidId: raid.raidId,
    raidLabel: raid.label,
    modeKey: raid.modeKey,
    previousStatus: raid.status,
    action,
  };
}

export function toggleQuickTickRaid(stagedMap, { member, account, character, raid }) {
  const key = makeQuickTickKey(member.discordId, account.accountKey, character.id, raid.raidKey);
  const next = new Map(stagedMap);
  if (next.has(key)) {
    next.delete(key);
    return next;
  }
  const action = raid.status === 'done' ? 'reset' : 'complete';
  next.set(key, buildStagedEntry(key, { member, account, character, raid, action }));
  return next;
}

export function getCharacterQuickTickState(stagedMap, { discordId, accountKey, character, raids }) {
  const raidList = getRaidList(character, raids);
  const totalRaids = raidList.length;
  let effectiveDoneCount = 0;
  let stagedCompleteCount = 0;
  let stagedResetCount = 0;

  for (const raid of raidList) {
    const key = makeQuickTickKey(discordId, accountKey, character.id, raid.raidKey);
    const staged = stagedMap ? stagedMap.get(key) : undefined;
    if (staged?.action === 'complete') {
      effectiveDoneCount += 1;
      stagedCompleteCount += 1;
    } else if (staged?.action === 'reset') {
      stagedResetCount += 1;
    } else if (raid.status === 'done') {
      effectiveDoneCount += 1;
    }
  }

  const stagedCount = stagedCompleteCount + stagedResetCount;
  let nextIntent = 'none';
  if (totalRaids > 0) {
    if (effectiveDoneCount < totalRaids) {
      nextIntent = 'complete_all';
    } else if (stagedCompleteCount > 0) {
      nextIntent = 'undo_staged';
    } else {
      nextIntent = 'reset_all';
    }
  }

  return {
    totalRaids,
    effectiveDoneCount,
    stagedCompleteCount,
    stagedResetCount,
    stagedCount,
    allEffectiveDone: totalRaids > 0 && effectiveDoneCount === totalRaids,
    nextIntent,
  };
}

export function toggleQuickTickCharacter(stagedMap, { member, account, character, raids }) {
  const raidList = getRaidList(character, raids);
  const state = getCharacterQuickTickState(stagedMap, {
    discordId: member.discordId,
    accountKey: account.accountKey,
    character,
    raids: raidList,
  });

  if (state.nextIntent === 'none') return stagedMap;

  const next = new Map(stagedMap);

  if (state.nextIntent === 'complete_all') {
    for (const raid of raidList) {
      const key = makeQuickTickKey(member.discordId, account.accountKey, character.id, raid.raidKey);
      if (raid.status === 'done') {
        // Restore DB-done raid if it had a staged reset
        next.delete(key);
      } else {
        next.set(
          key,
          buildStagedEntry(key, { member, account, character, raid, action: 'complete' }),
        );
      }
    }
    return next;
  }

  if (state.nextIntent === 'undo_staged') {
    for (const raid of raidList) {
      const key = makeQuickTickKey(member.discordId, account.accountKey, character.id, raid.raidKey);
      if (next.get(key)?.action === 'complete') {
        next.delete(key);
      }
    }
    return next;
  }

  // state.nextIntent === 'reset_all'
  for (const raid of raidList) {
    const key = makeQuickTickKey(member.discordId, account.accountKey, character.id, raid.raidKey);
    next.set(key, buildStagedEntry(key, { member, account, character, raid, action: 'reset' }));
  }
  return next;
}

export function reconcileQuickTickDraft(stagedMap, allMembers) {
  if (!stagedMap || stagedMap.size === 0) return stagedMap;

  const raidIndex = new Map();
  for (const member of allMembers || []) {
    const memberName = member.displayName || member.username || member.discordId;
    for (const account of member.accounts || []) {
      for (const character of account.characters || []) {
        for (const raid of character.raids || []) {
          const key = makeQuickTickKey(
            member.discordId,
            account.accountKey,
            character.id,
            raid.raidKey,
          );
          raidIndex.set(key, { memberName, accountName: account.accountName, character, raid });
        }
      }
    }
  }

  let changed = false;
  const next = new Map();

  for (const [key, item] of stagedMap.entries()) {
    const current = raidIndex.get(key);
    if (!current) {
      changed = true;
      continue;
    }

    const { memberName, accountName, character, raid } = current;
    if (
      (item.action === 'complete' && raid.status === 'done') ||
      (item.action === 'reset' && raid.status === 'pending')
    ) {
      changed = true;
      continue;
    }

    if (
      item.raidLabel !== raid.label ||
      item.modeKey !== raid.modeKey ||
      item.previousStatus !== raid.status ||
      item.memberName !== memberName ||
      item.characterName !== character.name ||
      item.accountName !== accountName
    ) {
      changed = true;
      next.set(key, {
        ...item,
        memberName,
        accountName,
        characterName: character.name,
        raidId: raid.raidId,
        raidLabel: raid.label,
        modeKey: raid.modeKey,
        previousStatus: raid.status,
      });
    } else {
      next.set(key, item);
    }
  }

  return changed ? next : stagedMap;
}

export function summarizeQuickTickDraft(stagedMap) {
  const items = [];
  const memberIds = new Set();
  const charKeys = new Set();
  const stagedByMember = new Map();
  const stagedByAccount = new Map();
  let completeCount = 0;
  let resetCount = 0;

  for (const item of stagedMap ? stagedMap.values() : []) {
    items.push(item);
    if (item.action === 'reset') resetCount += 1;
    else completeCount += 1;

    memberIds.add(item.discordId);
    charKeys.add(`${item.discordId}:${item.accountKey}:${item.characterId}`);
    stagedByMember.set(item.discordId, (stagedByMember.get(item.discordId) || 0) + 1);
    const accMapKey = `${item.discordId}:${item.accountKey}`;
    stagedByAccount.set(accMapKey, (stagedByAccount.get(accMapKey) || 0) + 1);
  }

  return {
    total: items.length,
    completeCount,
    resetCount,
    memberCount: memberIds.size,
    characterCount: charKeys.size,
    stagedByMember,
    stagedByAccount,
    items,
  };
}

export function chunkQuickTickItemsByMember(items, maxChunkSize = 100) {
  const limit = Math.max(1, Number(maxChunkSize) || 100);
  const grouped = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const memberId = String(item?.discordId || '');
    const list = grouped.get(memberId);
    if (list) list.push(item);
    else grouped.set(memberId, [item]);
  }

  const chunks = [];
  let current = [];

  for (const memberItems of grouped.values()) {
    if (memberItems.length > limit) {
      if (current.length > 0) {
        chunks.push(current);
        current = [];
      }
      for (let i = 0; i < memberItems.length; i += limit) {
        chunks.push(memberItems.slice(i, i + limit));
      }
      continue;
    }

    if (current.length > 0 && current.length + memberItems.length > limit) {
      chunks.push(current);
      current = [];
    }
    current.push(...memberItems);
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
