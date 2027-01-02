import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Search,
  ShieldCheck,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAutoListOverview } from '../auto-list/queries';
import DpsPugPanel from './components/DpsPugPanel';
import EncounterTimelineList from './components/EncounterTimelineList';
import FileWatchHeader from './components/FileWatchHeader';
import LocalSyncKpiBar from './components/LocalSyncKpiBar';
import MemberClearList from './components/MemberClearList';
import SupportPugPanel from './components/SupportPugPanel';
import {
  buildCatalogIndexes,
  getRaidGateForBoss,
  normalizeDifficulty,
} from './diffEngine';
import { buildPugDpsGroups } from './dpsEvaluator';
import { useLocalSyncRuntime } from './LocalSyncRuntimeContext';
import {
  LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY,
  useLoaLogsEntriesLookup,
} from './queries';
import { hasEligibleDpsPreviewRow, queryDpsPugCandidates } from './sqlite/dpsQuery';
import {
  createLatestOnlyRunner,
  fileRevisionKey,
} from './sqlite/fileChangeMonitor';
import { openReadonlySqlite } from './sqlite/sqliteRuntime';
import {
  hasEligibleSupportPreviewRow,
  querySupportBuffCandidates,
} from './sqlite/supportBuffQuery';
import {
  buildPugSupportGroups,
  collectRegisteredCharacterNameSet,
  normalizeNameKey,
} from './supportEvaluator';

const STATUS_PILLS = [
  { id: 'actionable', label: 'Cần xử lý' },
  { id: 'new', label: 'Chỉ mới' },
  { id: 'conflict', label: 'Lệch mode' },
  { id: 'all', label: 'Tất cả' },
];

const VIEW_TABS = [
  { id: 'member', label: 'Theo Member', Icon: Users },
  { id: 'encounter', label: 'Theo Trận Party', Icon: Swords },
  { id: 'support', label: 'Support PUG', Icon: ShieldCheck },
  { id: 'dps', label: 'DPS PUG', Icon: Flame },
];

const AUTO_COLLAPSE_ITEM_THRESHOLD = 15;
const AUTO_COLLAPSE_MIN_MEMBERS = 3;

const DEFAULT_ENDGAME_BOSS_NAMES = [
  'Brelshaza, Ember in the Ashes',
  'Armoche, Sentinel of the Abyss',
  'Abyss Lord Kazeros',
  'Archdemon Kazeros',
  'Death Incarnate Kazeros',
  'Witch of Agony, Serca',
  'Corvus Tul Rak',
  'Archbishop Arcenos',
  'Arcenos, Vanguard of Fanaticism',
  'Belgardin, Arbiter of Death',
  'Phaetus An Kragma',
];

function memberGroupHasAttention(group) {
  return group.items.some(
    (item) =>
      item.status === 'conflict' ||
      item.duplicateNameWarning ||
      Boolean(item.supersededByModeLabel) ||
      (item.status === 'new' && item.isFullClear === false),
  );
}

function isMemberGroupExpanded(group, collapsedMap, autoCollapseSafe) {
  if (collapsedMap.has(group.discordId)) return !collapsedMap.get(group.discordId);
  if (autoCollapseSafe && !memberGroupHasAttention(group)) return false;
  return group.newCount > 0 || group.conflictCount > 0;
}

function isEncounterCardExpanded(enc, collapsedMap) {
  if (collapsedMap.has(enc.id)) return !collapsedMap.get(enc.id);
  return true;
}

export default function LocalSyncPage() {
  const queryClient = useQueryClient();
  const {
    activateRuntime,
    snapshot,
    snapshotLoading,
    snapshotError,
    snapshotErrObj,
    refetchSnapshot,
    weekStartMs,
    selectedFile,
    fileHandle,
    revision,
    pendingRestore,
    isWatching,
    isScanning,
    observerActive,
    lastScanAt,
    sourceTable,
    truncated,
    scanError,
    rawRows,
    fileSessionSeq,
    view,
    selectedKeys,
    selectionStats,
    autoApplyEnabled,
    autoScheduled,
    autoEligibleCount,
    isApplying,
    sessionHistory,
    clearSessionHistory,
    handleFileSelected,
    handlePickFileFsa,
    handleReconnectSaved,
    handleRescan,
    handleDisconnect,
    handleToggleWatch,
    handleToggleAutoApply,
    handleToggleKey,
    handleSelectMemberNew,
    handleClearMember,
    handleSelectAllNew,
    handleClearAllSelection,
    handleApplySelected,
  } = useLocalSyncRuntime();

  const { data: autoListRes } = useAutoListOverview();
  const whitelistConfig = autoListRes?.data?.whitelistConfig || null;
  const blacklistConfig = autoListRes?.data?.blacklistConfig || null;

  // Activate background Local Sync runtime on first visit to /admin/local-sync
  useEffect(() => {
    activateRuntime();
  }, [activateRuntime]);

  // Page-local View & Filter state
  const [activeTab, setActiveTab] = useState('member');
  const [statusFilter, setStatusFilter] = useState('actionable');
  const [raidFilter, setRaidFilter] = useState('');
  const [raidPopoverOpen, setRaidPopoverOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [coRaidOnly, setCoRaidOnly] = useState(false);
  const [memberCollapsedMap, setMemberCollapsedMap] = useState(() => new Map());
  const [partyCollapsedMap, setPartyCollapsedMap] = useState(() => new Map());
  const [hidePugs, setHidePugs] = useState(true);

  // Lazy PUG Support buff extraction state (runs only when tab "Support PUG" is opened)
  const [supportCandidates, setSupportCandidates] = useState([]);
  const [isSupportScanning, setIsSupportScanning] = useState(false);
  const [supportScanError, setSupportScanError] = useState('');
  const [supportUnsupportedReason, setSupportUnsupportedReason] = useState('');
  const [supportHasEligible, setSupportHasEligible] = useState(false);

  // Lazy PUG DPS extraction state (runs only when tab "DPS PUG" is opened)
  const [dpsCandidates, setDpsCandidates] = useState([]);
  const [isDpsScanning, setIsDpsScanning] = useState(false);
  const [dpsScanError, setDpsScanError] = useState('');
  const [dpsUnsupportedReason, setDpsUnsupportedReason] = useState('');
  const [dpsHasEligible, setDpsHasEligible] = useState(false);
  const [dpsHasNdpsColumn, setDpsHasNdpsColumn] = useState(true);

  const isMountedRef = useRef(true);
  const fileRef = useRef(selectedFile);
  const bossNamesRef = useRef(DEFAULT_ENDGAME_BOSS_NAMES);
  const catalogRef = useRef(snapshot?.catalog || null);
  const lastSupportScanKeyRef = useRef('');
  const lastDpsScanKeyRef = useRef('');
  const statusPillRefs = useRef([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      supportScanRunnerRef.current?.invalidate();
      dpsScanRunnerRef.current?.invalidate();
    };
  }, []);

  useEffect(() => {
    fileRef.current = selectedFile;
  }, [selectedFile]);

  useEffect(() => {
    catalogRef.current = snapshot?.catalog || null;
  }, [snapshot?.catalog]);

  useEffect(() => {
    const pairs = snapshot?.catalog?.bossToRaidGate;
    if (Array.isArray(pairs) && pairs.length > 0) {
      bossNamesRef.current = pairs.map(([boss]) => boss).filter(Boolean);
    }
  }, [snapshot?.catalog?.bossToRaidGate]);

  // Reset page-local PUG caches & accordion states whenever a new file is selected or disconnected
  useEffect(() => {
    setMemberCollapsedMap(new Map());
    setPartyCollapsedMap(new Map());
    supportScanRunnerRef.current?.invalidate();
    lastSupportScanKeyRef.current = '';
    setSupportCandidates([]);
    setSupportScanError('');
    setSupportUnsupportedReason('');
    setSupportHasEligible(false);
    setIsSupportScanning(false);
    dpsScanRunnerRef.current?.invalidate();
    lastDpsScanKeyRef.current = '';
    setDpsCandidates([]);
    setDpsScanError('');
    setDpsUnsupportedReason('');
    setDpsHasEligible(false);
    setDpsHasNdpsColumn(true);
    setIsDpsScanning(false);
  }, [fileSessionSeq]);

  const supportScanRunnerRef = useRef(null);
  if (!supportScanRunnerRef.current) {
    supportScanRunnerRef.current = createLatestOnlyRunner(async ({ file, weekFloor }, context) => {
      const checkSuperseded = () => {
        if (context?.signal?.aborted || !context.isCurrent() || !isMountedRef.current) {
          const err = new Error('support scan superseded');
          err.name = 'AbortError';
          throw err;
        }
      };

      checkSuperseded();
      const indexes = buildCatalogIndexes(catalogRef.current || {});
      const resolveRaidGate = (boss, difficulty) => {
        const gateInfo = getRaidGateForBoss(boss, indexes);
        if (!gateInfo) return null;
        const modeKey = normalizeDifficulty(difficulty, indexes);
        if (!modeKey) return null;
        return { raidKey: gateInfo.raidKey, difficulty: modeKey, gate: gateInfo.gate };
      };

      return openReadonlySqlite(
        file,
        (sqlite3, db) =>
          querySupportBuffCandidates(sqlite3, db, {
            weekStartMs: weekFloor,
            resolveRaidGate,
            checkSuperseded,
          }),
        { checkSuperseded },
      );
    });
  }

  const runSupportScan = useCallback(
    async ({ force = false } = {}) => {
      const file = fileRef.current;
      if (!file || !revision?.sqlite || !isMountedRef.current) return;

      const scanKey = `${file.name}:${fileRevisionKey(revision)}:${weekStartMs}:${rawRows.length}:${lastScanAt || 0}`;
      if (!force && lastSupportScanKeyRef.current === scanKey) return;

      const hasEligible = hasEligibleSupportPreviewRow(rawRows, snapshot?.catalog);
      if (lastScanAt !== null && !hasEligible) {
        lastSupportScanKeyRef.current = scanKey;
        setSupportHasEligible(false);
        setSupportCandidates([]);
        setSupportScanError('');
        setSupportUnsupportedReason('');
        return;
      }

      setIsSupportScanning(true);
      setSupportScanError('');
      setSupportUnsupportedReason('');
      setSupportHasEligible(true);
      try {
        const outcome = await supportScanRunnerRef.current.request({
          file,
          weekFloor: weekStartMs,
        });
        if (!isMountedRef.current || outcome?.status !== 'completed') return;
        const res = outcome.result;
        lastSupportScanKeyRef.current = scanKey;
        if (res?.supported === false) {
          setSupportCandidates([]);
          setSupportUnsupportedReason(res.reason || 'unsupported_schema');
        } else {
          setSupportCandidates(Array.isArray(res?.candidates) ? res.candidates : []);
        }
      } catch (err) {
        if (err?.name === 'AbortError' || !isMountedRef.current) return;
        console.error('[admin/local-sync] support buff scan failed:', err);
        setSupportScanError(err?.message || 'Lỗi khi giải nén buff Support.');
      } finally {
        if (isMountedRef.current && supportScanRunnerRef.current?.isIdle()) {
          setIsSupportScanning(false);
        }
      }
    },
    [lastScanAt, rawRows, revision, snapshot?.catalog, weekStartMs],
  );

  const dpsScanRunnerRef = useRef(null);
  if (!dpsScanRunnerRef.current) {
    dpsScanRunnerRef.current = createLatestOnlyRunner(async ({ file, weekFloor }, context) => {
      const checkSuperseded = () => {
        if (context?.signal?.aborted || !context.isCurrent() || !isMountedRef.current) {
          const err = new Error('dps scan superseded');
          err.name = 'AbortError';
          throw err;
        }
      };

      checkSuperseded();
      const indexes = buildCatalogIndexes(catalogRef.current || {});
      const resolveRaidGate = (boss, difficulty) => {
        const gateInfo = getRaidGateForBoss(boss, indexes);
        if (!gateInfo) return null;
        const modeKey = normalizeDifficulty(difficulty, indexes);
        if (!modeKey) return null;
        return { raidKey: gateInfo.raidKey, difficulty: modeKey, gate: gateInfo.gate };
      };

      return openReadonlySqlite(
        file,
        (sqlite3, db) =>
          queryDpsPugCandidates(sqlite3, db, {
            weekStartMs: weekFloor,
            bossNames: bossNamesRef.current,
            resolveRaidGate,
            checkSuperseded,
          }),
        { checkSuperseded },
      );
    });
  }

  const runDpsScan = useCallback(
    async ({ force = false } = {}) => {
      const file = fileRef.current;
      if (!file || !revision?.sqlite || !isMountedRef.current) return;

      const scanKey = `${file.name}:${fileRevisionKey(revision)}:${weekStartMs}:${rawRows.length}:${lastScanAt || 0}`;
      if (!force && lastDpsScanKeyRef.current === scanKey) return;

      const hasEligible = hasEligibleDpsPreviewRow(rawRows, snapshot?.catalog);
      if (lastScanAt !== null && !hasEligible) {
        lastDpsScanKeyRef.current = scanKey;
        setDpsHasEligible(false);
        setDpsCandidates([]);
        setDpsScanError('');
        setDpsUnsupportedReason('');
        return;
      }

      setIsDpsScanning(true);
      setDpsScanError('');
      setDpsUnsupportedReason('');
      setDpsHasEligible(true);
      try {
        const outcome = await dpsScanRunnerRef.current.request({
          file,
          weekFloor: weekStartMs,
        });
        if (!isMountedRef.current || outcome?.status !== 'completed') return;
        const res = outcome.result;
        lastDpsScanKeyRef.current = scanKey;
        if (res?.supported === false) {
          setDpsCandidates([]);
          setDpsUnsupportedReason(res.reason || 'unsupported_schema');
        } else {
          setDpsHasNdpsColumn(res?.hasNdps !== false);
          setDpsCandidates(Array.isArray(res?.candidates) ? res.candidates : []);
        }
      } catch (err) {
        if (err?.name === 'AbortError' || !isMountedRef.current) return;
        console.error('[admin/local-sync] dps scan failed:', err);
        setDpsScanError(err?.message || 'Lỗi khi đọc chỉ số DPS.');
      } finally {
        if (isMountedRef.current && dpsScanRunnerRef.current?.isIdle()) {
          setIsDpsScanning(false);
        }
      }
    },
    [lastScanAt, rawRows, revision, snapshot?.catalog, weekStartMs],
  );

  // Trigger lazy PUG Support buff extraction only when Tab 3 is active
  useEffect(() => {
    if (activeTab !== 'support' || !selectedFile || !revision?.sqlite || isScanning) return;
    if (!snapshot?.catalog) return;
    void runSupportScan();
  }, [activeTab, isScanning, revision, runSupportScan, selectedFile, snapshot?.catalog]);

  // Trigger lazy PUG DPS extraction only when Tab 4 is active
  useEffect(() => {
    if (activeTab !== 'dps' || !selectedFile || !revision?.sqlite || isScanning) return;
    if (!snapshot?.catalog) return;
    void runDpsScan();
  }, [activeTab, isScanning, revision, runDpsScan, selectedFile, snapshot?.catalog]);

  const registeredCharNameSet = useMemo(
    () => collectRegisteredCharacterNameSet(snapshot),
    [snapshot],
  );

  const pugSupportLookupNames = useMemo(() => {
    if (supportCandidates.length === 0) return [];
    const seen = new Set();
    const out = [];
    for (const c of supportCandidates) {
      const name = String(c?.support?.name || '').trim();
      const key = normalizeNameKey(name);
      if (!key || seen.has(key) || registeredCharNameSet.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }, [registeredCharNameSet, supportCandidates]);

  const pugDpsLookupNames = useMemo(() => {
    if (dpsCandidates.length === 0) return [];
    const seen = new Set();
    const out = [];
    for (const c of dpsCandidates) {
      const name = String(c?.player?.name || '').trim();
      const key = normalizeNameKey(name);
      if (!key || seen.has(key) || registeredCharNameSet.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }, [dpsCandidates, registeredCharNameSet]);

  const {
    data: supportLookupRes,
    isFetching: supportLookupFetching,
  } = useLoaLogsEntriesLookup(activeTab === 'support' ? pugSupportLookupNames : []);

  const {
    data: dpsLookupRes,
    isFetching: dpsLookupFetching,
  } = useLoaLogsEntriesLookup(activeTab === 'dps' ? pugDpsLookupNames : []);

  const pugSupportView = useMemo(
    () =>
      buildPugSupportGroups({
        candidates: supportCandidates,
        snapshot,
        whitelistConfig,
        blacklistConfig,
        existingByName: supportLookupRes?.data?.byName || {},
      }),
    [blacklistConfig, snapshot, supportCandidates, supportLookupRes?.data?.byName, whitelistConfig],
  );

  const pugDpsView = useMemo(
    () =>
      buildPugDpsGroups({
        candidates: dpsCandidates,
        snapshot,
        existingByName: dpsLookupRes?.data?.byName || {},
      }),
    [dpsCandidates, dpsLookupRes?.data?.byName, snapshot],
  );

  const filteredPugDps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = pugDpsView.groups.filter((g) => {
      if (raidFilter && g.raidKey !== raidFilter) return false;
      if (q) {
        const haystack = [g.playerName, g.className, g.spec, g.raidLabel].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    const summary = {
      total: groups.length,
      unlisted: 0,
      listed: 0,
      fullClear: 0,
      partial: 0,
      skippedGuildCount: pugDpsView.summary.skippedGuildCount,
    };
    for (const g of groups) {
      if (g.existing) summary.listed += 1;
      else summary.unlisted += 1;
      if (g.isFullClear) summary.fullClear += 1;
      else summary.partial += 1;
    }
    return { groups, summary };
  }, [pugDpsView, raidFilter, searchQuery]);

  const filteredPugSupport = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = pugSupportView.groups.filter((g) => {
      if (raidFilter && g.raidKey !== raidFilter) return false;
      if (q) {
        const haystack = [g.supportName, g.className, g.spec, g.raidLabel].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    const summary = {
      total: groups.length,
      actionable: 0,
      whitelist: 0,
      near: 0,
      blacklist: 0,
      partial: 0,
      neutral: 0,
      listed: 0,
      skippedGuildCount: pugSupportView.summary.skippedGuildCount,
    };
    for (const g of groups) {
      if (g.isActionable) summary.actionable += 1;
      if (g.existing) summary.listed += 1;
      if (g.verdict === 'whitelist') summary.whitelist += 1;
      else if (g.verdict === 'near') summary.near += 1;
      else if (g.verdict === 'blacklist') summary.blacklist += 1;
      else if (g.verdict === 'partial') summary.partial += 1;
      else summary.neutral += 1;
    }
    return { groups, summary };
  }, [pugSupportView, raidFilter, searchQuery]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const pendingNew = selectedFile ? view.summary.newCount : 0;
    document.title =
      pendingNew > 0
        ? `(${pendingNew}) Local Log Sync · LA Admin`
        : 'Local Log Sync · LA Admin';
  }, [selectedFile, view.summary.newCount]);

  // Raid filter options from catalog
  const raidOptions = useMemo(() => {
    const catalog = snapshot?.catalog;
    if (!catalog?.raidOrder) return [];
    return catalog.raidOrder.map((raidKey) => ({
      raidKey,
      label: catalog.raids?.[raidKey]?.label || raidKey,
    }));
  }, [snapshot?.catalog]);

  // Filter Member Groups (Tab 1)
  const filteredMemberGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return view.memberGroups
      .map((group) => {
        const items = group.items.filter((item) => {
          if (statusFilter === 'actionable' && item.status !== 'new' && item.status !== 'conflict') {
            return false;
          }
          if (statusFilter === 'new' && item.status !== 'new') return false;
          if (statusFilter === 'conflict' && item.status !== 'conflict') return false;
          if (raidFilter && item.raidKey !== raidFilter) return false;
          if (coRaidOnly && !item.isCoRaid) return false;
          if (q) {
            const haystack = [
              group.displayName,
              group.username,
              item.characterName,
              item.raidLabel,
              item.modeLabel,
              item.sourceCharName,
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
        if (items.length === 0) return null;
        return { ...group, items };
      })
      .filter(Boolean);
  }, [coRaidOnly, raidFilter, searchQuery, statusFilter, view.memberGroups]);

  // Filter Encounters (Tab 2)
  const filteredEncounters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return view.encounters.filter((enc) => {
      if (raidFilter && enc.raidKey !== raidFilter) return false;
      if (coRaidOnly && !enc.hasCoRaidManaged) return false;
      if (statusFilter === 'actionable' && enc.actionableCount === 0) return false;
      if (statusFilter === 'new' && enc.newCount === 0) return false;
      if (statusFilter === 'conflict' && enc.conflictCount === 0) return false;
      if (q) {
        const haystack = [
          enc.boss,
          enc.raidLabel,
          enc.modeLabel,
          enc.localCharName,
          ...enc.participants.map((p) => `${p.charName} ${p.memberDisplayName || ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [coRaidOnly, raidFilter, searchQuery, statusFilter, view.encounters]);

  const visibleActionableItemCount = useMemo(() => {
    let count = 0;
    for (const group of filteredMemberGroups) {
      for (const item of group.items) {
        if (item.status === 'new' || item.status === 'conflict') count += 1;
      }
    }
    return count;
  }, [filteredMemberGroups]);

  const autoCollapseSafe =
    filteredMemberGroups.length >= AUTO_COLLAPSE_MIN_MEMBERS &&
    visibleActionableItemCount > AUTO_COLLAPSE_ITEM_THRESHOLD;

  const allMembersCollapsed = useMemo(
    () =>
      filteredMemberGroups.length > 0 &&
      filteredMemberGroups.every(
        (group) => !isMemberGroupExpanded(group, memberCollapsedMap, autoCollapseSafe),
      ),
    [autoCollapseSafe, filteredMemberGroups, memberCollapsedMap],
  );

  const allPartiesCollapsed = useMemo(
    () =>
      filteredEncounters.length > 0 &&
      filteredEncounters.every((enc) => !isEncounterCardExpanded(enc, partyCollapsedMap)),
    [filteredEncounters, partyCollapsedMap],
  );

  const handleToggleMemberExpand = useCallback((discordId, currentlyExpanded) => {
    setMemberCollapsedMap((prev) => {
      const next = new Map(prev);
      next.set(discordId, currentlyExpanded);
      return next;
    });
  }, []);

  const handleToggleAllMembers = useCallback(() => {
    const collapseTarget = !allMembersCollapsed;
    setMemberCollapsedMap((prev) => {
      const next = new Map(prev);
      for (const group of filteredMemberGroups) {
        next.set(group.discordId, collapseTarget);
      }
      return next;
    });
  }, [allMembersCollapsed, filteredMemberGroups]);

  const handleTogglePartyExpand = useCallback((encounterId, currentlyExpanded) => {
    setPartyCollapsedMap((prev) => {
      const next = new Map(prev);
      next.set(encounterId, currentlyExpanded);
      return next;
    });
  }, []);

  const handleToggleAllParties = useCallback(() => {
    const collapseTarget = !allPartiesCollapsed;
    setPartyCollapsedMap((prev) => {
      const next = new Map(prev);
      for (const enc of filteredEncounters) {
        next.set(enc.id, collapseTarget);
      }
      return next;
    });
  }, [allPartiesCollapsed, filteredEncounters]);

  const selectedRaidLabel =
    raidOptions.find((r) => r.raidKey === raidFilter)?.label || 'Tất cả Raid';

  const totalCounts = useMemo(
    () => ({
      all: view.itemsByKey.size,
      actionable: view.summary.newCount + view.summary.conflictCount,
      new: view.summary.newCount,
      conflict: view.summary.conflictCount,
      synced: view.summary.syncedCount,
      encounters: view.summary.encounterCount,
      actionableEncounters: view.encounters.filter((e) => e.actionableCount > 0).length,
      newEncounters: view.encounters.filter((e) => e.newCount > 0).length,
      conflictEncounters: view.encounters.filter((e) => e.conflictCount > 0).length,
    }),
    [view.encounters, view.itemsByKey.size, view.summary],
  );

  const hasExtraFilters = Boolean(raidFilter || coRaidOnly || searchQuery.trim());

  const handleResetFilters = useCallback(() => {
    setStatusFilter('all');
    setRaidFilter('');
    setCoRaidOnly(false);
    setSearchQuery('');
  }, []);

  const handleStatusPillKeyDown = (e, currentId) => {
    const idx = STATUS_PILLS.findIndex((p) => p.id === currentId);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (idx + 1) % STATUS_PILLS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (idx - 1 + STATUS_PILLS.length) % STATUS_PILLS.length;
    }
    if (nextIdx >= 0) {
      setStatusFilter(STATUS_PILLS[nextIdx].id);
      statusPillRefs.current[nextIdx]?.focus();
    }
  };

  const isPugTab = activeTab === 'support' || activeTab === 'dps';

  const getTabCount = (id) => {
    if (id === 'member') return filteredMemberGroups.length;
    if (id === 'encounter') return filteredEncounters.length;
    if (id === 'dps') {
      if (filteredPugDps.summary.unlisted > 0) return filteredPugDps.summary.unlisted;
      return filteredPugDps.summary.total;
    }
    if (filteredPugSupport.summary.actionable > 0) return filteredPugSupport.summary.actionable;
    return filteredPugSupport.summary.total;
  };

  const getStatusPillCount = (id) => {
    if (activeTab === 'encounter') {
      if (id === 'actionable') return totalCounts.actionableEncounters;
      if (id === 'new') return totalCounts.newEncounters;
      if (id === 'conflict') return totalCounts.conflictEncounters;
      return totalCounts.encounters;
    }
    if (id === 'actionable') return totalCounts.actionable;
    if (id === 'new') return totalCounts.new;
    if (id === 'conflict') return totalCounts.conflict;
    return totalCounts.all;
  };

  const unselectedSafeNewCount = useMemo(() => {
    let count = 0;
    for (const item of view.itemsByKey.values()) {
      if (item.status === 'new' && item.defaultSelected && !selectedKeys.has(item.clientKey)) {
        count += 1;
      }
    }
    return count;
  }, [selectedKeys, view.itemsByKey]);

  const showStickyBar = selectionStats.total > 0 || view.summary.newCount > 0;

  return (
    <div className="space-y-4 pb-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Local Log Sync</h1>
        <p className="mt-0.5 text-xs text-zinc-400">
          Live Watch <span className="font-mono">encounters.db</span> trên trình duyệt, chạy ngầm xuyên trang Admin khi bật Tự động ghi.
        </p>
      </div>

      {snapshotError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div className="flex-1">
            <p className="font-semibold">Không thể tải danh sách roster từ server</p>
            <p className="mt-0.5 opacity-80">{snapshotErrObj?.message || 'Vui lòng thử lại.'}</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => refetchSnapshot()}
            className="h-7 border-red-500/40 bg-transparent text-xs text-red-200 hover:bg-red-500/20"
          >
            Thử lại
          </Button>
        </div>
      )}

      <FileWatchHeader
        file={selectedFile}
        fileHandle={fileHandle}
        revision={revision}
        isWatching={isWatching}
        isScanning={isScanning || snapshotLoading}
        autoApplyEnabled={autoApplyEnabled}
        isAutoApplying={isApplying && autoApplyEnabled}
        sessionHistory={sessionHistory}
        onClearHistory={clearSessionHistory}
        observerActive={observerActive}
        lastScanAt={lastScanAt}
        pendingRestore={pendingRestore}
        sourceTable={sourceTable}
        truncated={truncated}
        errorText={scanError}
        onPickFile={handlePickFileFsa}
        onFileSelected={handleFileSelected}
        onReconnectSaved={handleReconnectSaved}
        onToggleWatch={handleToggleWatch}
        onToggleAutoApply={handleToggleAutoApply}
        onRescan={handleRescan}
        onDisconnect={handleDisconnect}
      />

      {selectedFile && (
        <>
          <LocalSyncKpiBar
            summary={view.summary}
            activeTab={activeTab}
            statusFilter={statusFilter}
            onSelectKpi={({ tab, status }) => {
              if (tab) setActiveTab(tab);
              if (status) setStatusFilter(status);
            }}
          />

          {/* Sticky Filter & Tab Bar */}
          <div className="sticky top-14 z-20 rounded-xl border border-white/10 admin-glass p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* View Tabs */}
                <div
                  role="tablist"
                  aria-label="Chế độ xem Local Sync"
                  className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/75 p-0.5"
                >
                  {VIEW_TABS.map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(id)}
                        className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                          active
                            ? 'bg-zinc-800 text-white shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{label}</span>
                        <span className="font-mono text-[10px] tabular-nums opacity-70">
                          {getTabCount(id)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!isPugTab && (
                  <>
                    <div aria-hidden="true" className="hidden h-5 border-l border-white/10 sm:block" />

                    {/* Status Filter Pills */}
                    <div
                      role="radiogroup"
                      aria-label="Lọc theo trạng thái"
                      className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/75 p-0.5"
                    >
                      {STATUS_PILLS.map((pill, idx) => {
                        const active = statusFilter === pill.id;
                        return (
                          <button
                            key={pill.id}
                            ref={(el) => {
                              statusPillRefs.current[idx] = el;
                            }}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            tabIndex={active ? 0 : -1}
                            onClick={() => setStatusFilter(pill.id)}
                            onKeyDown={(e) => handleStatusPillKeyDown(e, pill.id)}
                            className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition ${
                              active
                                ? 'bg-violet-600/25 text-violet-100 ring-1 ring-violet-500/40'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            <span>{pill.label}</span>
                            <span className="font-mono text-[10px] tabular-nums opacity-75">
                              {getStatusPillCount(pill.id)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Raid Popover Filter */}
                <Popover open={raidPopoverOpen} onOpenChange={setRaidPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
                    >
                      <Swords className="h-3.5 w-3.5 text-zinc-400" />
                      <span>{selectedRaidLabel}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    className="w-48 border-zinc-800 bg-[#111114] p-1.5 text-zinc-100"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRaidFilter('');
                        setRaidPopoverOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                        !raidFilter ? 'bg-violet-500/15 text-violet-100' : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span>Tất cả Raid</span>
                      {!raidFilter && <Check className="h-3.5 w-3.5 text-violet-400" />}
                    </button>
                    {raidOptions.map((opt) => (
                      <button
                        key={opt.raidKey}
                        type="button"
                        onClick={() => {
                          setRaidFilter(opt.raidKey);
                          setRaidPopoverOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                          raidFilter === opt.raidKey
                            ? 'bg-violet-500/15 text-violet-100'
                            : 'text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {raidFilter === opt.raidKey && (
                          <Check className="h-3.5 w-3.5 text-violet-400" />
                        )}
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>

                {!isPugTab && (
                  <button
                    type="button"
                    aria-pressed={coRaidOnly}
                    onClick={() => setCoRaidOnly((prev) => !prev)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                      coRaidOnly
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                        : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Đi cùng member</span>
                  </button>
                )}

                {activeTab === 'encounter' && (
                  <button
                    type="button"
                    aria-pressed={hidePugs}
                    aria-label={
                      hidePugs
                        ? 'Đang ẩn người chơi PUG — bấm để hiện'
                        : 'Ẩn người chơi PUG'
                    }
                    title={
                      hidePugs
                        ? 'Đang ẩn người chơi PUG — bấm để hiện'
                        : 'Ẩn người chơi PUG'
                    }
                    onClick={() => setHidePugs((prev) => !prev)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                      hidePugs
                        ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                        : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {hidePugs ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span className="hidden md:inline">Ẩn PUG</span>
                  </button>
                )}

                {((activeTab === 'member' && filteredMemberGroups.length > 1) ||
                  (activeTab === 'encounter' && filteredEncounters.length > 1)) && (() => {
                  const allCollapsed =
                    activeTab === 'member' ? allMembersCollapsed : allPartiesCollapsed;
                  const label = allCollapsed ? 'Mở hết' : 'Thu gọn hết';
                  return (
                    <button
                      type="button"
                      aria-label={label}
                      title={label}
                      onClick={
                        activeTab === 'member' ? handleToggleAllMembers : handleToggleAllParties
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900/80 px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                    >
                      {allCollapsed ? (
                        <ChevronsUpDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronsDownUp className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden md:inline">{label}</span>
                    </button>
                  );
                })()}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      activeTab === 'support'
                        ? 'Tìm support, class, raid...'
                        : activeTab === 'dps'
                          ? 'Tìm DPS, class, spec, raid...'
                          : 'Tìm member, char, boss...'
                    }
                    className="h-9 w-44 rounded-lg border-white/10 bg-zinc-950/75 pl-8 pr-7 text-xs text-white placeholder-zinc-500 sm:w-52"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa tìm kiếm"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {activeTab === 'member' ? (
            <MemberClearList
              memberGroups={filteredMemberGroups}
              selectedKeys={selectedKeys}
              onToggleKey={handleToggleKey}
              onSelectMemberNew={handleSelectMemberNew}
              onClearMember={handleClearMember}
              collapsedMap={memberCollapsedMap}
              autoCollapseSafe={autoCollapseSafe}
              onToggleExpand={handleToggleMemberExpand}
              totalCounts={totalCounts}
              statusFilter={statusFilter}
              hasExtraFilters={hasExtraFilters}
              onShowAll={() => setStatusFilter('all')}
              onResetFilters={handleResetFilters}
            />
          ) : activeTab === 'encounter' ? (
            <EncounterTimelineList
              encounters={filteredEncounters}
              itemsByKey={view.itemsByKey}
              selectedKeys={selectedKeys}
              onToggleKey={handleToggleKey}
              onSelectEncounterNew={handleSelectMemberNew}
              onClearEncounter={handleClearMember}
              hidePugs={hidePugs}
              onToggleHidePugs={() => setHidePugs((prev) => !prev)}
              collapsedMap={partyCollapsedMap}
              onToggleExpand={handleTogglePartyExpand}
              totalCounts={totalCounts}
              statusFilter={statusFilter}
              hasExtraFilters={hasExtraFilters}
              onShowAll={() => setStatusFilter('all')}
              onResetFilters={handleResetFilters}
            />
          ) : activeTab === 'support' ? (
            <SupportPugPanel
              groups={filteredPugSupport.groups}
              summary={filteredPugSupport.summary}
              isScanning={isSupportScanning}
              scanError={supportScanError}
              unsupportedReason={supportUnsupportedReason}
              hasEligibleEncounters={supportHasEligible}
              whitelistConfig={whitelistConfig}
              blacklistConfig={blacklistConfig}
              lookupLoading={supportLookupFetching}
              onRescan={() => void runSupportScan({ force: true })}
              onEntryCreated={() => {
                queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY });
              }}
            />
          ) : (
            <DpsPugPanel
              groups={filteredPugDps.groups}
              summary={filteredPugDps.summary}
              isScanning={isDpsScanning}
              scanError={dpsScanError}
              unsupportedReason={dpsUnsupportedReason}
              hasEligibleEncounters={dpsHasEligible}
              hasNdpsColumn={dpsHasNdpsColumn}
              lookupLoading={dpsLookupFetching}
              onRescan={() => void runDpsScan({ force: true })}
              onEntryCreated={() => {
                queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY });
              }}
            />
          )}

          {/* Sticky Floating Apply Footer */}
          {!isPugTab && showStickyBar && (
            <div className="sticky bottom-4 z-30 mx-auto max-w-4xl">
              <div
                data-has-selection={selectionStats.total > 0 ? 'true' : 'false'}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 admin-glass admin-sync-dock px-4 py-2.5"
              >
                <div className="min-w-0 text-xs tabular-nums text-zinc-200">
                  {selectionStats.total > 0 ? (
                    <p>
                      Đã chọn <strong className="text-white">{selectionStats.total}</strong> clear (
                      <span className="text-emerald-400">{selectionStats.newCount} mới</span>
                      {selectionStats.overwriteCount > 0 && (
                        <>
                          {' · '}
                          <span className="text-amber-400">
                            {selectionStats.overwriteCount} ghi đè mode
                          </span>
                        </>
                      )}
                      {' · '}
                      <span className="text-violet-300">{selectionStats.memberCount} member</span>)
                      {autoApplyEnabled && autoEligibleCount > 0 && (
                        <span className="ml-1.5 font-medium text-emerald-300">
                          {isApplying
                            ? '· Đang tự động ghi...'
                            : autoScheduled
                              ? '· Tự động ghi sau 2 giây...'
                              : ''}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-zinc-400">
                      Còn <strong className="text-emerald-400">{view.summary.newCount}</strong> clear mới chưa chọn ghi.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {unselectedSafeNewCount > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAllNew}
                      className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-emerald-300 hover:bg-zinc-800"
                    >
                      Chọn tất cả mới ({unselectedSafeNewCount})
                    </Button>
                  )}
                  {selectionStats.total > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearAllSelection}
                      className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800"
                    >
                      Bỏ chọn
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={selectionStats.total === 0 || isApplying}
                    onClick={handleApplySelected}
                    className={`h-8 gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white ${
                      selectionStats.overwriteCount > 0
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    {isApplying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Ghi vào DB ({selectionStats.total})
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
