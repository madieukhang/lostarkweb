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
import { useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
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
  computeAdminLocalSyncView,
  computeWeeklyResetStartMs,
  getRaidGateForBoss,
  normalizeDifficulty,
} from './diffEngine';
import { buildPugDpsGroups } from './dpsEvaluator';
import {
  LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY,
  useLoaLogsEntriesLookup,
  useLocalSyncApplyMutation,
  useLocalSyncSnapshot,
} from './queries';
import { hasEligibleDpsPreviewRow, queryDpsPugCandidates } from './sqlite/dpsQuery';
import { runWeeklyEncounterQuery } from './sqlite/encounterQuery';
import {
  createFileChangeMonitor,
  createLatestOnlyRunner,
  fileRevisionKey,
  readFileHandleSnapshot,
  readFileRevision,
  sameFileRevision,
} from './sqlite/fileChangeMonitor';
import { clearHandle, saveHandle, tryRestoreForUser } from './sqlite/filePersistence';
import { openReadonlySqlite, warmupSqliteRuntime } from './sqlite/sqliteRuntime';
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

const APPLY_BATCH_CHUNK_SIZE = 100;
const AUTO_APPLY_DEBOUNCE_MS = 2_000;
const MAX_SESSION_HISTORY = 60;
const AUTO_COLLAPSE_ITEM_THRESHOLD = 15;
const AUTO_COLLAPSE_MIN_MEMBERS = 3;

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

function makeAutoSuppressionKey(clientKey, gate) {
  return `${clientKey}:${gate || ''}`;
}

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

const PROBLEM_MESSAGES = {
  NOT_LOA_LOGS: 'File này không có bảng encounter_preview hoặc encounter của LOA Logs.',
  SCHEMA_UNSUPPORTED: 'Cấu trúc bảng SQLite trong file này chưa được hỗ trợ.',
};

export default function LocalSyncPage() {
  const outletContext = useOutletContext();
  const managerDiscordId =
    outletContext?.manager?.sub || outletContext?.manager?.discordId || '';

  const queryClient = useQueryClient();
  const {
    data: snapshotRes,
    isLoading: snapshotLoading,
    isFetching: snapshotFetching,
    isError: snapshotError,
    error: snapshotErrObj,
    refetch: refetchSnapshot,
  } = useLocalSyncSnapshot();
  const { data: autoListRes } = useAutoListOverview();
  const { mutateAsync: applyBatchAsync, isPending: isApplying } = useLocalSyncApplyMutation();

  const snapshot = snapshotRes?.data || null;
  const whitelistConfig = autoListRes?.data?.whitelistConfig || null;
  const blacklistConfig = autoListRes?.data?.blacklistConfig || null;
  const resetKey = snapshotRes?.meta?.resetKey || '';
  const weekStartMs = snapshotRes?.meta?.weekStartMs || computeWeeklyResetStartMs();

  // File & Live Watch state
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileHandle, setFileHandle] = useState(null);
  const [revision, setRevision] = useState(null);
  const [pendingRestore, setPendingRestore] = useState(null);
  const [isWatching, setIsWatching] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [observerActive, setObserverActive] = useState(false);
  const [lastScanAt, setLastScanAt] = useState(null);
  const [sourceTable, setSourceTable] = useState('');
  const [truncated, setTruncated] = useState(false);
  const [scanError, setScanError] = useState('');
  const [rawRows, setRawRows] = useState([]);

  // View & Filter state
  const [activeTab, setActiveTab] = useState('member');
  const [statusFilter, setStatusFilter] = useState('actionable');
  const [raidFilter, setRaidFilter] = useState('');
  const [raidPopoverOpen, setRaidPopoverOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [coRaidOnly, setCoRaidOnly] = useState(false);
  const [memberCollapsedMap, setMemberCollapsedMap] = useState(() => new Map());
  const [partyCollapsedMap, setPartyCollapsedMap] = useState(() => new Map());
  const [hidePugs, setHidePugs] = useState(true);

  // Non-destructive manual overrides so Live Watch refreshes auto-pick newly
  // arriving defaultSelected=true clears without resetting Admin's manual toggles.
  const [userUncheckedNewKeys, setUserUncheckedNewKeys] = useState(() => new Set());
  const [userCheckedOverrideKeys, setUserCheckedOverrideKeys] = useState(() => new Set());
  const [autoApplyEnabled, setAutoApplyEnabled] = useState(false);
  const [autoSuppressedKeys, setAutoSuppressedKeys] = useState(() => new Set());
  const [autoScheduled, setAutoScheduled] = useState(false);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [liveScanSeq, setLiveScanSeq] = useState(0);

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

  const monitorRef = useRef(null);
  const fileHandleRef = useRef(null);
  const fileRef = useRef(null);
  const isMountedRef = useRef(true);
  const applyInFlightRef = useRef(false);
  const weekStartMsRef = useRef(weekStartMs);
  const prevWeekStartMsRef = useRef(weekStartMs);
  const bossNamesRef = useRef(DEFAULT_ENDGAME_BOSS_NAMES);
  const catalogRef = useRef(snapshot?.catalog || null);
  const lastLiveRefetchRef = useRef(0);
  const prevNewCountRef = useRef(null);
  const lastNotifiedScanSeqRef = useRef(0);
  const lastSupportScanKeyRef = useRef('');
  const lastDpsScanKeyRef = useRef('');
  const statusPillRefs = useRef([]);

  useEffect(() => {
    weekStartMsRef.current = weekStartMs;
  }, [weekStartMs]);

  useEffect(() => {
    catalogRef.current = snapshot?.catalog || null;
  }, [snapshot?.catalog]);

  useEffect(() => {
    const pairs = snapshot?.catalog?.bossToRaidGate;
    if (Array.isArray(pairs) && pairs.length > 0) {
      bossNamesRef.current = pairs.map(([boss]) => boss).filter(Boolean);
    }
  }, [snapshot?.catalog?.bossToRaidGate]);

  useEffect(() => {
    fileHandleRef.current = fileHandle;
  }, [fileHandle]);

  useEffect(() => {
    fileRef.current = selectedFile;
  }, [selectedFile]);

  const scanRunnerRef = useRef(null);
  if (!scanRunnerRef.current) {
    scanRunnerRef.current = createLatestOnlyRunner(async ({ file, handle, rev }, context) => {
      const checkSuperseded = () => {
        if (context?.signal?.aborted || !context.isCurrent() || !isMountedRef.current) {
          const err = new Error('scan superseded');
          err.name = 'AbortError';
          throw err;
        }
      };

      checkSuperseded();
      const queryResult = await openReadonlySqlite(
        file,
        (sqlite3, db) =>
          runWeeklyEncounterQuery(sqlite3, db, {
            weekStartMs: weekStartMsRef.current,
            bossNames: bossNamesRef.current,
            checkSuperseded,
          }),
        { checkSuperseded },
      );

      checkSuperseded();

      // Verify FSA handle wasn't modified mid-scan
      if (handle && handle === fileHandleRef.current) {
        const latest = await readFileHandleSnapshot(handle).catch(() => null);
        if (latest && !sameFileRevision(rev, latest.revision)) {
          return { stale: true, latest };
        }
      }

      return { queryResult, file, rev };
    });
  }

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

  const runScan = useCallback(async (file, handle, knownRev = null, { fromLiveWatch = false } = {}) => {
    if (!file || !isMountedRef.current) return;
    setIsScanning(true);
    setScanError('');
    try {
      const rev = knownRev || (await readFileRevision(file));
      if (!isMountedRef.current) return;
      setSelectedFile(file);
      setRevision(rev);

      // Fast-reject non-SQLite files before downloading the ~2 MB wa-sqlite WASM binary.
      if (!rev.sqlite) {
        setRawRows([]);
        setSourceTable('');
        setTruncated(false);
        setScanError('File đã chọn không phải cơ sở dữ liệu SQLite hợp lệ (encounters.db).');
        setIsScanning(false);
        return;
      }

      const outcome = await scanRunnerRef.current.request({ file, handle, rev });
      if (!isMountedRef.current || outcome?.status !== 'completed') return;

      if (outcome.result?.stale && outcome.result.latest) {
        void runScan(outcome.result.latest.file, handle, outcome.result.latest.revision, { fromLiveWatch });
        return;
      }

      const qr = outcome.result?.queryResult;
      if (qr?.kind === 'problem') {
        setRawRows([]);
        setSourceTable('');
        setTruncated(false);
        setScanError(PROBLEM_MESSAGES[qr.code] || 'Không thể đọc file encounters.db.');
      } else if (qr?.kind === 'none') {
        if (fromLiveWatch) setLiveScanSeq((seq) => seq + 1);
        setRawRows([]);
        setSourceTable(qr.table || '');
        setTruncated(false);
        setLastScanAt(Date.now());
      } else if (qr?.kind === 'rows') {
        if (fromLiveWatch) setLiveScanSeq((seq) => seq + 1);
        setRawRows(qr.rows);
        setSourceTable(qr.table || '');
        setTruncated(Boolean(qr.truncated));
        setLastScanAt(Date.now());
      }
      monitorRef.current?.setBaseline(rev);
    } catch (err) {
      if (err?.name === 'AbortError' || !isMountedRef.current) return;
      console.error('[admin/local-sync] scan failed:', err);
      setScanError(err?.message || 'Lỗi khi đọc file encounters.db.');
    } finally {
      if (isMountedRef.current && scanRunnerRef.current?.isIdle()) {
        setIsScanning(false);
      }
    }
  }, []);

  const stopMonitor = useCallback(() => {
    monitorRef.current?.stop();
    monitorRef.current = null;
    setObserverActive(false);
  }, []);

  const startMonitor = useCallback(
    (handle, baselineRev) => {
      stopMonitor();
      if (!handle) return;
      const monitor = createFileChangeMonitor({
        handle,
        onChange: (snap) => {
          if (!isMountedRef.current) return;
          void runScan(snap.file, handle, snap.revision, { fromLiveWatch: true });
          const now = Date.now();
          if (now - lastLiveRefetchRef.current >= 3000) {
            lastLiveRefetchRef.current = now;
            void refetchSnapshot();
          }
        },
        onStatus: (info) => {
          if (!isMountedRef.current) return;
          if (info.type === 'observer') setObserverActive(Boolean(info.active));
        },
      });
      monitor.start({ baselineRevision: baselineRev });
      monitorRef.current = monitor;
    },
    [refetchSnapshot, runScan, stopMonitor],
  );

  // Warm up SQLite WASM & try restoring saved FSA handle
  useEffect(() => {
    isMountedRef.current = true;
    warmupSqliteRuntime();

    if (managerDiscordId) {
      void tryRestoreForUser(managerDiscordId).then(async (restored) => {
        if (!isMountedRef.current || !restored) return;
        if (restored.granted) {
          try {
            const snap = await readFileHandleSnapshot(restored.handle);
            if (!isMountedRef.current) return;
            setFileHandle(restored.handle);
            setIsWatching(true);
            setRevision(null);
            await runScan(snap.file, restored.handle, snap.revision);
          } catch {
            setPendingRestore(restored);
          }
        } else {
          setPendingRestore(restored);
        }
      });
    }

    return () => {
      isMountedRef.current = false;
      stopMonitor();
      scanRunnerRef.current?.invalidate();
      supportScanRunnerRef.current?.invalidate();
      dpsScanRunnerRef.current?.invalidate();
    };
  }, [managerDiscordId, runScan, stopMonitor]);

  // Single source of truth for FileChangeMonitor lifecycle.
  // Starts only after a valid SQLite baseline revision exists and respects pause state.
  useEffect(() => {
    if (fileHandle && isWatching && revision?.sqlite) {
      if (!monitorRef.current) {
        startMonitor(fileHandle, revision);
      }
    } else if (monitorRef.current) {
      stopMonitor();
    }
  }, [fileHandle, isWatching, revision, startMonitor, stopMonitor]);

  // Re-scan SQLite if weekly reset boundary rolls over while tab stays open
  useEffect(() => {
    if (prevWeekStartMsRef.current !== weekStartMs) {
      prevWeekStartMsRef.current = weekStartMs;
      if (fileRef.current) {
        void runScan(fileRef.current, fileHandleRef.current, null);
      }
    }
  }, [runScan, weekStartMs]);

  const handleFileSelected = useCallback(
    async (file, handle = null) => {
      stopMonitor();
      setPendingRestore(null);
      setRevision(null);
      setFileHandle(handle);
      setIsWatching(Boolean(handle));
      setUserUncheckedNewKeys(new Set());
      setUserCheckedOverrideKeys(new Set());
      setMemberCollapsedMap(new Map());
      setPartyCollapsedMap(new Map());
      setAutoSuppressedKeys(new Set());
      setAutoScheduled(false);
      prevNewCountRef.current = null;
      lastNotifiedScanSeqRef.current = 0;
      setLiveScanSeq(0);
      supportScanRunnerRef.current?.invalidate();
      lastSupportScanKeyRef.current = '';
      setSupportCandidates([]);
      setSupportScanError('');
      setSupportUnsupportedReason('');
      setSupportHasEligible(false);
      dpsScanRunnerRef.current?.invalidate();
      lastDpsScanKeyRef.current = '';
      setDpsCandidates([]);
      setDpsScanError('');
      setDpsUnsupportedReason('');
      setDpsHasEligible(false);
      setDpsHasNdpsColumn(true);
      if (handle && managerDiscordId) {
        await saveHandle({ discordId: managerDiscordId, handle, fileName: file.name });
      }
      const rev = await readFileRevision(file).catch(() => null);
      await runScan(file, handle, rev);
    },
    [managerDiscordId, runScan, stopMonitor],
  );

  const handlePickFileFsa = useCallback(async () => {
    try {
      const [handle] = await window.showOpenFilePicker({
        id: 'loa-logs-encounters',
        multiple: false,
        types: [
          {
            description: 'SQLite Database',
            accept: { 'application/x-sqlite3': ['.db', '.sqlite', '.sqlite3'] },
          },
        ],
      });
      if (!handle) return;
      const file = await handle.getFile();
      await handleFileSelected(file, handle);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      toast.error('Không thể mở file đã chọn.');
    }
  }, [handleFileSelected]);

  const handleReconnectSaved = useCallback(async () => {
    if (!pendingRestore?.handle) return;
    try {
      const perm = await pendingRestore.handle.requestPermission({ mode: 'read' });
      if (perm !== 'granted') {
        toast.error('Cần cấp quyền đọc file để bật Live Watch.');
        return;
      }
      const file = await pendingRestore.handle.getFile();
      await handleFileSelected(file, pendingRestore.handle);
    } catch {
      toast.error('File cũ không còn truy cập được. Vui lòng chọn lại.');
      setPendingRestore(null);
      await clearHandle();
    }
  }, [handleFileSelected, pendingRestore]);

  const handleRescan = useCallback(async () => {
    if (fileHandleRef.current) {
      try {
        const snap = await readFileHandleSnapshot(fileHandleRef.current);
        await runScan(snap.file, fileHandleRef.current, snap.revision);
      } catch {
        toast.error('Không thể đọc lại file từ đĩa.');
      }
    } else if (fileRef.current) {
      await runScan(fileRef.current, null, null);
    }
    void refetchSnapshot();
  }, [refetchSnapshot, runScan]);

  const handleDisconnect = useCallback(async () => {
    stopMonitor();
    scanRunnerRef.current?.invalidate();
    setSelectedFile(null);
    setFileHandle(null);
    setRevision(null);
    setRawRows([]);
    setSourceTable('');
    setTruncated(false);
    setScanError('');
    setLastScanAt(null);
    setPendingRestore(null);
    setUserUncheckedNewKeys(new Set());
    setUserCheckedOverrideKeys(new Set());
    setMemberCollapsedMap(new Map());
    setPartyCollapsedMap(new Map());
    setAutoApplyEnabled(false);
    setAutoSuppressedKeys(new Set());
    setAutoScheduled(false);
    setSessionHistory([]);
    prevNewCountRef.current = null;
    lastNotifiedScanSeqRef.current = 0;
    setLiveScanSeq(0);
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
    await clearHandle();
  }, [stopMonitor]);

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

  // Unique PUG support names (guild members excluded) for MongoDB list cross-check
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

  // Unique PUG DPS names (guild members excluded) for MongoDB list cross-check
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

  // Compute diff & both views
  const view = useMemo(
    () =>
      computeAdminLocalSyncView({
        rawRows,
        snapshot,
        catalog: snapshot?.catalog,
        weekStartMs,
      }),
    [rawRows, snapshot, weekStartMs],
  );

  // Toast feedback strictly tied to `liveScanSeq` so unrelated snapshot updates never misfire.
  useEffect(() => {
    if (!selectedFile) return;
    const currentNew = view.summary.newCount;
    if (liveScanSeq > lastNotifiedScanSeqRef.current) {
      lastNotifiedScanSeqRef.current = liveScanSeq;
      if (prevNewCountRef.current !== null && currentNew > prevNewCountRef.current) {
        const diff = currentNew - prevNewCountRef.current;
        toast.info(`Live Watch: phát hiện +${diff} clear mới từ encounters.db`);
      }
    }
    prevNewCountRef.current = currentNew;
  }, [liveScanSeq, selectedFile, view.summary.newCount]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const pendingNew = selectedFile ? view.summary.newCount : 0;
    document.title =
      pendingNew > 0
        ? `(${pendingNew}) Local Log Sync · LA Admin`
        : 'Local Log Sync · LA Admin';
  }, [selectedFile, view.summary.newCount]);

  // Derive active selection Set cleanly respecting item.defaultSelected
  const selectedKeys = useMemo(() => {
    const set = new Set();
    for (const [key, item] of view.itemsByKey.entries()) {
      if (item.status !== 'new' && item.status !== 'conflict') continue;
      if (item.defaultSelected) {
        if (!userUncheckedNewKeys.has(key)) set.add(key);
      } else if (userCheckedOverrideKeys.has(key)) {
        set.add(key);
      }
    }
    return set;
  }, [userCheckedOverrideKeys, userUncheckedNewKeys, view.itemsByKey]);

  const handleToggleKey = useCallback((item) => {
    if (!item || (item.status !== 'new' && item.status !== 'conflict')) return;
    if (item.defaultSelected) {
      setUserUncheckedNewKeys((prev) => {
        const next = new Set(prev);
        if (next.has(item.clientKey)) next.delete(item.clientKey);
        else next.add(item.clientKey);
        return next;
      });
    } else {
      setUserCheckedOverrideKeys((prev) => {
        const next = new Set(prev);
        if (next.has(item.clientKey)) next.delete(item.clientKey);
        else next.add(item.clientKey);
        return next;
      });
    }
  }, []);

  const handleSelectMemberNew = useCallback(
    (keys) => {
      setUserUncheckedNewKeys((prev) => {
        const next = new Set(prev);
        for (const k of keys) next.delete(k);
        return next;
      });
      setUserCheckedOverrideKeys((prev) => {
        const next = new Set(prev);
        for (const k of keys) {
          const item = view.itemsByKey.get(k);
          if (item && item.status === 'new' && item.isFullClear !== false && !item.defaultSelected && !item.duplicateNameWarning && !item.supersededByModeLabel) {
            next.add(k);
          }
        }
        return next;
      });
    },
    [view.itemsByKey],
  );

  const handleClearMember = useCallback((keys) => {
    setUserUncheckedNewKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
    setUserCheckedOverrideKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.delete(k);
      return next;
    });
  }, []);

  const handleSelectAllNew = useCallback(() => {
    setUserUncheckedNewKeys(new Set());
  }, []);

  const handleClearAllSelection = useCallback(() => {
    const allDefaultNew = [];
    for (const [k, item] of view.itemsByKey.entries()) {
      if (item.defaultSelected) allDefaultNew.push(k);
    }
    setUserUncheckedNewKeys(new Set(allDefaultNew));
    setUserCheckedOverrideKeys(new Set());
  }, [view.itemsByKey]);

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

  // Summary of selected items for the sticky apply footer
  const selectionStats = useMemo(() => {
    let newCount = 0;
    let overwriteCount = 0;
    const memberIds = new Set();
    const items = [];
    for (const key of selectedKeys) {
      const item = view.itemsByKey.get(key);
      if (!item) continue;
      if (item.status === 'new') newCount += 1;
      else if (item.status === 'conflict') overwriteCount += 1;
      memberIds.add(item.discordId);
      items.push({
        clientKey: item.clientKey,
        discordId: item.discordId,
        accountKey: item.accountKey,
        accountName: item.accountName,
        characterId: item.characterId,
        characterName: item.characterName,
        raidKey: item.raidKey,
        modeKey: item.modeKey,
        gate: item.gate,
        clearedAt: item.clearedAt || 0,
        allowModeOverwrite: item.status === 'conflict',
      });
    }
    return { total: items.length, newCount, overwriteCount, memberCount: memberIds.size, items };
  }, [selectedKeys, view.itemsByKey]);

  const memberNameById = useMemo(() => {
    const map = new Map();
    for (const member of snapshot?.members || []) {
      if (member?.discordId) {
        map.set(member.discordId, member.displayName || member.username || member.discordId);
      }
    }
    for (const group of view.memberGroups || []) {
      if (group?.discordId && !map.has(group.discordId)) {
        map.set(group.discordId, group.displayName || group.username || group.discordId);
      }
    }
    return map;
  }, [snapshot?.members, view.memberGroups]);

  const autoEligibleItems = useMemo(() => {
    const out = [];
    for (const item of selectionStats.items) {
      const sourceItem = view.itemsByKey.get(item.clientKey);
      if (!sourceItem) continue;
      if (sourceItem.status !== 'new') continue;
      if (!sourceItem.defaultSelected) continue;
      if (sourceItem.isFullClear === false) continue;
      if (sourceItem.duplicateNameWarning) continue;
      if (sourceItem.supersededByModeLabel) continue;
      if (autoSuppressedKeys.has(makeAutoSuppressionKey(item.clientKey, item.gate))) continue;
      out.push({ ...item, allowModeOverwrite: false });
    }
    return out;
  }, [autoSuppressedKeys, selectionStats.items, view.itemsByKey]);

  const handleToggleAutoApply = useCallback(() => {
    const next = !autoApplyEnabled;
    setAutoApplyEnabled(next);
    if (next) {
      setAutoSuppressedKeys(new Set());
      toast.info('Đã bật Tự động ghi (chỉ áp dụng clear mới đã đủ gate sau 2 giây).');
    } else {
      setAutoScheduled(false);
    }
  }, [autoApplyEnabled]);

  const executeApplyBatch = useCallback(
    async (items, { source = 'manual' } = {}) => {
      if (items.length === 0 || applyInFlightRef.current || isApplying) return;
      applyInFlightRef.current = true;

      try {
        const chunks = [];
        for (let i = 0; i < items.length; i += APPLY_BATCH_CHUNK_SIZE) {
          chunks.push(items.slice(i, i + APPLY_BATCH_CHUNK_SIZE));
        }

        const gateByClientKey = new Map(items.map((it) => [it.clientKey, it.gate || '']));
        let appliedCount = 0;
        let overwrittenCount = 0;
        let skippedCount = 0;
        let failedCount = 0;
        let hasWeekRolledOver = false;
        const touchedMemberIds = new Set();
        const appliedKeySet = new Set();
        const suppressedKeySet = new Set();
        const batchAppliedEntries = [];
        let chunkError = null;

        for (let idx = 0; idx < chunks.length; idx += 1) {
          const chunk = chunks[idx];
          try {
            const res = await applyBatchAsync({
              items: chunk,
              expectedResetKey: resetKey,
            });
            const appliedList = res?.data?.applied || [];
            const skippedList = res?.data?.skipped || [];
            const failedList = res?.data?.failed || [];
            const s = res?.data?.summary || {};
            const appliedAt = Date.now();
            appliedCount += s.appliedCount || appliedList.length;
            overwrittenCount += s.overwrittenCount || 0;
            skippedCount += s.skippedCount || 0;
            failedCount += s.failedCount || 0;
            for (const a of appliedList) {
              if (a.discordId) touchedMemberIds.add(a.discordId);
              for (const k of a.clientKeys || []) appliedKeySet.add(k);
              batchAppliedEntries.push({
                id: `${appliedAt}:${a.discordId || ''}:${a.characterName || ''}:${a.raidKey || ''}:${a.gate || ''}:${Math.random().toString(36).slice(2, 7)}`,
                discordId: a.discordId || '',
                memberName: memberNameById.get(a.discordId) || a.discordId || '',
                characterName: a.characterName || '',
                raidLabel: a.raidLabel || a.raidKey || '',
                modeLabel: a.modeLabel || a.modeKey || '',
                gate: a.gate || '',
                overwroteMode: Boolean(a.overwroteMode),
                source,
                appliedAt,
              });
            }
            for (const sk of skippedList) {
              for (const k of sk.clientKeys || []) {
                suppressedKeySet.add(makeAutoSuppressionKey(k, gateByClientKey.get(k)));
              }
            }
            for (const fl of failedList) {
              if (fl.reason === 'WEEK_ROLLED_OVER') hasWeekRolledOver = true;
              for (const k of fl.clientKeys || []) {
                suppressedKeySet.add(makeAutoSuppressionKey(k, gateByClientKey.get(k)));
              }
            }
          } catch (err) {
            chunkError = err;
            if (err?.code === 'WEEK_ROLLED_OVER') hasWeekRolledOver = true;
            for (let rem = idx; rem < chunks.length; rem += 1) {
              for (const it of chunks[rem]) {
                if (it?.clientKey) {
                  suppressedKeySet.add(makeAutoSuppressionKey(it.clientKey, it.gate));
                }
              }
            }
            break;
          }
        }

        if (!isMountedRef.current) return;

        if (batchAppliedEntries.length > 0) {
          setSessionHistory((prev) =>
            [...batchAppliedEntries.reverse(), ...prev].slice(0, MAX_SESSION_HISTORY),
          );
        }

        if (appliedKeySet.size > 0) {
          setUserUncheckedNewKeys((prev) => {
            const next = new Set(prev);
            for (const k of appliedKeySet) next.delete(k);
            return next;
          });
          setUserCheckedOverrideKeys((prev) => {
            const next = new Set(prev);
            for (const k of appliedKeySet) next.delete(k);
            return next;
          });
        }

        if (source === 'manual') {
          setAutoSuppressedKeys((prev) => {
            if (prev.size === 0) return prev;
            const next = new Set(prev);
            for (const it of items) {
              if (it?.clientKey) {
                next.delete(makeAutoSuppressionKey(it.clientKey, it.gate));
              }
            }
            for (const k of appliedKeySet) {
              next.delete(makeAutoSuppressionKey(k, gateByClientKey.get(k)));
            }
            return next;
          });
        } else if (suppressedKeySet.size > 0) {
          setAutoSuppressedKeys((prev) => {
            const next = new Set(prev);
            for (const k of suppressedKeySet) next.add(k);
            return next;
          });
        }

        const memberCount = touchedMemberIds.size;
        const isAuthError =
          chunkError?.status === 401 ||
          chunkError?.status === 403 ||
          chunkError?.code === 'UNAUTHENTICATED' ||
          chunkError?.code === 'FORBIDDEN';

        if (source === 'auto') {
          if (isAuthError) {
            setAutoApplyEnabled(false);
            setAutoScheduled(false);
            toast.error('Auto-Sync đã tự tắt do hết phiên đăng nhập.');
            return;
          }
          if (hasWeekRolledOver) {
            setAutoApplyEnabled(false);
            setAutoScheduled(false);
            void refetchSnapshot();
            toast.info('Đã sang tuần reset mới — Auto-Sync đã tự tắt để tránh ghi nhầm.');
            return;
          }
          if (chunkError) {
            if (appliedCount > 0) {
              toast.error(
                `Auto-Sync đã ghi ${appliedCount} clear cho ${memberCount} member rồi tạm dừng: ${chunkError?.message || 'Lỗi mạng'}`,
              );
            } else {
              toast.error(
                `Auto-Sync tạm dừng cho các mục lỗi: ${chunkError?.message || 'Lỗi mạng'}`,
              );
            }
            return;
          }
          if (appliedCount > 0) {
            const extra = [
              skippedCount > 0 ? `${skippedCount} bỏ qua` : '',
              failedCount > 0 ? `${failedCount} lỗi` : '',
            ]
              .filter(Boolean)
              .join(', ');
            toast.success(
              `Auto-Sync: đã ghi ${appliedCount} clear cho ${memberCount} member${extra ? ` (${extra})` : ''}.`,
            );
          } else if (failedCount > 0) {
            toast.error(
              `Auto-Sync: không ghi được ${failedCount} mục (đã tạm bỏ qua, có thể bấm Ghi vào DB thủ công).`,
            );
          }
          return;
        }

        if (chunkError) {
          if (appliedCount > 0) {
            toast.error(
              `Đã ghi ${appliedCount} clear cho ${memberCount} member trước khi dừng: ${chunkError?.message || 'Lỗi mạng'}`,
            );
          } else {
            toast.error(chunkError?.message || 'Ghi dữ liệu vào MongoDB thất bại.');
          }
          return;
        }

        if (appliedCount > 0) {
          const extra = [
            overwrittenCount > 0 ? `${overwrittenCount} ghi đè mode` : '',
            skippedCount > 0 ? `${skippedCount} bỏ qua` : '',
            failedCount > 0 ? `${failedCount} lỗi` : '',
          ]
            .filter(Boolean)
            .join(', ');
          toast.success(
            `Đã ghi ${appliedCount} clear cho ${memberCount} member${extra ? ` (${extra})` : ''}.`,
          );
        } else if (failedCount > 0) {
          toast.error(`Không ghi được mục nào (${failedCount} lỗi).`);
        } else {
          toast.info(`Không có thay đổi mới (${skippedCount} mục đã đồng bộ hoặc lệch mode).`);
        }
      } finally {
        applyInFlightRef.current = false;
      }
    },
    [applyBatchAsync, isApplying, memberNameById, refetchSnapshot, resetKey],
  );

  const handleApplySelected = async () => {
    if (selectionStats.total === 0 || applyInFlightRef.current || isApplying) return;
    if (selectionStats.overwriteCount > 0) {
      const ok = window.confirm(
        `Bạn đang chọn ghi đè độ khó cho ${selectionStats.overwriteCount} mục đang có clear ở mode khác trong tuần này.\n\n(Hệ thống sẽ lưu lại mode gốc để tự hoàn về sau reset tuần sau nếu đủ iLvl.)\n\nTiếp tục ghi vào DB?`,
      );
      if (!ok) return;
    }
    await executeApplyBatch(selectionStats.items, { source: 'manual' });
  };

  useEffect(() => {
    const ready =
      autoApplyEnabled &&
      Boolean(selectedFile) &&
      Boolean(resetKey) &&
      (!fileHandle || isWatching) &&
      !isScanning &&
      !snapshotLoading &&
      !snapshotFetching &&
      !snapshotError &&
      !scanError &&
      !isApplying &&
      !applyInFlightRef.current &&
      autoEligibleItems.length > 0;

    if (!ready) {
      setAutoScheduled(false);
      return undefined;
    }

    setAutoScheduled(true);
    const timer = window.setTimeout(() => {
      setAutoScheduled(false);
      void executeApplyBatch(autoEligibleItems, { source: 'auto' });
    }, AUTO_APPLY_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      setAutoScheduled(false);
    };
  }, [
    autoApplyEnabled,
    autoEligibleItems,
    executeApplyBatch,
    fileHandle,
    isApplying,
    isScanning,
    isWatching,
    resetKey,
    scanError,
    selectedFile,
    snapshotError,
    snapshotFetching,
    snapshotLoading,
  ]);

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
          Live Watch <span className="font-mono">encounters.db</span> trên trình duyệt, đối chiếu cả trận party với toàn bộ member và chủ động chọn mục ghi vào DB.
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
        onClearHistory={() => setSessionHistory([])}
        observerActive={observerActive}
        lastScanAt={lastScanAt}
        pendingRestore={pendingRestore}
        sourceTable={sourceTable}
        truncated={truncated}
        errorText={scanError}
        onPickFile={handlePickFileFsa}
        onFileSelected={handleFileSelected}
        onReconnectSaved={handleReconnectSaved}
        onToggleWatch={() => setIsWatching((prev) => !prev)}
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
                {/* 2 View Tabs */}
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

          {/* Sticky Floating Apply Footer (centered inside main, shown only when actionable/selected) */}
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
                      {autoApplyEnabled && autoEligibleItems.length > 0 && (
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
