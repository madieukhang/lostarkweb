import { AlertCircle, Database, Eye, EyeOff, HardDrive, Plus, RefreshCw, SearchX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import BibleRosterModal from './components/BibleRosterModal';
import MemberDetailDrawer from './components/MemberDetailDrawer';
import MemberRaidCard from './components/MemberRaidCard';
import QuickTickDock from './components/QuickTickDock';
import RaidCheckFilters from './components/RaidCheckFilters';
import RaidKpiBar from './components/RaidKpiBar';
import RaidMatrixView from './components/RaidMatrixView';
import TeamBuilderView from './components/TeamBuilderView';
import { loadHiddenMemberIds, saveHiddenMemberIds } from './hiddenMembers';
import {
  useInvalidateAdminRaidQueries,
  useRaidCheckOverview,
  useRaidSetBatchMutation,
  useRaidSetMutation,
} from './queries';
import {
  chunkQuickTickItemsByMember,
  reconcileQuickTickDraft,
  summarizeQuickTickDraft,
  toggleQuickTickCharacter,
  toggleQuickTickRaid,
} from './quickTick';
import { buildDiscordRaidReminder, copyTextToClipboard } from './reminder';
import {
  computeMemberFilterOptions,
  computeRaidBreakdown,
  computeRaidCheckSummary,
  filterRaidCheckMembers,
  normalizeCharSort,
  normalizeMemberSort,
  normalizeRaidIds,
  normalizeStatusFilter,
  sortRaidCheckMembers,
} from './selectors';

const VIEW_MODE_STORAGE_KEY = 'lostark_admin_raid_view_mode_v3';
const SORT_PREF_STORAGE_KEY = 'lostark_admin_raid_sort_v1';
const QUICK_TICK_CHUNK_SIZE = 100;

function loadInitialViewMode() {
  if (typeof window === 'undefined') return 'cards';
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === 'team') return 'team';
    if (window.innerWidth < 640) return 'cards';
    return saved === 'matrix' ? 'matrix' : 'cards';
  } catch {
    return 'cards';
  }
}

function loadInitialSortPrefs() {
  const defaults = { memberSort: 'pending_desc', charSort: 'cp_desc' };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SORT_PREF_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      memberSort: normalizeMemberSort(parsed?.memberSort),
      charSort: normalizeCharSort(parsed?.charSort),
    };
  } catch {
    return defaults;
  }
}

export default function RaidCheckPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [expandAllOverride, setExpandAllOverride] = useState(null);
  const [hiddenIds, setHiddenIds] = useState(() => loadHiddenMemberIds());
  const [showHidden, setShowHidden] = useState(false);
  const [viewMode, setViewMode] = useState(() => loadInitialViewMode());
  const [sortPrefs, setSortPrefs] = useState(() => loadInitialSortPrefs());
  const [teamDraft, setTeamDraft] = useState(() => ({
    raidId: '',
    pickedKeys: new Set(),
  }));
  const [detailMemberId, setDetailMemberId] = useState(null);
  const [busyRaidKey, setBusyRaidKey] = useState(null);
  const [addRosterOpen, setAddRosterOpen] = useState(false);
  const [quickTickMode, setQuickTickMode] = useState(false);
  const [stagedMap, setStagedMap] = useState(() => new Map());
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const batchSaveInFlightRef = useRef(false);

  const { data: response, isLoading, isFetching, isError, error, refetch } = useRaidCheckOverview();
  const raidSetMutation = useRaidSetMutation();
  const raidSetBatchMutation = useRaidSetBatchMutation();
  const invalidateAdminRaidQueries = useInvalidateAdminRaidQueries();

  const filters = useMemo(
    () => ({
      userId: searchParams.get('user') || '',
      accountKey: searchParams.get('account') || '',
      raidIds: normalizeRaidIds(searchParams.get('raid') || ''),
      status: normalizeStatusFilter(searchParams.get('status') || 'all'),
    }),
    [searchParams],
  );
  const raidIdsKey = filters.raidIds.join(',');

  const updateFilters = (patch) => {
    const next = {
      ...filters,
      ...patch,
      raidIds: normalizeRaidIds(
        patch.raidIds !== undefined ? patch.raidIds : filters.raidIds,
        patch.raidId,
      ),
    };
    const nextRaidIdsKey = next.raidIds.join(',');
    if (nextRaidIdsKey !== raidIdsKey || next.userId !== filters.userId) {
      setExpandedIds(new Set());
      setExpandAllOverride(null);
    }
    const params = new URLSearchParams();
    if (next.userId) params.set('user', next.userId);
    if (next.userId && next.accountKey) params.set('account', next.accountKey);
    if (next.raidIds.length > 0) params.set('raid', nextRaidIdsKey);
    if (next.status && next.status !== 'all') params.set('status', next.status);
    setSearchParams(params, { replace: true });
  };

  const toggleRaidId = (raidId) => {
    if (!raidId) {
      updateFilters({ raidIds: [] });
      return;
    }
    const exists = filters.raidIds.includes(raidId);
    const nextRaidIds = exists
      ? filters.raidIds.filter((id) => id !== raidId)
      : [...filters.raidIds, raidId];
    updateFilters({ raidIds: nextRaidIds });
  };

  const resetFilters = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(null);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  useEffect(() => {
    setExpandedIds(new Set());
    setExpandAllOverride(null);
  }, [raidIdsKey, filters.userId]);

  const handleChangeViewMode = (mode) => {
    const next = mode === 'matrix' || mode === 'team' ? mode : 'cards';
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  };

  const handleChangeSort = (patch) => {
    setSortPrefs((prev) => {
      const next = {
        memberSort: normalizeMemberSort(patch?.memberSort ?? prev.memberSort),
        charSort: normalizeCharSort(patch?.charSort ?? prev.charSort),
      };
      try {
        window.localStorage.setItem(SORT_PREF_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return next;
    });
  };

  const allMembers = response?.data?.members || [];
  const raidOptions = response?.data?.raidOptions || [];
  const meta = response?.meta || {};

  useEffect(() => {
    setStagedMap((prev) => reconcileQuickTickDraft(prev, allMembers));
  }, [allMembers]);

  const quickTickSummary = useMemo(() => summarizeQuickTickDraft(stagedMap), [stagedMap]);

  useEffect(() => {
    if (quickTickSummary.total === 0) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [quickTickSummary.total]);

  const handleToggleQuickTickMode = () => {
    setQuickTickMode((prev) => !prev);
  };

  const handleQuickToggleRaid = ({ member, account, character, raid }) => {
    if (batchSaveInFlightRef.current) return;
    if (!quickTickMode) setQuickTickMode(true);
    setStagedMap((prev) => toggleQuickTickRaid(prev, { member, account, character, raid }));
  };

  const handleQuickToggleCharacter = ({ member, account, character, raids }) => {
    if (batchSaveInFlightRef.current) return;
    if (!quickTickMode) setQuickTickMode(true);
    setStagedMap((prev) =>
      toggleQuickTickCharacter(prev, { member, account, character, raids }),
    );
  };

  const handleRemoveStagedItem = (key) => {
    if (batchSaveInFlightRef.current) return;
    setStagedMap((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  };

  const handleClearStaged = () => {
    if (batchSaveInFlightRef.current) return;
    setStagedMap(new Map());
  };

  const handleSaveQuickTickBatch = async () => {
    if (quickTickSummary.total === 0 || batchSaveInFlightRef.current) return;
    batchSaveInFlightRef.current = true;
    setIsBatchSaving(true);

    // Clear previous per-item errors before retrying
    setStagedMap((prev) => {
      let cleared = false;
      const next = new Map();
      for (const [k, item] of prev.entries()) {
        if (item.lastError) {
          cleared = true;
          const rest = { ...item };
          delete rest.lastError;
          next.set(k, rest);
        } else {
          next.set(k, item);
        }
      }
      return cleared ? next : prev;
    });

    const payloadItems = quickTickSummary.items.map((item) => ({
      key: item.key,
      discordId: item.discordId,
      accountKey: item.accountKey,
      accountName: item.accountName,
      characterId: item.characterId,
      characterName: item.characterName,
      raidKey: item.raidKey,
      modeKey: item.modeKey,
      action: item.action,
    }));

    const chunks = chunkQuickTickItemsByMember(payloadItems, QUICK_TICK_CHUNK_SIZE);

    let appliedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    let weekRolledOver = false;
    const touchedMembers = new Set();
    const removableKeys = new Set();
    const failedMessageByKey = new Map();
    let chunkErrMessage = '';

    try {
      for (const chunk of chunks) {
        try {
          const res = await raidSetBatchMutation.mutateAsync({
            items: chunk,
            expectedResetKey: meta.resetKey || undefined,
          });
          const data = res?.data || {};
          const appliedList = Array.isArray(data.applied) ? data.applied : [];
          const skippedList = Array.isArray(data.skipped) ? data.skipped : [];
          const failedList = Array.isArray(data.failed) ? data.failed : [];

          appliedCount += appliedList.length;
          skippedCount += skippedList.length;
          failedCount += failedList.length;

          for (const a of appliedList) {
            if (a.discordId) touchedMembers.add(a.discordId);
            if (a.key) removableKeys.add(a.key);
          }
          for (const sk of skippedList) {
            if (sk.key) removableKeys.add(sk.key);
          }
          for (const fl of failedList) {
            if (fl.reason === 'WEEK_ROLLED_OVER') weekRolledOver = true;
            if (fl.key) {
              failedMessageByKey.set(fl.key, fl.message || fl.reason || 'Lỗi khi lưu.');
            }
          }
          if (weekRolledOver) break;
        } catch (err) {
          if (err?.code === 'WEEK_ROLLED_OVER') {
            weekRolledOver = true;
          }
          const msg = err?.message || 'Lỗi khi lưu thay đổi hàng loạt.';
          chunkErrMessage = msg;
          for (const it of chunk) {
            if (it?.key && !failedMessageByKey.has(it.key)) {
              failedMessageByKey.set(it.key, msg);
            }
          }
          break;
        }
      }

      if (removableKeys.size > 0 || failedMessageByKey.size > 0) {
        setStagedMap((prev) => {
          const next = new Map(prev);
          for (const k of removableKeys) next.delete(k);
          for (const [k, message] of failedMessageByKey.entries()) {
            const current = next.get(k);
            if (current) {
              next.set(k, { ...current, lastError: message });
            }
          }
          return next;
        });
      }

      if (appliedCount > 0 || skippedCount > 0 || weekRolledOver) {
        invalidateAdminRaidQueries([...touchedMembers]);
      }

      if (weekRolledOver) {
        toast.error('Đã sang tuần reset mới — đang tải lại dữ liệu trước khi lưu tiếp.');
      } else if (chunkErrMessage && appliedCount === 0 && skippedCount === 0) {
        toast.error(chunkErrMessage);
      } else if (failedCount > 0 || chunkErrMessage) {
        toast.warning(
          `Đã lưu ${appliedCount} raid (${touchedMembers.size} member)${
            skippedCount > 0 ? ` · bỏ qua ${skippedCount} đã khớp` : ''
          }${failedCount > 0 ? ` · ${failedCount} mục lỗi (xem chi tiết trong nút Xem)` : ''}${
            chunkErrMessage ? ` · ${chunkErrMessage}` : ''
          }`,
        );
      } else if (appliedCount > 0) {
        toast.success(
          `Đã lưu ${appliedCount} thay đổi raid cho ${touchedMembers.size} member${
            skippedCount > 0 ? ` (bỏ qua ${skippedCount} đã khớp)` : ''
          }.`,
        );
      } else if (skippedCount > 0) {
        toast.info(`Cả ${skippedCount} mục đã ở trạng thái tương ứng trong DB.`);
      }
    } finally {
      batchSaveInFlightRef.current = false;
      setIsBatchSaving(false);
    }
  };

  useEffect(() => {
    if (!detailMemberId) return;
    if (!isLoading && !allMembers.some((m) => m.discordId === detailMemberId)) {
      setDetailMemberId(null);
    }
  }, [allMembers, detailMemberId, isLoading]);

  const handleRaidSet = async ({ member, account, character, raid, action, gate }) => {
    const key = `${member.discordId}:${account.accountKey}:${character.id}:${raid.raidKey}`;
    setBusyRaidKey(key);
    try {
      await raidSetMutation.mutateAsync({
        discordId: member.discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
        characterId: character.id,
        characterName: character.name,
        raidKey: raid.raidKey,
        modeKey: raid.modeKey,
        action,
        gate: gate || undefined,
        expectedResetKey: meta.resetKey || undefined,
      });

      const actionText =
        action === 'complete'
          ? 'Complete'
          : action === 'reset'
            ? 'Reset'
            : `Clear tới ${gate}`;
      toast.success(`${character.name} · ${raid.label}: ${actionText}`);
    } catch (err) {
      toast.error(err?.message || 'Cập nhật tiến độ raid thất bại.');
    } finally {
      setBusyRaidKey((prev) => (prev === key ? null : prev));
    }
  };

  const activeMembers = useMemo(
    () => allMembers.filter((m) => !hiddenIds.has(m.discordId)),
    [allMembers, hiddenIds],
  );

  const hiddenMembers = useMemo(
    () => allMembers.filter((m) => hiddenIds.has(m.discordId)),
    [allMembers, hiddenIds],
  );

  const viewingHidden = showHidden && hiddenMembers.length > 0;

  const updateHiddenIds = (updater) => {
    setHiddenIds((prev) => {
      const next = updater(prev);
      saveHiddenMemberIds(next);
      return next;
    });
  };

  const unhideMember = (discordId) => {
    updateHiddenIds((prev) => {
      const next = new Set(prev);
      next.delete(discordId);
      if (next.size === 0) setShowHidden(false);
      return next;
    });
  };

  const hideMember = (member) => {
    updateHiddenIds((prev) => {
      const next = new Set(prev);
      next.add(member.discordId);
      return next;
    });
    if (filters.userId === member.discordId) {
      updateFilters({ userId: '', accountKey: '' });
    }
    toast(`Đã ẩn ${member.displayName} khỏi Raid Check`, {
      action: {
        label: 'Hoàn tác',
        onClick: () => unhideMember(member.discordId),
      },
    });
  };

  const unhideAllMembers = () => {
    const empty = new Set();
    saveHiddenMemberIds(empty);
    setHiddenIds(empty);
    setShowHidden(false);
  };

  const handleCopyReminder = async (member) => {
    const text = buildDiscordRaidReminder(member);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy nhắc raid Discord cho ${member.displayName}`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  const selectedMember = useMemo(
    () => (filters.userId ? activeMembers.find((m) => m.discordId === filters.userId) || null : null),
    [activeMembers, filters.userId],
  );

  const detailMember = useMemo(
    () => (detailMemberId ? allMembers.find((m) => m.discordId === detailMemberId) || null : null),
    [allMembers, detailMemberId],
  );

  const memberOptions = useMemo(
    () => computeMemberFilterOptions(activeMembers, { raidIds: filters.raidIds }),
    [activeMembers, filters.raidIds],
  );

  const filteredMembers = useMemo(
    () => filterRaidCheckMembers(activeMembers, filters),
    [activeMembers, filters],
  );

  const sortedMembers = useMemo(
    () => sortRaidCheckMembers(filteredMembers, sortPrefs),
    [filteredMembers, sortPrefs],
  );

  const teamBuilderMembers = useMemo(
    () =>
      filterRaidCheckMembers(activeMembers, {
        userId: filters.userId,
        accountKey: filters.accountKey,
      }),
    [activeMembers, filters.userId, filters.accountKey],
  );

  const summary = useMemo(
    () => computeRaidCheckSummary(sortedMembers),
    [sortedMembers],
  );

  const breakdown = useMemo(
    () =>
      computeRaidBreakdown(activeMembers, raidOptions, {
        userId: filters.userId,
        accountKey: filters.accountKey,
      }),
    [activeMembers, raidOptions, filters.userId, filters.accountKey],
  );

  const visibleList = viewingHidden ? hiddenMembers : sortedMembers;

  // Default expand when filtering to a single user or a specific raid/status;
  // collapse by default on full overview so managers can scan easily.
  const hasRaidFilter = filters.raidIds.length > 0;
  const autoExpandedByFilter = !viewingHidden && Boolean(filters.userId || hasRaidFilter);
  const defaultRosterExpanded =
    (!viewingHidden && hasRaidFilter) || expandAllOverride === true;
  const rosterResetKey = `${viewingHidden ? 'hidden' : 'active'}|${raidIdsKey}|${filters.userId}|${
    expandAllOverride === null ? 'auto' : String(expandAllOverride)
  }`;

  const isMemberExpanded = (discordId) => {
    if (expandAllOverride !== null) return expandAllOverride;
    if (expandedIds.has(discordId)) return !autoExpandedByFilter;
    return autoExpandedByFilter;
  };

  const toggleMemberCard = (discordId) => {
    if (expandAllOverride !== null) {
      const nextSet = new Set();
      for (const m of visibleList) {
        const current = expandAllOverride;
        const target = m.discordId === discordId ? !current : current;
        if (target !== autoExpandedByFilter) nextSet.add(m.discordId);
      }
      setExpandAllOverride(null);
      setExpandedIds(nextSet);
      return;
    }

    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(discordId)) next.delete(discordId);
      else next.add(discordId);
      return next;
    });
  };

  const allExpanded =
    visibleList.length > 0 && visibleList.every((m) => isMemberExpanded(m.discordId));

  const toggleExpandAll = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(!allExpanded);
  };

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid gap-3 lg:grid-cols-12">
          <Skeleton className="h-44 rounded-2xl lg:col-span-5" />
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl sm:col-span-2" />
          </div>
        </div>
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    const isConfigErr = error?.code === 'CONFIG_ERROR';
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-100">
        <div className="flex items-start gap-3">
          {isConfigErr ? (
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          )}
          <div className="space-y-2">
            <h2 className="font-semibold text-white">
              {isConfigErr ? 'Chưa cấu hình database Raid' : 'Không thể tải dữ liệu Raid Check'}
            </h2>
            <p className="text-xs leading-relaxed text-red-200/90">{error?.message}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => refetch()}
              className="mt-2 gap-1.5 border-red-400/40 bg-red-500/20 text-xs text-white hover:bg-red-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử lại</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const nowMs = meta.generatedAt || Date.now();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Raid Check Overview
          </h1>
          <p className="text-xs text-zinc-400">
            Theo dõi tiến độ raid tuần (iLvl ≥ 1720 · 3 slot gold · bỏ qua Solo &amp; Hidden).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 border-white/10 bg-zinc-900/80 px-3 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <Link to="/admin/local-sync" title="Đọc LOA Logs (encounters.db)">
              <HardDrive className="h-3.5 w-3.5 text-violet-400" />
              <span>LOA Logs</span>
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setAddRosterOpen(true)}
            className="h-9 gap-1.5 bg-violet-600 px-3 text-xs font-medium text-white shadow-sm hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm Roster</span>
          </Button>
        </div>
      </div>

      <RaidKpiBar
        summary={summary}
        breakdown={breakdown}
        meta={meta}
        selectedRaidIds={filters.raidIds}
        onToggleRaidId={toggleRaidId}
        onClearRaids={() => updateFilters({ raidIds: [] })}
      />

      <RaidCheckFilters
        memberOptions={memberOptions}
        selectedMember={selectedMember}
        raidOptions={raidOptions}
        filters={filters}
        onChangeFilter={updateFilters}
        onResetFilters={resetFilters}
        allExpanded={allExpanded}
        onToggleExpandAll={toggleExpandAll}
        onRefreshData={() => refetch()}
        isFetching={isFetching}
        visibleCount={visibleList.length}
        hiddenCount={hiddenMembers.length}
        showHidden={viewingHidden}
        onToggleShowHidden={() => setShowHidden((v) => !v)}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        memberSort={sortPrefs.memberSort}
        charSort={sortPrefs.charSort}
        onChangeSort={handleChangeSort}
        quickTickMode={quickTickMode}
        quickTickCount={quickTickSummary.total}
        onToggleQuickTick={handleToggleQuickTickMode}
      />

      {viewingHidden ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-100">
            <div className="flex items-center gap-2">
              <EyeOff className="h-4 w-4 shrink-0 text-violet-300" />
              <span>
                Đang xem <strong>{hiddenMembers.length}</strong> member đã ẩn — chỉ lưu trên trình duyệt này, không sửa dữ liệu DB. Các member này không được tính vào KPI.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowHidden(false)}
                className="h-7 border-violet-400/30 bg-zinc-900/70 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                Quay lại danh sách
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={unhideAllMembers}
                className="h-7 gap-1 bg-violet-600 text-xs text-white hover:bg-violet-500"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Hiện lại tất cả</span>
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {hiddenMembers.map((member) => (
              <MemberRaidCard
                key={member.discordId}
                member={member}
                expanded={isMemberExpanded(member.discordId)}
                onToggle={() => toggleMemberCard(member.discordId)}
                nowMs={nowMs}
                isHidden
                onToggleHidden={() => unhideMember(member.discordId)}
                onOpenDetail={() => setDetailMemberId(member.discordId)}
                onCopyReminder={() => handleCopyReminder(member)}
                selectedRaidIds={filters.raidIds}
                onToggleRaidId={toggleRaidId}
                onRaidSet={handleRaidSet}
                busyRaidKey={busyRaidKey}
                defaultRosterExpanded={defaultRosterExpanded}
                rosterResetKey={rosterResetKey}
                quickTickMode={quickTickMode}
                isBatchSaving={isBatchSaving}
                stagedMap={stagedMap}
                stagedMemberCount={quickTickSummary.stagedByMember.get(member.discordId) || 0}
                stagedByAccount={quickTickSummary.stagedByAccount}
                onQuickToggleRaid={handleQuickToggleRaid}
                onQuickToggleCharacter={handleQuickToggleCharacter}
              />
            ))}
          </div>
        </div>
      ) : viewMode === 'team' ? (
        teamBuilderMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-900/60 px-4 py-14 text-center">
            <SearchX className="h-8 w-8 text-zinc-500" />
            <p className="mt-3 text-sm font-medium text-zinc-200">
              Không có member nào khớp bộ lọc hiện tại
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Thử đổi member hoặc đặt lại bộ lọc để xếp team.
            </p>
            {(filters.userId || hasRaidFilter || filters.status !== 'all') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="mt-4 border-zinc-700 bg-zinc-900 text-xs text-zinc-200"
              >
                Đặt lại bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <TeamBuilderView
            members={teamBuilderMembers}
            breakdown={breakdown}
            selectedRaidIds={filters.raidIds}
            persistedRaidId={teamDraft.raidId}
            onChangePersistedRaidId={(raidId) =>
              setTeamDraft((prev) =>
                prev.raidId === raidId ? prev : { raidId, pickedKeys: new Set() },
              )
            }
            pickedKeys={teamDraft.pickedKeys}
            onChangePickedKeys={(updater) =>
              setTeamDraft((prev) => ({
                ...prev,
                pickedKeys: typeof updater === 'function' ? updater(prev.pickedKeys) : updater,
              }))
            }
            onSelectSingleRaid={(raidId) => updateFilters({ raidIds: raidId ? [raidId] : [] })}
            onOpenMemberDetail={(discordId) => setDetailMemberId(discordId)}
            onRaidSet={handleRaidSet}
            busyRaidKey={busyRaidKey}
          />
        )
      ) : filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-900/60 px-4 py-14 text-center">
          <SearchX className="h-8 w-8 text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            Không có member hoặc raid nào khớp bộ lọc hiện tại
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Thử đổi trạng thái hoặc đặt lại bộ lọc để xem toàn bộ danh sách.
          </p>
          {(filters.userId || hasRaidFilter || filters.status !== 'all') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="mt-4 border-zinc-700 bg-zinc-900 text-xs text-zinc-200"
            >
              Đặt lại bộ lọc
            </Button>
          )}
        </div>
      ) : viewMode === 'matrix' ? (
        <RaidMatrixView
          members={sortedMembers}
          breakdown={breakdown}
          selectedRaidIds={filters.raidIds}
          onToggleRaidId={toggleRaidId}
          onOpenMemberDetail={(discordId) => setDetailMemberId(discordId)}
          onRaidSet={handleRaidSet}
          busyRaidKey={busyRaidKey}
          quickTickMode={quickTickMode}
          isBatchSaving={isBatchSaving}
          stagedMap={stagedMap}
          onQuickToggleRaid={handleQuickToggleRaid}
          onQuickToggleCharacter={handleQuickToggleCharacter}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Clear</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span>Partial</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-zinc-500" />
                <span>Chưa clear</span>
              </span>
            </div>
            <span className="font-mono tabular-nums text-zinc-400">
              {sortedMembers.length} member
            </span>
          </div>

          {sortedMembers.map((member) => (
            <MemberRaidCard
              key={member.discordId}
              member={member}
              expanded={isMemberExpanded(member.discordId)}
              onToggle={() => toggleMemberCard(member.discordId)}
              nowMs={nowMs}
              isHidden={false}
              onToggleHidden={() => hideMember(member)}
              onOpenDetail={() => setDetailMemberId(member.discordId)}
              onCopyReminder={() => handleCopyReminder(member)}
              selectedRaidIds={filters.raidIds}
              onToggleRaidId={toggleRaidId}
              onRaidSet={handleRaidSet}
              busyRaidKey={busyRaidKey}
              defaultRosterExpanded={defaultRosterExpanded}
              rosterResetKey={rosterResetKey}
              quickTickMode={quickTickMode}
              isBatchSaving={isBatchSaving}
              stagedMap={stagedMap}
              stagedMemberCount={quickTickSummary.stagedByMember.get(member.discordId) || 0}
              stagedByAccount={quickTickSummary.stagedByAccount}
              onQuickToggleRaid={handleQuickToggleRaid}
              onQuickToggleCharacter={handleQuickToggleCharacter}
            />
          ))}
        </div>
      )}

      {(quickTickSummary.total > 0 || (quickTickMode && (viewingHidden || viewMode !== 'team'))) && (
        <QuickTickDock
          summary={quickTickSummary}
          isSaving={isBatchSaving}
          onRemoveItem={handleRemoveStagedItem}
          onClearAll={handleClearStaged}
          onExitMode={() => setQuickTickMode(false)}
          onSave={handleSaveQuickTickBatch}
        />
      )}

      <MemberDetailDrawer
        member={detailMember}
        nowMs={nowMs}
        isHidden={detailMember ? hiddenIds.has(detailMember.discordId) : false}
        onClose={() => setDetailMemberId(null)}
        onRaidSet={handleRaidSet}
        busyRaidKey={busyRaidKey}
        onToggleHidden={
          detailMember
            ? () => {
                if (hiddenIds.has(detailMember.discordId)) {
                  unhideMember(detailMember.discordId);
                } else {
                  hideMember(detailMember);
                  setDetailMemberId(null);
                }
              }
            : undefined
        }
      />
      <BibleRosterModal
        open={addRosterOpen}
        mode="add"
        onClose={() => setAddRosterOpen(false)}
      />
    </div>
  );
}
