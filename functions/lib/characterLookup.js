import { escapeRegex } from './mongodb.js';

export const CI_COLLATION = { locale: 'en', strength: 2 };
export const ACCENT_INSENSITIVE_COLLATION = { locale: 'en', strength: 1 };

export const PUBLIC_BLACKLIST_SCOPE = {
  $or: [{ scope: { $exists: false } }, { scope: null }, { scope: 'global' }],
};

const SEARCH_FAST_THRESHOLD = 10;

const STATUS_PRIORITY = {
  black: 0,
  watch: 1,
  white: 2,
  trusted: 2,
  clean: 3,
};

const LIST_DEFINITIONS = [
  { type: 'black', collection: 'blacklist', scoped: true, hasNameKey: true },
  { type: 'watch', collection: 'watchlist', scoped: false, hasNameKey: true },
  { type: 'white', collection: 'whitelist', scoped: false, hasNameKey: true },
  { type: 'trusted', collection: 'trustedusers', scoped: false, hasNameKey: false },
];

const LIST_PROJECTION = {
  name: 1,
  reason: 1,
  raid: 1,
  logsUrl: 1,
  imageUrl: 1,
  imageSha256: 1,
  imageMessageId: 1,
  allCharacters: 1,
  notes: 1,
  addedAt: 1,
  scope: 1,
};

const SNAPSHOT_PROJECTION = {
  name: 1,
  classId: 1,
  itemLevel: 1,
  combatScore: 1,
  rosterName: 1,
  world: 1,
  updatedAt: 1,
};

export function normalizeNameKey(name) {
  return String(name || '').trim().normalize('NFC').toLowerCase();
}

export function stripDiacriticsKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .replace(/ß/g, 's')
    .trim()
    .toLowerCase();
}

const DIACRITIC_CHAR_CLASSES = {
  a: '[aàáâãäåăąā]',
  c: '[cçćč]',
  d: '[dđď]',
  e: '[eèéêëęěē]',
  g: '[gğġ]',
  i: '[iìíîïıīį]',
  l: '[lłľĺ]',
  n: '[nñńň]',
  o: '[oòóôõöøőō]',
  r: '[rřŕ]',
  s: '[sśšşß]',
  t: '[tťţ]',
  u: '[uùúûüűūů]',
  y: '[yýÿ]',
  z: '[zźżž]',
};

export function buildDiacriticRegexPattern(raw) {
  const stripped = stripDiacriticsKey(raw).slice(0, 40);
  let pattern = '';
  for (const ch of stripped) {
    pattern += DIACRITIC_CHAR_CLASSES[ch] || escapeRegex(ch);
  }
  return pattern;
}

export function normalizeCombatScore(value) {
  if (value === null || value === undefined || value === 0 || value === false) return '';
  const text = String(value).trim();
  return text && text !== '?' ? text : '';
}

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function normalizeNotes(entry) {
  const rawNotes = Array.isArray(entry?.notes) ? entry.notes : [];
  const normalized = rawNotes
    .filter((note) => note && (note.reason || note.raid || note.at))
    .map((note) => ({
      at: toIsoString(note.at),
      reason: String(note.reason || '').trim(),
      raid: String(note.raid || '').trim(),
    }));

  if (normalized.length === 0 && (entry?.reason || entry?.raid)) {
    normalized.push({
      at: toIsoString(entry.addedAt),
      reason: String(entry.reason || '').trim(),
      raid: String(entry.raid || '').trim(),
    });
  }

  return normalized;
}

function resolveUpdatedAt(entry, notes) {
  const timestamps = [];
  const collect = (value) => {
    const iso = toIsoString(value);
    if (!iso) return;
    const ms = Date.parse(iso);
    if (!Number.isNaN(ms)) timestamps.push({ iso, ms });
  };

  collect(entry?.addedAt);
  collect(entry?.lastActivityAt);
  for (const note of notes || []) {
    collect(note?.at);
  }

  if (timestamps.length === 0) return null;
  timestamps.sort((a, b) => b.ms - a.ms);
  return timestamps[0].iso;
}

export function serializeListEntry(entry, listType) {
  if (!entry) return null;
  const notes = normalizeNotes(entry);
  const latestNote = notes.at(-1);
  return {
    id: String(entry._id),
    listType,
    name: String(entry.name || '').trim(),
    reason: String(entry.reason || latestNote?.reason || '').trim(),
    raid: String(entry.raid || latestNote?.raid || '').trim(),
    logsUrl: String(entry.logsUrl || '').trim(),
    imageUrl: String(entry.imageUrl || '').trim(),
    imageSha256: String(entry.imageSha256 || '').trim().toLowerCase(),
    imageMessageId: String(entry.imageMessageId || '').trim(),
    addedAt: toIsoString(entry.addedAt),
    updatedAt: resolveUpdatedAt(entry, notes),
    noteCount: Math.max(Array.isArray(entry.notes) ? entry.notes.length : 0, notes.length, 1),
    notes,
    allCharacters: Array.isArray(entry.allCharacters)
      ? entry.allCharacters.map((n) => String(n || '').trim()).filter(Boolean)
      : [],
  };
}

function dedupeNames(names) {
  const seen = new Set();
  const out = [];
  for (const raw of names || []) {
    const trimmed = String(raw || '').trim();
    const key = normalizeNameKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export async function loadSnapshotMap(db, names) {
  const uniqueNames = dedupeNames(names);
  const map = new Map();
  if (uniqueNames.length === 0) return map;

  const snapshots = await db
    .collection('roster_snapshots')
    .find({ name: { $in: uniqueNames } }, { projection: SNAPSHOT_PROJECTION, collation: CI_COLLATION })
    .limit(Math.max(uniqueNames.length, 20))
    .toArray();

  for (const snap of snapshots) {
    const key = normalizeNameKey(snap?.name);
    if (key && !map.has(key)) {
      map.set(key, snap);
    }
  }
  return map;
}

export async function loadRosterSiblings(db, rosterNames, snapshotMap) {
  const uniqueRosters = dedupeNames(rosterNames);
  const rosterMap = new Map();
  if (uniqueRosters.length === 0) return rosterMap;

  const siblings = await db
    .collection('roster_snapshots')
    .find({ rosterName: { $in: uniqueRosters } }, { projection: SNAPSHOT_PROJECTION })
    .limit(60)
    .toArray();

  for (const snap of siblings) {
    const charName = String(snap?.name || '').trim();
    const charKey = normalizeNameKey(charName);
    const rosterKey = normalizeNameKey(snap?.rosterName);
    if (charKey && !snapshotMap.has(charKey)) {
      snapshotMap.set(charKey, snap);
    }
    if (rosterKey && charName) {
      if (!rosterMap.has(rosterKey)) rosterMap.set(rosterKey, []);
      rosterMap.get(rosterKey).push(charName);
    }
  }
  return rosterMap;
}

export function resolveWorld(primaryName, allNames, snapshotMap) {
  const ownWorld = String(snapshotMap.get(normalizeNameKey(primaryName))?.world || '').trim();
  if (ownWorld) return ownWorld;
  for (const name of allNames || []) {
    const world = String(snapshotMap.get(normalizeNameKey(name))?.world || '').trim();
    if (world) return world;
  }
  return '';
}

function collectAllCharacters(orderedEntries, displayName, fallbackRosterNames = []) {
  const seen = new Set();
  const out = [];
  const pushName = (raw) => {
    const trimmed = String(raw || '').trim();
    const key = normalizeNameKey(trimmed);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };

  pushName(displayName);
  for (const entry of orderedEntries) {
    if (!entry) continue;
    pushName(entry.name);
    for (const alt of entry.allCharacters || []) {
      pushName(alt);
    }
  }
  for (const name of fallbackRosterNames || []) {
    pushName(name);
  }
  return out;
}

export async function loadEvidenceMap(db, entries) {
  const bySha = new Map();
  const byMsgId = new Map();
  const shaSet = new Set();
  const msgIdSet = new Set();

  for (const entry of entries || []) {
    if (!entry) continue;
    if (entry.imageSha256) shaSet.add(entry.imageSha256);
    if (entry.imageMessageId) msgIdSet.add(entry.imageMessageId);
  }

  const shaList = Array.from(shaSet);
  const msgIdList = Array.from(msgIdSet);
  if (shaList.length === 0 && msgIdList.length === 0) {
    return { bySha, byMsgId };
  }

  const orBranches = [];
  if (shaList.length > 0) orBranches.push({ _id: { $in: shaList } });
  if (msgIdList.length > 0) orBranches.push({ archiveMessageIds: { $in: msgIdList } });

  const docs = await db
    .collection('evidence_images')
    .find(
      { $or: orBranches, pending: { $ne: true } },
      { projection: { _id: 1, archiveMessageIds: 1 } },
    )
    .limit(Math.max(shaList.length + msgIdList.length, 20))
    .toArray();

  for (const doc of docs) {
    const sha = String(doc?._id || '').trim().toLowerCase();
    if (!sha) continue;
    bySha.set(sha, sha);
    if (Array.isArray(doc.archiveMessageIds)) {
      for (const msgId of doc.archiveMessageIds) {
        const cleanMsgId = String(msgId || '').trim();
        if (cleanMsgId && !byMsgId.has(cleanMsgId)) {
          byMsgId.set(cleanMsgId, sha);
        }
      }
    }
  }

  return { bySha, byMsgId };
}

const DISCORD_CDN_RE = /cdn\.discordapp\.com|media\.discordapp\.net/i;

export function resolveEvidenceUrl(entry, evidenceMap) {
  if (!entry) return '';
  const evidenceId =
    (entry.imageSha256 && evidenceMap?.bySha?.get(entry.imageSha256)) ||
    (entry.imageMessageId && evidenceMap?.byMsgId?.get(entry.imageMessageId)) ||
    '';

  if (evidenceId) {
    return `/api/evidence?id=${encodeURIComponent(evidenceId)}`;
  }

  if (
    entry.imageUrl &&
    entry.imageUrl.startsWith('https://') &&
    !DISCORD_CDN_RE.test(entry.imageUrl)
  ) {
    return entry.imageUrl;
  }

  return '';
}

export function buildCharacterCard({
  displayName,
  matchedFrom = '',
  matchedByDiacritic = false,
  entries = {},
  snapshotMap = new Map(),
  fallbackRosterNames = [],
  evidenceMap = { bySha: new Map(), byMsgId: new Map() },
}) {
  const orderedEntries = [entries.black, entries.watch, entries.white, entries.trusted].filter(Boolean);
  const primaryEntry = orderedEntries[0] || null;

  let status = 'clean';
  if (entries.black) status = 'black';
  else if (entries.watch) status = 'watch';
  else if (entries.white) status = 'white';
  else if (entries.trusted) status = 'trusted';

  const snap =
    snapshotMap.get(normalizeNameKey(displayName)) ||
    (matchedByDiacritic && matchedFrom ? snapshotMap.get(normalizeNameKey(matchedFrom)) : null) ||
    (matchedByDiacritic && primaryEntry ? snapshotMap.get(normalizeNameKey(primaryEntry.name)) : null);
  const canonicalName = String(primaryEntry ? displayName : snap?.name || displayName).trim();
  const allCharacters = collectAllCharacters(orderedEntries, canonicalName, fallbackRosterNames);
  const canonicalKey = normalizeNameKey(canonicalName);

  const alts = allCharacters
    .filter((charName) => normalizeNameKey(charName) !== canonicalKey)
    .map((altName) => {
      const altSnap = snapshotMap.get(normalizeNameKey(altName));
      return {
        name: altName,
        classId: String(altSnap?.classId || ''),
        itemLevel: Number(altSnap?.itemLevel) || 0,
        combatScore: normalizeCombatScore(altSnap?.combatScore),
      };
    })
    .sort((a, b) => b.itemLevel - a.itemLevel || a.name.localeCompare(b.name));

  const viaName =
    primaryEntry && normalizeNameKey(primaryEntry.name) !== canonicalKey ? primaryEntry.name : '';

  const lists = orderedEntries.map((entry) => {
    const evidenceUrl = resolveEvidenceUrl(entry, evidenceMap);
    return {
      listType: entry.listType,
      name: entry.name,
      reason: entry.reason,
      raid: entry.raid,
      logsUrl: entry.logsUrl,
      hasEvidence: Boolean(evidenceUrl),
      evidenceUrl,
      addedAt: entry.addedAt,
      updatedAt: entry.updatedAt,
      noteCount: entry.noteCount,
      notes: entry.notes,
    };
  });

  return {
    id: primaryEntry?.id || `snap:${canonicalKey}`,
    name: canonicalName,
    status,
    isTrusted: Boolean(entries.trusted),
    classId: String(snap?.classId || ''),
    itemLevel: Number(snap?.itemLevel) || 0,
    combatScore: normalizeCombatScore(snap?.combatScore),
    world: resolveWorld(canonicalName, allCharacters, snapshotMap),
    reason: primaryEntry?.reason || '',
    raid: primaryEntry?.raid || '',
    logsUrl: primaryEntry?.logsUrl || '',
    hasEvidence: lists.some((entry) => entry.hasEvidence),
    addedAt: primaryEntry?.addedAt || null,
    updatedAt: primaryEntry?.updatedAt || null,
    noteCount: primaryEntry?.noteCount || 0,
    notes: primaryEntry?.notes || [],
    matchedFrom: normalizeNameKey(matchedFrom) !== canonicalKey ? matchedFrom : '',
    matchedByDiacritic: Boolean(matchedByDiacritic),
    viaName,
    lists,
    alts,
    allCharacters,
  };
}

function buildListQuery(baseFilter, scoped) {
  return scoped ? { $and: [PUBLIC_BLACKLIST_SCOPE, baseFilter] } : baseFilter;
}

export async function searchCharacters(db, query) {
  const trimmed = String(query || '').trim();
  const queryLower = normalizeNameKey(trimmed);
  const queryStripped = stripDiacriticsKey(trimmed);
  const exactRegexPattern = `^${escapeRegex(trimmed)}`;
  const diacriticRegexPattern = `^${buildDiacriticRegexPattern(trimmed)}`;
  const exactRegex = { $regex: exactRegexPattern, $options: 'i' };
  const diacriticRegex = { $regex: diacriticRegexPattern, $options: 'i' };
  const nameKeyPrefixFilter = { nameKey: { $regex: `^${escapeRegex(queryLower)}` } };
  const diacriticBaseFilter = { $or: [{ name: diacriticRegex }, { allCharacters: diacriticRegex }] };

  // Group hits across blacklist/watchlist/whitelist/trustedusers by shared roster names
  const groups = [];
  const nameToGroup = new Map();
  const seenDocIdsByType = {
    black: new Set(),
    watch: new Set(),
    white: new Set(),
    trusted: new Set(),
  };

  const mergeListDocs = (type, docs) => {
    const seenIds = seenDocIdsByType[type];
    for (const rawDoc of docs || []) {
      const docId = String(rawDoc?._id || '');
      if (docId && seenIds.has(docId)) continue;
      if (docId) seenIds.add(docId);

      const entry = serializeListEntry(rawDoc, type);
      if (!entry?.name) continue;
      const entryNames = dedupeNames([entry.name, ...entry.allCharacters]);

      let targetGroup = null;
      for (const candidateName of entryNames) {
        const existing = nameToGroup.get(normalizeNameKey(candidateName));
        if (existing) {
          targetGroup = existing;
          break;
        }
      }

      if (!targetGroup) {
        targetGroup = { entries: {}, names: new Set(), matchedAlt: '' };
        groups.push(targetGroup);
      }

      if (!targetGroup.entries[type]) {
        targetGroup.entries[type] = entry;
      }

      for (const candidateName of entryNames) {
        const key = normalizeNameKey(candidateName);
        targetGroup.names.add(candidateName);
        if (!nameToGroup.has(key)) {
          nameToGroup.set(key, targetGroup);
        }
      }

      if (!stripDiacriticsKey(entry.name).startsWith(queryStripped) && !targetGroup.matchedAlt) {
        const altHit =
          entry.allCharacters.find((alt) => normalizeNameKey(alt) === queryLower) ||
          entry.allCharacters.find((alt) => normalizeNameKey(alt).startsWith(queryLower)) ||
          entry.allCharacters.find((alt) => stripDiacriticsKey(alt).startsWith(queryStripped));
        if (altHit) targetGroup.matchedAlt = altHit;
      }
    }
  };

  // Pass 1: indexed fast path via uncollated `nameKey` prefix + exact collated `allCharacters_ci`
  const pass1Tasks = [];
  for (const { type, collection, scoped, hasNameKey } of LIST_DEFINITIONS) {
    if (hasNameKey) {
      pass1Tasks.push(
        db
          .collection(collection)
          .find(buildListQuery(nameKeyPrefixFilter, scoped), { projection: LIST_PROJECTION })
          .limit(10)
          .toArray()
          .then((docs) => ({ type, docs })),
      );
      if (trimmed.length >= 2) {
        pass1Tasks.push(
          db
            .collection(collection)
            .find(buildListQuery({ allCharacters: trimmed }, scoped), {
              projection: LIST_PROJECTION,
              collation: CI_COLLATION,
            })
            .limit(4)
            .toArray()
            .then((docs) => ({ type, docs })),
        );
      }
    } else {
      pass1Tasks.push(
        db
          .collection(collection)
          .find(buildListQuery(diacriticBaseFilter, scoped), { projection: LIST_PROJECTION })
          .limit(8)
          .toArray()
          .then((docs) => ({ type, docs })),
      );
    }
  }

  const pass1Results = await Promise.all(pass1Tasks);
  for (const { type, docs } of pass1Results) {
    mergeListDocs(type, docs);
  }

  // Pass 2: conditional fallback for alt prefixes, diacritic-insensitive matches, and legacy docs
  if (groups.length < SEARCH_FAST_THRESHOLD) {
    const pass2Results = await Promise.all(
      LIST_DEFINITIONS.filter((def) => def.hasNameKey).map(async ({ type, collection, scoped }) => {
        const docs = await db
          .collection(collection)
          .find(buildListQuery(diacriticBaseFilter, scoped), { projection: LIST_PROJECTION })
          .limit(8)
          .toArray();
        return { type, docs };
      }),
    );
    for (const { type, docs } of pass2Results) {
      mergeListDocs(type, docs);
    }
  }

  // Pass 3: roster_snapshots fallback (indexed accent-insensitive exact via name_ci_base, then prefix)
  let cleanSnapshots = [];
  if (groups.length < 10) {
    const seenSnapKeys = new Set();
    const pushUniqueSnapshots = (snaps) => {
      for (const snap of snaps || []) {
        const key = normalizeNameKey(snap?.name);
        if (!key || nameToGroup.has(key) || seenSnapKeys.has(key)) continue;
        seenSnapKeys.add(key);
        cleanSnapshots.push(snap);
      }
    };

    if (trimmed.length >= 2) {
      const exactBaseSnapHits = await db
        .collection('roster_snapshots')
        .find(
          { name: trimmed },
          { projection: SNAPSHOT_PROJECTION, collation: ACCENT_INSENSITIVE_COLLATION },
        )
        .limit(5)
        .toArray();
      pushUniqueSnapshots(exactBaseSnapHits);
    }

    if (groups.length + cleanSnapshots.length < 10) {
      const snapHits = await db
        .collection('roster_snapshots')
        .find({ name: exactRegex }, { projection: SNAPSHOT_PROJECTION })
        .limit(10)
        .toArray();
      pushUniqueSnapshots(snapHits);
    }

    if (
      groups.length + cleanSnapshots.length < 10 &&
      trimmed.length >= 2 &&
      diacriticRegexPattern !== exactRegexPattern
    ) {
      const diacriticSnapHits = await db
        .collection('roster_snapshots')
        .find({ name: diacriticRegex }, { projection: SNAPSHOT_PROJECTION })
        .limit(10)
        .toArray();
      pushUniqueSnapshots(diacriticSnapHits);
    }
  }

  const namesToLoad = [];
  for (const group of groups) {
    for (const n of group.names) namesToLoad.push(n);
  }
  for (const snap of cleanSnapshots) {
    if (snap?.name) namesToLoad.push(snap.name);
  }

  const listEntries = groups.flatMap((group) => Object.values(group.entries));
  const [snapshotMap, evidenceMap] = await Promise.all([
    loadSnapshotMap(db, namesToLoad),
    loadEvidenceMap(db, listEntries),
  ]);
  const rosterNames = [];
  for (const snap of cleanSnapshots) {
    if (snap?.rosterName) rosterNames.push(snap.rosterName);
  }
  for (const group of groups) {
    const primary = group.entries.black || group.entries.watch || group.entries.white || group.entries.trusted;
    if (primary && primary.allCharacters.length <= 1) {
      const snap = snapshotMap.get(normalizeNameKey(primary.name));
      if (snap?.rosterName) rosterNames.push(snap.rosterName);
    }
  }
  const rosterMap = await loadRosterSiblings(db, rosterNames, snapshotMap);

  const cards = [];
  for (const group of groups) {
    const primary = group.entries.black || group.entries.watch || group.entries.white || group.entries.trusted;
    if (!primary) continue;
    const snap = snapshotMap.get(normalizeNameKey(primary.name));
    const fallbackRosterNames = snap?.rosterName
      ? rosterMap.get(normalizeNameKey(snap.rosterName)) || []
      : [];
    cards.push(
      buildCharacterCard({
        displayName: primary.name,
        matchedFrom: group.matchedAlt,
        entries: group.entries,
        snapshotMap,
        fallbackRosterNames,
        evidenceMap,
      }),
    );
  }

  for (const snap of cleanSnapshots) {
    const charName = String(snap?.name || '').trim();
    if (!charName) continue;
    const key = normalizeNameKey(charName);
    if (!snapshotMap.has(key)) snapshotMap.set(key, snap);
    const fallbackRosterNames = snap?.rosterName
      ? rosterMap.get(normalizeNameKey(snap.rosterName)) || []
      : [];
    cards.push(
      buildCharacterCard({
        displayName: charName,
        entries: {},
        snapshotMap,
        fallbackRosterNames,
      }),
    );
  }

  cards.sort((a, b) => {
    const aExact =
      normalizeNameKey(a.name) === queryLower || normalizeNameKey(a.matchedFrom) === queryLower ? 0 : 1;
    const bExact =
      normalizeNameKey(b.name) === queryLower || normalizeNameKey(b.matchedFrom) === queryLower ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aStrippedExact =
      stripDiacriticsKey(a.name) === queryStripped ||
      stripDiacriticsKey(a.matchedFrom) === queryStripped
        ? 0
        : 1;
    const bStrippedExact =
      stripDiacriticsKey(b.name) === queryStripped ||
      stripDiacriticsKey(b.matchedFrom) === queryStripped
        ? 0
        : 1;
    if (aStrippedExact !== bStrippedExact) return aStrippedExact - bStrippedExact;

    const aDirectPrefix = normalizeNameKey(a.name).startsWith(queryLower) ? 0 : 1;
    const bDirectPrefix = normalizeNameKey(b.name).startsWith(queryLower) ? 0 : 1;
    if (aDirectPrefix !== bDirectPrefix) return aDirectPrefix - bDirectPrefix;

    const aStrippedPrefix = stripDiacriticsKey(a.name).startsWith(queryStripped) ? 0 : 1;
    const bStrippedPrefix = stripDiacriticsKey(b.name).startsWith(queryStripped) ? 0 : 1;
    if (aStrippedPrefix !== bStrippedPrefix) return aStrippedPrefix - bStrippedPrefix;

    const priorityDiff = (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9);
    if (priorityDiff !== 0) return priorityDiff;

    if (b.itemLevel !== a.itemLevel) return b.itemLevel - a.itemLevel;
    return a.name.localeCompare(b.name);
  });

  return cards.slice(0, 10);
}

function buildEntryIndexMap(docs, listType, keyFn = normalizeNameKey) {
  const directMap = new Map();
  const aliasMap = new Map();
  const entries = [];

  for (const rawDoc of docs) {
    const entry = serializeListEntry(rawDoc, listType);
    if (!entry?.name) continue;
    entries.push(entry);
    const mainKey = keyFn(entry.name);
    if (mainKey && !directMap.has(mainKey)) {
      directMap.set(mainKey, { entry, matchedName: entry.name });
    }
    for (const alt of entry.allCharacters) {
      const altKey = keyFn(alt);
      if (altKey && !aliasMap.has(altKey)) {
        aliasMap.set(altKey, { entry, matchedName: alt });
      }
    }
  }

  return {
    entries,
    get(key) {
      return directMap.get(key) || aliasMap.get(key) || null;
    },
  };
}

export async function checkCharacters(db, rawNames) {
  const names = dedupeNames(rawNames).slice(0, 8);
  const emptyCounts = { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 };
  if (names.length === 0) {
    return { results: [], counts: emptyCounts };
  }

  const baseFilter = { $or: [{ name: { $in: names } }, { allCharacters: { $in: names } }] };

  const listDocsByType = await Promise.all(
    LIST_DEFINITIONS.map(async ({ type, collection, scoped }) => {
      const docs = await db
        .collection(collection)
        .find(buildListQuery(baseFilter, scoped), {
          projection: LIST_PROJECTION,
          collation: CI_COLLATION,
        })
        .limit(64)
        .toArray();
      return { type, docs };
    }),
  );

  const mapsByType = {};
  const namesToLoad = [...names];
  const allMatchedEntries = [];
  for (const { type, docs } of listDocsByType) {
    mapsByType[type] = buildEntryIndexMap(docs, type, normalizeNameKey);
    allMatchedEntries.push(...mapsByType[type].entries);
    for (const doc of docs) {
      if (doc?.name) namesToLoad.push(doc.name);
      if (Array.isArray(doc?.allCharacters)) {
        for (const alt of doc.allCharacters) namesToLoad.push(alt);
      }
    }
  }

  const unmatchedNames = names.filter((queriedName) => {
    const key = normalizeNameKey(queriedName);
    return (
      !mapsByType.black.get(key) &&
      !mapsByType.watch.get(key) &&
      !mapsByType.white.get(key) &&
      !mapsByType.trusted.get(key)
    );
  });

  const fallbackMapsByType = {};
  if (unmatchedNames.length > 0) {
    const regexClauses = [];
    for (const unmatched of unmatchedNames) {
      const pattern = buildDiacriticRegexPattern(unmatched);
      if (!pattern) continue;
      const anchoredRegex = { $regex: `^${pattern}$`, $options: 'i' };
      regexClauses.push({ name: anchoredRegex }, { allCharacters: anchoredRegex });
    }

    if (regexClauses.length > 0) {
      const fallbackFilter = { $or: regexClauses };
      const fallbackDocsByType = await Promise.all(
        LIST_DEFINITIONS.map(async ({ type, collection, scoped }) => {
          const docs = await db
            .collection(collection)
            .find(buildListQuery(fallbackFilter, scoped), {
              projection: LIST_PROJECTION,
            })
            .limit(32)
            .toArray();
          return { type, docs };
        }),
      );

      for (const { type, docs } of fallbackDocsByType) {
        fallbackMapsByType[type] = buildEntryIndexMap(docs, type, stripDiacriticsKey);
        allMatchedEntries.push(...fallbackMapsByType[type].entries);
        for (const doc of docs) {
          if (doc?.name) namesToLoad.push(doc.name);
          if (Array.isArray(doc?.allCharacters)) {
            for (const alt of doc.allCharacters) namesToLoad.push(alt);
          }
        }
      }
    }
  }

  const [snapshotMap, evidenceMap] = await Promise.all([
    loadSnapshotMap(db, namesToLoad),
    loadEvidenceMap(db, allMatchedEntries),
  ]);
  const rosterNames = [];
  for (const queriedName of names) {
    const snap = snapshotMap.get(normalizeNameKey(queriedName));
    if (snap?.rosterName) rosterNames.push(snap.rosterName);
  }
  for (const type of ['black', 'watch', 'white', 'trusted']) {
    const fallbackEntries = fallbackMapsByType[type]?.entries || [];
    for (const entry of fallbackEntries) {
      const snap = snapshotMap.get(normalizeNameKey(entry.name));
      if (snap?.rosterName) rosterNames.push(snap.rosterName);
    }
  }
  const rosterMap = await loadRosterSiblings(db, rosterNames, snapshotMap);

  const results = names.map((queriedName) => {
    const key = normalizeNameKey(queriedName);
    const exactMatches = {
      black: mapsByType.black.get(key),
      watch: mapsByType.watch.get(key),
      white: mapsByType.white.get(key),
      trusted: mapsByType.trusted.get(key),
    };
    const hasExactMatch = Boolean(
      exactMatches.black || exactMatches.watch || exactMatches.white || exactMatches.trusted,
    );

    if (hasExactMatch) {
      const entries = {
        black: exactMatches.black?.entry || null,
        watch: exactMatches.watch?.entry || null,
        white: exactMatches.white?.entry || null,
        trusted: exactMatches.trusted?.entry || null,
      };
      const snap = snapshotMap.get(key);
      const fallbackRosterNames = snap?.rosterName
        ? rosterMap.get(normalizeNameKey(snap.rosterName)) || []
        : [];
      return buildCharacterCard({
        displayName: queriedName,
        entries,
        snapshotMap,
        fallbackRosterNames,
        evidenceMap,
      });
    }

    const strippedKey = stripDiacriticsKey(queriedName);
    const fallbackMatches = {
      black: fallbackMapsByType.black?.get(strippedKey) || null,
      watch: fallbackMapsByType.watch?.get(strippedKey) || null,
      white: fallbackMapsByType.white?.get(strippedKey) || null,
      trusted: fallbackMapsByType.trusted?.get(strippedKey) || null,
    };
    const primaryFallbackMatch =
      fallbackMatches.black ||
      fallbackMatches.watch ||
      fallbackMatches.white ||
      fallbackMatches.trusted ||
      null;
    const entries = {
      black: fallbackMatches.black?.entry || null,
      watch: fallbackMatches.watch?.entry || null,
      white: fallbackMatches.white?.entry || null,
      trusted: fallbackMatches.trusted?.entry || null,
    };
    const primaryEntry = entries.black || entries.watch || entries.white || entries.trusted;
    const fallbackMatchedFrom =
      primaryFallbackMatch &&
      primaryEntry &&
      normalizeNameKey(primaryFallbackMatch.matchedName) !== normalizeNameKey(primaryEntry.name)
        ? primaryFallbackMatch.matchedName
        : '';

    const snap =
      snapshotMap.get(key) ||
      (primaryFallbackMatch ? snapshotMap.get(normalizeNameKey(primaryFallbackMatch.matchedName)) : null) ||
      (primaryEntry ? snapshotMap.get(normalizeNameKey(primaryEntry.name)) : null);
    const fallbackRosterNames = snap?.rosterName
      ? rosterMap.get(normalizeNameKey(snap.rosterName)) || []
      : [];

    return buildCharacterCard({
      displayName: queriedName,
      matchedFrom: fallbackMatchedFrom,
      matchedByDiacritic: Boolean(primaryEntry),
      entries,
      snapshotMap,
      fallbackRosterNames,
      evidenceMap,
    });
  });

  results.sort((a, b) => {
    const priorityDiff = (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9);
    if (priorityDiff !== 0) return priorityDiff;
    if (b.itemLevel !== a.itemLevel) return b.itemLevel - a.itemLevel;
    return a.name.localeCompare(b.name);
  });

  const counts = { ...emptyCounts };
  for (const item of results) {
    if (item.status in counts) {
      counts[item.status] += 1;
    }
  }

  return { results, counts };
}

const RECENT_TYPES = new Set(['all', 'black', 'watch', 'white']);

export async function getRecentEntries(db, { type = 'all', limit = 6 } = {}) {
  const normalizedType = RECENT_TYPES.has(type) ? type : 'all';
  const parsedLimit = Number(limit);
  const safeLimit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(20, Math.floor(parsedLimit)))
    : 6;

  const targetLists = LIST_DEFINITIONS.filter(
    (def) => def.type !== 'trusted' && (normalizedType === 'all' || def.type === normalizedType),
  );

  const docsByType = await Promise.all(
    targetLists.map(async ({ type: listType, collection, scoped }) => {
      const pipeline = [
        { $match: buildListQuery({}, scoped) },
        {
          $addFields: {
            lastActivityAt: {
              $max: [
                '$addedAt',
                {
                  $cond: [
                    { $isArray: '$notes' },
                    { $max: '$notes.at' },
                    null,
                  ],
                },
              ],
            },
          },
        },
        { $sort: { lastActivityAt: -1, addedAt: -1 } },
        { $limit: safeLimit },
        { $project: { ...LIST_PROJECTION, lastActivityAt: 1 } },
      ];
      const docs = await db
        .collection(collection)
        .aggregate(pipeline, { batchSize: Math.max(safeLimit, 50) })
        .toArray();
      return { listType, docs };
    }),
  );

  const combined = [];
  for (const { listType, docs } of docsByType) {
    for (const rawDoc of docs) {
      const entry = serializeListEntry(rawDoc, listType);
      if (entry?.name) combined.push(entry);
    }
  }

  combined.sort((a, b) => {
    const aTime = (a.updatedAt || a.addedAt) ? Date.parse(a.updatedAt || a.addedAt) || 0 : 0;
    const bTime = (b.updatedAt || b.addedAt) ? Date.parse(b.updatedAt || b.addedAt) || 0 : 0;
    return bTime - aTime;
  });

  const topEntries = combined.slice(0, safeLimit);
  if (topEntries.length === 0) return [];

  const namesToLoad = [];
  for (const entry of topEntries) {
    namesToLoad.push(entry.name, ...entry.allCharacters);
  }

  const [snapshotMap, evidenceMap] = await Promise.all([
    loadSnapshotMap(db, namesToLoad),
    loadEvidenceMap(db, topEntries),
  ]);

  const rosterNames = [];
  for (const entry of topEntries) {
    if (entry.allCharacters.length <= 1) {
      const snap = snapshotMap.get(normalizeNameKey(entry.name));
      if (snap?.rosterName) rosterNames.push(snap.rosterName);
    }
  }
  const rosterMap = await loadRosterSiblings(db, rosterNames, snapshotMap);

  return topEntries.map((entry) => {
    const snap = snapshotMap.get(normalizeNameKey(entry.name));
    const fallbackRosterNames = snap?.rosterName
      ? rosterMap.get(normalizeNameKey(snap.rosterName)) || []
      : [];
    return buildCharacterCard({
      displayName: entry.name,
      entries: { [entry.listType]: entry },
      snapshotMap,
      fallbackRosterNames,
      evidenceMap,
    });
  });
}
