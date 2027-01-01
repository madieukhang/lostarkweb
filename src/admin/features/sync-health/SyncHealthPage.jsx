import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Eye, EyeOff, RefreshCw, SearchX, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import MemberDetailDrawer from '../raid-check/components/MemberDetailDrawer';
import { loadHiddenMemberIds, saveHiddenMemberIds } from '../raid-check/hiddenMembers';
import { RAID_CHECK_QUERY_KEY } from '../raid-check/queries';
import { refreshRosterQuick } from './api';
import SyncDiagnosticsPanel from './components/SyncDiagnosticsPanel';
import SyncHealthFilters from './components/SyncHealthFilters';
import SyncHealthKpiBar from './components/SyncHealthKpiBar';
import SyncHealthMemberCard from './components/SyncHealthMemberCard';
import {
  SYNC_HEALTH_QUERY_KEY,
  useQuickRosterRefreshMutation,
  useSyncHealthOverview,
  useUpdateMemberSyncModeMutation,
} from './queries';
import { getSyncModeLabel } from './components/SyncModeSegmentedControl';
import {
  computeSyncHealthSummary,
  filterSyncHealthMembers,
  normalizeHealthFilter,
  normalizeSyncModeFilter,
} from './selectors';

const BATCH_REFRESH_MAX = 5;
const BATCH_REFRESH_PAUSE_MS = 1200;

export default function SyncHealthPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [hiddenIds, setHiddenIds] = useState(() => loadHiddenMemberIds());
  const [showHidden, setShowHidden] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [expandAllOverride, setExpandAllOverride] = useState(null);
  const [manageMemberId, setManageMemberId] = useState(null);
  const [refreshingRosterKey, setRefreshingRosterKey] = useState(null);
  const [updatingSyncMode, setUpdatingSyncMode] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null);
  const batchCancelRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      batchCancelRef.current = true;
    };
  }, []);

  const quickRefreshMutation = useQuickRosterRefreshMutation();
  const updateSyncModeMutation = useUpdateMemberSyncModeMutation();

  const { data: response, isLoading, isFetching, isError, error, refetch } =
    useSyncHealthOverview();

  const search = searchParams.get('q') || '';
  const healthFilter = normalizeHealthFilter(searchParams.get('filter') || 'all');
  const syncMode = normalizeSyncModeFilter(searchParams.get('mode') || 'all');

  const updateParams = (patch) => {
    const nextQ = patch.q !== undefined ? patch.q : search;
    const nextFilter =
      patch.filter !== undefined ? normalizeHealthFilter(patch.filter) : healthFilter;
    const nextMode =
      patch.mode !== undefined ? normalizeSyncModeFilter(patch.mode) : syncMode;

    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ);
    if (nextFilter !== 'all') params.set('filter', nextFilter);
    if (nextMode !== 'all') params.set('mode', nextMode);
    setSearchParams(params, { replace: true });
  };

  const resetFilters = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(null);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  useEffect(() => {
    setExpandedIds(new Set());
    setExpandAllOverride(null);
  }, [healthFilter, syncMode]);

  const allMembers = response?.data?.members || [];
  const meta = response?.meta || {};
  const nowMs = meta.generatedAt || Date.now();

  const activeMembers = useMemo(
    () => allMembers.filter((m) => !hiddenIds.has(m.discordId)),
    [allMembers, hiddenIds],
  );
  const hiddenMembers = useMemo(
    () => allMembers.filter((m) => hiddenIds.has(m.discordId)),
    [allMembers, hiddenIds],
  );

  const poolMembers = showHidden ? hiddenMembers : activeMembers;

  const summary = useMemo(() => computeSyncHealthSummary(activeMembers), [activeMembers]);

  const filteredMembers = useMemo(
    () => filterSyncHealthMembers(poolMembers, { search, healthFilter, syncMode }),
    [poolMembers, search, healthFilter, syncMode],
  );

  const hasSpecificFilter = Boolean(search.trim()) || healthFilter !== 'all' || syncMode !== 'all';

  const defaultExpanded = (member) => {
    if (hasSpecificFilter && filteredMembers.length <= 10) return true;
    return member.healthStatus === 'critical';
  };

  const isMemberExpanded = (member) => {
    if (expandAllOverride !== null) return expandAllOverride;
    if (expandedIds.has(member.discordId)) return !defaultExpanded(member);
    return defaultExpanded(member);
  };

  const staleTargets = useMemo(() => {
    const out = [];
    for (const member of activeMembers) {
      for (const acc of member.accounts || []) {
        if (acc.refreshStale || acc.refreshFailedRecent) {
          out.push({
            discordId: member.discordId,
            displayName: member.displayName,
            accountKey: acc.accountKey,
            accountName: acc.accountName,
          });
        }
      }
    }
    return out;
  }, [activeMembers]);

  const handleChangeSyncMode = async (member, nextMode) => {
    if (!member?.discordId || updatingSyncMode || member.syncMode === nextMode) return;
    setUpdatingSyncMode({ discordId: member.discordId, targetMode: nextMode });
    try {
      const res = await updateSyncModeMutation.mutateAsync({
        discordId: member.discordId,
        syncMode: nextMode,
      });
      const label = getSyncModeLabel(res?.data?.syncMode || nextMode);
      toast.success(`Đã chuyển ${member.displayName} sang ${label}`);
    } catch (err) {
      toast.error(err?.message || `Không thể đổi chế độ đồng bộ của ${member.displayName}.`);
    } finally {
      if (isMountedRef.current) setUpdatingSyncMode(null);
    }
  };

  const handleQuickRefreshRoster = async (member, acc) => {
    const key = `${member.discordId}:${acc.accountKey}`;
    if (refreshingRosterKey || batchProgress) return;
    setRefreshingRosterKey(key);
    try {
      const res = await quickRefreshMutation.mutateAsync({
        discordId: member.discordId,
        accountKey: acc.accountKey,
        accountName: acc.accountName,
      });
      const payload = res?.data || {};
      if (!payload.refreshed) {
        toast.warning(`Không cập nhật được ${acc.accountName}`, {
          description:
            payload.reason === 'ZERO_OVERLAP'
              ? 'Roster từ lostark.bible không khớp nhân vật đã lưu.'
              : 'Không tìm thấy dữ liệu roster hợp lệ từ lostark.bible.',
        });
        return;
      }
      const s = payload.summary || {};
      const notes = [`cập nhật ${s.updatedCount || 0} char`];
      if (s.renamedChars?.length) notes.push(`${s.renamedChars.length} đổi tên`);
      if (s.newChars?.length) notes.push(`${s.newChars.length} char mới`);
      toast.success(`Đã refresh ${acc.accountName}`, {
        description: notes.join(' · '),
      });
    } catch (err) {
      toast.error(err?.message || `Refresh ${acc.accountName} thất bại.`);
    } finally {
      setRefreshingRosterKey(null);
    }
  };

  const handleBatchRefreshStale = async () => {
    if (batchProgress || refreshingRosterKey || staleTargets.length === 0) return;
    const queue = staleTargets.slice(0, BATCH_REFRESH_MAX);
    batchCancelRef.current = false;
    let okCount = 0;
    let failCount = 0;
    let rateLimited = false;

    for (let i = 0; i < queue.length; i += 1) {
      if (batchCancelRef.current) break;
      const target = queue[i];
      const key = `${target.discordId}:${target.accountKey}`;
      setBatchProgress({ done: i, total: queue.length, currentName: target.accountName });
      setRefreshingRosterKey(key);
      try {
        const res = await refreshRosterQuick({
          discordId: target.discordId,
          accountKey: target.accountKey,
          accountName: target.accountName,
        });
        if (res?.data?.refreshed) okCount += 1;
        else failCount += 1;
      } catch (err) {
        failCount += 1;
        if (err?.status === 429) {
          rateLimited = true;
          if (isMountedRef.current) {
            toast.warning('lostark.bible giới hạn tốc độ (429) — đã dừng batch refresh.');
          }
          break;
        }
      }
      if (i < queue.length - 1 && !batchCancelRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, BATCH_REFRESH_PAUSE_MS));
      }
    }

    queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });

    if (!isMountedRef.current) return;
    setRefreshingRosterKey(null);
    setBatchProgress(null);

    if (!rateLimited) {
      const stopped = batchCancelRef.current ? ' (đã dừng sớm)' : '';
      toast.success(`Hoàn tất refresh batch${stopped}`, {
        description: `Thành công: ${okCount} · Không cập nhật: ${failCount}`,
      });
    }
  };

  const manageMember = useMemo(
    () => (manageMemberId ? allMembers.find((m) => m.discordId === manageMemberId) || null : null),
    [allMembers, manageMemberId],
  );

  const toggleMemberExpand = (discordId) => {
    setExpandAllOverride(null);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(discordId)) next.delete(discordId);
      else next.add(discordId);
      return next;
    });
  };

  const allExpanded =
    filteredMembers.length > 0 && filteredMembers.every((m) => isMemberExpanded(m));

  const toggleExpandAll = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(!allExpanded);
  };

  const toggleHiddenMember = (member) => {
    const id = member.discordId;
    const willHide = !hiddenIds.has(id);
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (willHide) next.add(id);
      else next.delete(id);
      saveHiddenMemberIds(next);
      return next;
    });

    toast(willHide ? `Đã ẩn ${member.displayName}` : `Đã hiện lại ${member.displayName}`, {
      description: 'Chỉ áp dụng trên trình duyệt này (đồng bộ với Raid Check).',
      action: {
        label: 'Hoàn tác',
        onClick: () => {
          setHiddenIds((prev) => {
            const reverted = new Set(prev);
            if (willHide) reverted.delete(id);
            else reverted.add(id);
            saveHiddenMemberIds(reverted);
            return reverted;
          });
        },
      },
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
          <Skeleton className="h-32 rounded-2xl bg-zinc-900 lg:col-span-4" />
          <Skeleton className="h-32 rounded-2xl bg-zinc-900 lg:col-span-3" />
          <Skeleton className="h-32 rounded-2xl bg-zinc-900 lg:col-span-2" />
          <Skeleton className="h-32 rounded-2xl bg-zinc-900 lg:col-span-3" />
        </div>
        <Skeleton className="h-14 rounded-2xl bg-zinc-900" />
        <div className="space-y-2.5">
          <Skeleton className="h-16 rounded-xl bg-zinc-900" />
          <Skeleton className="h-16 rounded-xl bg-zinc-900" />
          <Skeleton className="h-16 rounded-xl bg-zinc-900" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-100">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <div className="space-y-3">
            <div>
              <h2 className="font-semibold text-white">Không tải được dữ liệu Sync Health</h2>
              <p className="mt-1 text-xs text-red-200/90">
                {error?.message || 'Đã xảy ra lỗi khi truy vấn dữ liệu sức khỏe đồng bộ.'}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="gap-1.5 border-red-400/40 bg-red-500/10 text-xs text-red-100 hover:bg-red-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử lại</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            Sync &amp; Roster Health
          </h1>
          <p className="text-xs text-zinc-400">
            Theo dõi trạng thái đồng bộ Auto/Local, Public Log tắt, lỗi refresh và biến động roster trong 7 ngày.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {batchProgress ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                batchCancelRef.current = true;
              }}
              className="h-8 gap-1.5 border-amber-400/40 bg-amber-400/12 text-xs text-amber-200 hover:bg-amber-400/20"
            >
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>
                Đang refresh {batchProgress.done + 1}/{batchProgress.total} ({batchProgress.currentName})
              </span>
              <X className="h-3 w-3" />
            </Button>
          ) : (
            staleTargets.length > 0 &&
            !showHidden && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(refreshingRosterKey)}
                onClick={handleBatchRefreshStale}
                className="h-8 gap-1.5 border-violet-500/40 bg-violet-500/10 text-xs text-violet-200 hover:bg-violet-500/20 disabled:opacity-45"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  Refresh roster cũ (tối đa {Math.min(BATCH_REFRESH_MAX, staleTargets.length)})
                </span>
              </Button>
            )
          )}

          {hiddenMembers.length > 0 && showHidden && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowHidden(false)}
              className="h-8 gap-1.5 border-violet-500/40 bg-violet-500/10 text-xs text-violet-200 hover:bg-violet-500/20"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Quay lại danh sách chính</span>
            </Button>
          )}
        </div>
      </div>

      <SyncHealthKpiBar
        summary={summary}
        meta={meta}
        activeHealthFilter={healthFilter}
        activeSyncMode={syncMode}
        onSelectHealthFilter={(next) => {
          setShowHidden(false);
          updateParams({ filter: next });
        }}
        onSelectSyncMode={(next) => {
          setShowHidden(false);
          updateParams({ mode: next });
        }}
      />

      <SyncDiagnosticsPanel diagnostics={response?.data?.diagnostics} nowMs={nowMs} />

      <SyncHealthFilters
        search={search}
        healthFilter={healthFilter}
        syncMode={syncMode}
        onChangeSearch={(q) => updateParams({ q })}
        onChangeHealthFilter={(filter) => updateParams({ filter })}
        onChangeSyncMode={(mode) => updateParams({ mode })}
        onResetFilters={resetFilters}
        allExpanded={allExpanded}
        onToggleExpandAll={toggleExpandAll}
        onRefreshData={() => refetch()}
        isFetching={isFetching}
        visibleCount={filteredMembers.length}
        hiddenCount={hiddenMembers.length}
        showHidden={showHidden}
        onToggleShowHidden={() => setShowHidden((prev) => !prev)}
      />

      {showHidden && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs text-violet-100">
          <span className="flex items-center gap-2">
            <EyeOff className="h-3.5 w-3.5 text-violet-300" />
            Đang xem <strong>{hiddenMembers.length}</strong> member đã ẩn (dùng chung với Raid Check).
          </span>
          <button
            type="button"
            onClick={() => setShowHidden(false)}
            className="font-medium text-violet-300 hover:text-white hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {filteredMembers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#111114] p-10 text-center">
          {hasSpecificFilter ? (
            <>
              <SearchX className="mx-auto h-8 w-8 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Không có member nào khớp bộ lọc hiện tại
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="mt-4 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                Đặt lại bộ lọc
              </Button>
            </>
          ) : (
            <>
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500/80" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Chưa có dữ liệu member để hiển thị
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredMembers.map((member) => (
            <SyncHealthMemberCard
              key={member.discordId}
              member={member}
              nowMs={nowMs}
              expanded={isMemberExpanded(member)}
              isHidden={hiddenIds.has(member.discordId)}
              refreshingRosterKey={refreshingRosterKey}
              updatingSyncMode={updatingSyncMode}
              onToggleExpand={() => toggleMemberExpand(member.discordId)}
              onToggleHidden={toggleHiddenMember}
              onManageRoster={(m) => setManageMemberId(m.discordId)}
              onQuickRefreshRoster={handleQuickRefreshRoster}
              onChangeSyncMode={handleChangeSyncMode}
            />
          ))}
        </div>
      )}

      <MemberDetailDrawer
        member={manageMember}
        nowMs={nowMs}
        rosterOnly
        isHidden={manageMember ? hiddenIds.has(manageMember.discordId) : false}
        onClose={() => setManageMemberId(null)}
        onToggleHidden={manageMember ? () => toggleHiddenMember(manageMember) : undefined}
      />
    </div>
  );
}
