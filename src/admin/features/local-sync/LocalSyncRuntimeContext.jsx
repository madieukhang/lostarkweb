import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { computeAdminLocalSyncView, computeWeeklyResetStartMs } from './diffEngine';
import { useLocalSyncApplyMutation, useLocalSyncSnapshot } from './queries';
import { runWeeklyEncounterQuery } from './sqlite/encounterQuery';
import {
  createFileChangeMonitor,
  createLatestOnlyRunner,
  readFileHandleSnapshot,
  readFileRevision,
  sameFileRevision,
} from './sqlite/fileChangeMonitor';
import { clearHandle, saveHandle, tryRestoreForUser } from './sqlite/filePersistence';
import { openReadonlySqlite, warmupSqliteRuntime } from './sqlite/sqliteRuntime';

const APPLY_BATCH_CHUNK_SIZE = 100;
const AUTO_APPLY_DEBOUNCE_MS = 2_000;
const MAX_SESSION_HISTORY = 60;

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

function makeAutoSuppressionKey(clientKey, gate) {
  return `${clientKey}:${gate || ''}`;
}

const LocalSyncRuntimeContext = createContext(null);

export function LocalSyncRuntimeProvider({ managerDiscordId = '', children }) {
  // Stays idle (zero WASM load, zero snapshot fetch) until the admin visits
  // /admin/local-sync or connects an encounters.db file in this session.
  const [runtimeActive, setRuntimeActive] = useState(false);

  const {
    data: snapshotRes,
    isLoading: snapshotLoading,
    isFetching: snapshotFetching,
    isError: snapshotError,
    error: snapshotErrObj,
    refetch: refetchSnapshot,
  } = useLocalSyncSnapshot({ enabled: runtimeActive });
  const { mutateAsync: applyBatchAsync, isPending: isApplying } = useLocalSyncApplyMutation();

  const snapshot = snapshotRes?.data || null;
  const resetKey = snapshotRes?.meta?.resetKey || '';
  const weekStartMs = snapshotRes?.meta?.weekStartMs || computeWeeklyResetStartMs();

  // File & Live Watch state (persisted across Admin route transitions)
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
  const [fileSessionSeq, setFileSessionSeq] = useState(0);

  // Non-destructive manual overrides & Auto-Sync state (always defaults OFF on page load)
  const [userUncheckedNewKeys, setUserUncheckedNewKeys] = useState(() => new Set());
  const [userCheckedOverrideKeys, setUserCheckedOverrideKeys] = useState(() => new Set());
  const [autoApplyEnabled, setAutoApplyEnabled] = useState(false);
  const [autoSuppressedKeys, setAutoSuppressedKeys] = useState(() => new Set());
  const [autoScheduled, setAutoScheduled] = useState(false);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [liveScanSeq, setLiveScanSeq] = useState(0);

  const monitorRef = useRef(null);
  const fileHandleRef = useRef(null);
  const fileRef = useRef(null);
  const isMountedRef = useRef(true);
  const applyInFlightRef = useRef(false);
  const weekStartMsRef = useRef(weekStartMs);
  const prevWeekStartMsRef = useRef(weekStartMs);
  const bossNamesRef = useRef(DEFAULT_ENDGAME_BOSS_NAMES);
  const lastLiveRefetchRef = useRef(0);
  const prevNewCountRef = useRef(null);
  const lastNotifiedScanSeqRef = useRef(0);
  const restoredForManagerRef = useRef('');

  useEffect(() => {
    weekStartMsRef.current = weekStartMs;
  }, [weekStartMs]);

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

      if (handle && handle === fileHandleRef.current) {
        const latest = await readFileHandleSnapshot(handle).catch(() => null);
        if (latest && !sameFileRevision(rev, latest.revision)) {
          return { stale: true, latest };
        }
      }

      return { queryResult, file, rev };
    });
  }

  const runScan = useCallback(
    async (file, handle, knownRev = null, { fromLiveWatch = false } = {}) => {
      if (!file || !isMountedRef.current) return;
      setIsScanning(true);
      setScanError('');
      try {
        const rev = knownRev || (await readFileRevision(file));
        if (!isMountedRef.current) return;
        setSelectedFile(file);
        setRevision(rev);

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
          void runScan(outcome.result.latest.file, handle, outcome.result.latest.revision, {
            fromLiveWatch,
          });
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
    },
    [],
  );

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

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopMonitor();
      scanRunnerRef.current?.invalidate();
    };
  }, [stopMonitor]);

  // Warm up SQLite WASM & try restoring saved FSA handle once Local Sync is activated
  useEffect(() => {
    if (!runtimeActive) return;
    warmupSqliteRuntime();

    if (!managerDiscordId) return;
    if (restoredForManagerRef.current === managerDiscordId) return;
    restoredForManagerRef.current = managerDiscordId;

    void tryRestoreForUser(managerDiscordId).then(async (restored) => {
      if (!isMountedRef.current || !restored) return;
      if (fileRef.current || fileHandleRef.current) return;
      if (restored.granted) {
        try {
          const snap = await readFileHandleSnapshot(restored.handle);
          if (!isMountedRef.current || fileRef.current) return;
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
  }, [managerDiscordId, runScan, runtimeActive]);

  // Single source of truth for FileChangeMonitor lifecycle across Admin routes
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

  const activateRuntime = useCallback(() => {
    setRuntimeActive(true);
  }, []);

  const handleFileSelected = useCallback(
    async (file, handle = null) => {
      setRuntimeActive(true);
      stopMonitor();
      setPendingRestore(null);
      setRevision(null);
      setFileHandle(handle);
      setIsWatching(Boolean(handle));
      setUserUncheckedNewKeys(new Set());
      setUserCheckedOverrideKeys(new Set());
      setAutoSuppressedKeys(new Set());
      setAutoScheduled(false);
      prevNewCountRef.current = null;
      lastNotifiedScanSeqRef.current = 0;
      setLiveScanSeq(0);
      setFileSessionSeq((s) => s + 1);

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
    setAutoApplyEnabled(false);
    setAutoSuppressedKeys(new Set());
    setAutoScheduled(false);
    setSessionHistory([]);
    prevNewCountRef.current = null;
    lastNotifiedScanSeqRef.current = 0;
    setLiveScanSeq(0);
    setFileSessionSeq((s) => s + 1);
    await clearHandle();
  }, [stopMonitor]);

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

  // Toast feedback strictly tied to liveScanSeq so unrelated snapshot updates never misfire
  useEffect(() => {
    if (!selectedFile) return;
    const currentNew = view.summary.newCount;
    if (liveScanSeq > lastNotifiedScanSeqRef.current) {
      lastNotifiedScanSeqRef.current = liveScanSeq;
      if (prevNewCountRef.current !== null && currentNew > prevNewCountRef.current) {
        const diff = currentNew - prevNewCountRef.current;
        if (!autoApplyEnabled) {
          toast.info(`Live Watch: phát hiện +${diff} clear mới từ encounters.db`);
        }
      }
    }
    prevNewCountRef.current = currentNew;
  }, [autoApplyEnabled, liveScanSeq, selectedFile, view.summary.newCount]);

  // Active selection Set respecting item.defaultSelected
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
          if (
            item &&
            item.status === 'new' &&
            item.isFullClear !== false &&
            !item.defaultSelected &&
            !item.duplicateNameWarning &&
            !item.supersededByModeLabel
          ) {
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
      toast.info('Đã bật Tự động ghi (chạy ngầm xuyên trang Admin · chỉ ghi clear đủ gate).');
    } else {
      setAutoScheduled(false);
    }
  }, [autoApplyEnabled]);

  const handleToggleWatch = useCallback(() => {
    setIsWatching((prev) => !prev);
  }, []);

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

  const handleApplySelected = useCallback(async () => {
    if (selectionStats.total === 0 || applyInFlightRef.current || isApplying) return;
    if (selectionStats.overwriteCount > 0) {
      const ok = window.confirm(
        `Bạn đang chọn ghi đè độ khó cho ${selectionStats.overwriteCount} mục đang có clear ở mode khác trong tuần này.\n\n(Hệ thống sẽ lưu lại mode gốc để tự hoàn về sau reset tuần sau nếu đủ iLvl.)\n\nTiếp tục ghi vào DB?`,
      );
      if (!ok) return;
    }
    await executeApplyBatch(selectionStats.items, { source: 'manual' });
  }, [executeApplyBatch, isApplying, selectionStats.items, selectionStats.overwriteCount, selectionStats.total]);

  // Background debounced Auto-Sync effect (survives Admin route navigation)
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

  const clearSessionHistory = useCallback(() => {
    setSessionHistory([]);
  }, []);

  const value = useMemo(
    () => ({
      runtimeActive,
      activateRuntime,
      snapshot,
      snapshotLoading,
      snapshotFetching,
      snapshotError,
      snapshotErrObj,
      refetchSnapshot,
      resetKey,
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
      autoEligibleCount: autoEligibleItems.length,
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
    }),
    [
      activateRuntime,
      autoApplyEnabled,
      autoEligibleItems.length,
      autoScheduled,
      clearSessionHistory,
      fileHandle,
      fileSessionSeq,
      handleApplySelected,
      handleClearAllSelection,
      handleClearMember,
      handleDisconnect,
      handleFileSelected,
      handlePickFileFsa,
      handleReconnectSaved,
      handleRescan,
      handleSelectAllNew,
      handleSelectMemberNew,
      handleToggleAutoApply,
      handleToggleKey,
      handleToggleWatch,
      isApplying,
      isScanning,
      isWatching,
      lastScanAt,
      observerActive,
      pendingRestore,
      rawRows,
      refetchSnapshot,
      resetKey,
      revision,
      runtimeActive,
      scanError,
      selectedFile,
      selectedKeys,
      selectionStats,
      sessionHistory,
      snapshot,
      snapshotErrObj,
      snapshotError,
      snapshotFetching,
      snapshotLoading,
      sourceTable,
      truncated,
      view,
      weekStartMs,
    ],
  );

  return (
    <LocalSyncRuntimeContext.Provider value={value}>
      {children}
    </LocalSyncRuntimeContext.Provider>
  );
}

export function useLocalSyncRuntime() {
  const ctx = useContext(LocalSyncRuntimeContext);
  if (!ctx) {
    throw new Error('useLocalSyncRuntime must be used within LocalSyncRuntimeProvider');
  }
  return ctx;
}
