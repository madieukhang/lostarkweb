import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  Search,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import EncounterTimelineList from './components/EncounterTimelineList';
import FileWatchHeader from './components/FileWatchHeader';
import LocalSyncKpiBar from './components/LocalSyncKpiBar';
import MemberClearList from './components/MemberClearList';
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

const STATUS_PILLS = [
  { id: 'actionable', label: 'Cần xử lý' },
  { id: 'new', label: 'Chỉ mới' },
  { id: 'conflict', label: 'Lệch mode' },
  { id: 'all', label: 'Tất cả' },
];

const VIEW_TABS = [
  { id: 'member', label: 'Theo Member', Icon: Users },
  { id: 'encounter', label: 'Theo Trận Party', Icon: Swords },
];

const PROBLEM_MESSAGES = {
  NOT_LOA_LOGS: 'File này không có bảng encounter_preview hoặc encounter của LOA Logs.',
  SCHEMA_UNSUPPORTED: 'Cấu trúc bảng SQLite trong file này chưa được hỗ trợ.',
};

export default function LocalSyncPage() {
  const outletContext = useOutletContext();
  const managerDiscordId = outletContext?.manager?.discordId || '';

  const {
    data: snapshotRes,
    isLoading: snapshotLoading,
    isError: snapshotError,
    error: snapshotErrObj,
    refetch: refetchSnapshot,
  } = useLocalSyncSnapshot();
  const applyMutation = useLocalSyncApplyMutation();

  const snapshot = snapshotRes?.data || null;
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

  // Non-destructive manual overrides so Live Watch refreshes auto-pick newly
  // arriving `new` clears without resetting Admin's manual toggles.
  const [userUncheckedNewKeys, setUserUncheckedNewKeys] = useState(() => new Set());
  const [userCheckedConflictKeys, setUserCheckedConflictKeys] = useState(() => new Set());

  const monitorRef = useRef(null);
  const fileHandleRef = useRef(null);
  const fileRef = useRef(null);
  const isMountedRef = useRef(true);
  const weekStartMsRef = useRef(weekStartMs);
  const lastLiveRefetchRef = useRef(0);
  const prevNewCountRef = useRef(null);
  const pendingLiveNotifyRef = useRef(false);

  useEffect(() => {
    weekStartMsRef.current = weekStartMs;
  }, [weekStartMs]);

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

  const runScan = useCallback(async (file, handle, knownRev = null, { fromLiveWatch = false } = {}) => {
    if (!file || !isMountedRef.current) return;
    setIsScanning(true);
    setScanError('');
    try {
      const rev = knownRev || (await readFileRevision(file));
      if (!isMountedRef.current) return;
      setSelectedFile(file);
      setRevision(rev);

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
        if (fromLiveWatch) pendingLiveNotifyRef.current = true;
        setRawRows([]);
        setSourceTable(qr.table || '');
        setTruncated(false);
        setLastScanAt(Date.now());
      } else if (qr?.kind === 'rows') {
        if (fromLiveWatch) pendingLiveNotifyRef.current = true;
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
            await runScan(snap.file, restored.handle, snap.revision);
            if (isMountedRef.current) startMonitor(restored.handle, snap.revision);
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
    };
  }, [managerDiscordId, runScan, startMonitor, stopMonitor]);

  // Manage Watch pause / resume
  useEffect(() => {
    if (!fileHandle) return;
    if (isWatching && !monitorRef.current) {
      startMonitor(fileHandle, revision);
    } else if (!isWatching && monitorRef.current) {
      stopMonitor();
    }
  }, [fileHandle, isWatching, revision, startMonitor, stopMonitor]);

  const handleFileSelected = useCallback(
    async (file, handle = null) => {
      setPendingRestore(null);
      setFileHandle(handle);
      setIsWatching(Boolean(handle));
      setUserUncheckedNewKeys(new Set());
      setUserCheckedConflictKeys(new Set());
      prevNewCountRef.current = null;
      pendingLiveNotifyRef.current = false;
      stopMonitor();
      if (handle && managerDiscordId) {
        await saveHandle({ discordId: managerDiscordId, handle, fileName: file.name });
      }
      const rev = await readFileRevision(file).catch(() => null);
      await runScan(file, handle, rev);
      if (handle && isMountedRef.current) {
        startMonitor(handle, rev);
      }
    },
    [managerDiscordId, runScan, startMonitor, stopMonitor],
  );

  const handlePickFileFsa = useCallback(async () => {
    try {
      const [handle] = await window.showOpenFilePicker({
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
    setUserCheckedConflictKeys(new Set());
    prevNewCountRef.current = null;
    pendingLiveNotifyRef.current = false;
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

  // Toast feedback when Live Watch detects newly arrived clears
  useEffect(() => {
    if (!selectedFile) return;
    const currentNew = view.summary.newCount;
    if (pendingLiveNotifyRef.current) {
      pendingLiveNotifyRef.current = false;
      if (prevNewCountRef.current !== null && currentNew > prevNewCountRef.current) {
        const diff = currentNew - prevNewCountRef.current;
        toast.info(`Live Watch: phát hiện +${diff} clear mới từ encounters.db`);
      }
    }
    prevNewCountRef.current = currentNew;
  }, [selectedFile, view.summary.newCount]);

  // Derive active selection Set cleanly
  const selectedKeys = useMemo(() => {
    const set = new Set();
    for (const [key, item] of view.itemsByKey.entries()) {
      if (item.status === 'new' && !userUncheckedNewKeys.has(key)) {
        set.add(key);
      } else if (item.status === 'conflict' && userCheckedConflictKeys.has(key)) {
        set.add(key);
      }
    }
    return set;
  }, [userCheckedConflictKeys, userUncheckedNewKeys, view.itemsByKey]);

  const handleToggleKey = useCallback((item) => {
    if (!item) return;
    if (item.status === 'new') {
      setUserUncheckedNewKeys((prev) => {
        const next = new Set(prev);
        if (next.has(item.clientKey)) next.delete(item.clientKey);
        else next.add(item.clientKey);
        return next;
      });
    } else if (item.status === 'conflict') {
      setUserCheckedConflictKeys((prev) => {
        const next = new Set(prev);
        if (next.has(item.clientKey)) next.delete(item.clientKey);
        else next.add(item.clientKey);
        return next;
      });
    }
  }, []);

  const handleSelectMemberNew = useCallback((keys) => {
    setUserUncheckedNewKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.delete(k);
      return next;
    });
  }, []);

  const handleClearMember = useCallback((keys) => {
    setUserUncheckedNewKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
    setUserCheckedConflictKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.delete(k);
      return next;
    });
  }, []);

  const handleSelectAllNew = useCallback(() => {
    setUserUncheckedNewKeys(new Set());
  }, []);

  const handleClearAllSelection = useCallback(() => {
    const allNew = [];
    for (const [k, item] of view.itemsByKey.entries()) {
      if (item.status === 'new') allNew.push(k);
    }
    setUserUncheckedNewKeys(new Set(allNew));
    setUserCheckedConflictKeys(new Set());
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
        allowModeOverwrite: item.status === 'conflict',
      });
    }
    return { total: items.length, newCount, overwriteCount, memberCount: memberIds.size, items };
  }, [selectedKeys, view.itemsByKey]);

  const handleApplySelected = async () => {
    if (selectionStats.total === 0 || applyMutation.isPending) return;
    if (selectionStats.overwriteCount > 0) {
      const ok = window.confirm(
        `Bạn đang chọn ghi đè độ khó cho ${selectionStats.overwriteCount} mục đang có clear ở mode khác trong tuần này.\n\n(Hệ thống sẽ lưu lại mode gốc để tự hoàn về sau reset tuần sau nếu đủ iLvl.)\n\nTiếp tục ghi vào DB?`,
      );
      if (!ok) return;
    }

    try {
      const res = await applyMutation.mutateAsync({
        items: selectionStats.items,
        expectedResetKey: resetKey,
      });
      const s = res?.data?.summary || {};
      const appliedCount = s.appliedCount || 0;
      const memberCount = s.memberCount || 0;
      const overwrittenCount = s.overwrittenCount || 0;
      const skippedCount = s.skippedCount || 0;
      const failedCount = s.failedCount || 0;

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

      // Clear manual overrides for keys that were processed
      const appliedKeySet = new Set(
        (res?.data?.applied || []).flatMap((a) => a.clientKeys || []),
      );
      if (appliedKeySet.size > 0) {
        setUserUncheckedNewKeys((prev) => {
          const next = new Set(prev);
          for (const k of appliedKeySet) next.delete(k);
          return next;
        });
        setUserCheckedConflictKeys((prev) => {
          const next = new Set(prev);
          for (const k of appliedKeySet) next.delete(k);
          return next;
        });
      }
    } catch (err) {
      toast.error(err?.message || 'Ghi dữ liệu vào MongoDB thất bại.');
    }
  };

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
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setStatusFilter(STATUS_PILLS[(idx + 1) % STATUS_PILLS.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setStatusFilter(STATUS_PILLS[(idx - 1 + STATUS_PILLS.length) % STATUS_PILLS.length].id);
    }
  };

  const getTabCount = (id) =>
    id === 'member' ? filteredMemberGroups.length : filteredEncounters.length;

  const getStatusPillCount = (id) => {
    if (id === 'actionable') return totalCounts.actionable;
    if (id === 'new') return totalCounts.new;
    if (id === 'conflict') return totalCounts.conflict;
    return totalCounts.all;
  };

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
                  className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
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
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-zinc-800 text-white ring-1 ring-violet-500/40'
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

                {/* Status Filter Pills */}
                <div
                  role="radiogroup"
                  aria-label="Lọc theo trạng thái"
                  className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
                >
                  {STATUS_PILLS.map((pill) => {
                    const active = statusFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={active ? 0 : -1}
                        onClick={() => setStatusFilter(pill.id)}
                        onKeyDown={(e) => handleStatusPillKeyDown(e, pill.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-violet-600/30 text-violet-100 ring-1 ring-violet-500/40'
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
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Raid Popover Filter */}
                <Popover open={raidPopoverOpen} onOpenChange={setRaidPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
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

                <button
                  type="button"
                  aria-pressed={coRaidOnly}
                  onClick={() => setCoRaidOnly((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
                    coRaidOnly
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Đi cùng member</span>
                </button>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm member, char, boss..."
                    className="h-9 w-44 border-white/10 bg-zinc-950/75 pl-8 pr-7 text-xs text-white placeholder-zinc-500 sm:w-52"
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
              totalCounts={totalCounts}
              statusFilter={statusFilter}
              hasExtraFilters={hasExtraFilters}
              onShowAll={() => setStatusFilter('all')}
              onResetFilters={handleResetFilters}
            />
          ) : (
            <EncounterTimelineList
              encounters={filteredEncounters}
              itemsByKey={view.itemsByKey}
              selectedKeys={selectedKeys}
              onToggleKey={handleToggleKey}
              onSelectEncounterNew={handleSelectMemberNew}
              onClearEncounter={handleClearMember}
              totalCounts={totalCounts}
              statusFilter={statusFilter}
              hasExtraFilters={hasExtraFilters}
              onShowAll={() => setStatusFilter('all')}
              onResetFilters={handleResetFilters}
            />
          )}

          {/* Sticky Floating Apply Footer (centered inside main, shown only when actionable/selected) */}
          {showStickyBar && (
            <div className="sticky bottom-4 z-30 mx-auto max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 admin-glass px-4 py-2.5">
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
                    </p>
                  ) : (
                    <p className="text-zinc-400">
                      Còn <strong className="text-emerald-400">{view.summary.newCount}</strong> clear mới chưa chọn ghi.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {view.summary.newCount > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAllNew}
                      className="h-8 border-white/10 bg-zinc-900/80 text-xs text-emerald-300 hover:bg-zinc-800"
                    >
                      Chọn tất cả mới
                    </Button>
                  )}
                  {selectionStats.total > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearAllSelection}
                      className="h-8 border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800"
                    >
                      Bỏ chọn
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={selectionStats.total === 0 || applyMutation.isPending}
                    onClick={handleApplySelected}
                    className={`h-8 gap-1.5 px-3.5 text-xs font-semibold text-white ${
                      selectionStats.overwriteCount > 0
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    {applyMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
