import { AlertCircle, Coins, Eye, RefreshCw, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import MemberDetailDrawer from '../raid-check/components/MemberDetailDrawer';
import { loadHiddenMemberIds, saveHiddenMemberIds } from '../raid-check/hiddenMembers';
import GoldFilters from './components/GoldFilters';
import GoldKpiBar from './components/GoldKpiBar';
import GoldMemberCard from './components/GoldMemberCard';
import { useGoldOverview } from './queries';
import {
  computeGoldSummary,
  filterAndSortGoldMembers,
  normalizeGoldFilter,
  normalizeGoldSort,
} from './selectors';

export default function GoldPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [hiddenIds, setHiddenIds] = useState(() => loadHiddenMemberIds());
  const [showHidden, setShowHidden] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [expandAllOverride, setExpandAllOverride] = useState(null);
  const [manageMemberId, setManageMemberId] = useState(null);

  const { data: response, isLoading, isFetching, isError, error, refetch } = useGoldOverview();

  const search = searchParams.get('q') || '';
  const filter = normalizeGoldFilter(searchParams.get('filter') || 'all');
  const sortBy = normalizeGoldSort(searchParams.get('sort') || 'remaining_desc');

  const updateParams = (patch) => {
    const nextQ = patch.q !== undefined ? patch.q : search;
    const nextFilter = patch.filter !== undefined ? normalizeGoldFilter(patch.filter) : filter;
    const nextSort = patch.sort !== undefined ? normalizeGoldSort(patch.sort) : sortBy;

    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ);
    if (nextFilter !== 'all') params.set('filter', nextFilter);
    if (nextSort !== 'remaining_desc') params.set('sort', nextSort);
    setSearchParams(params, { replace: true });
  };

  const resetFilters = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(null);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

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
  const summary = useMemo(() => computeGoldSummary(activeMembers), [activeMembers]);

  const filteredMembers = useMemo(
    () => filterAndSortGoldMembers(poolMembers, { search, filter, sortBy }),
    [poolMembers, search, filter, sortBy],
  );

  const hasSpecificFilter = Boolean(search.trim()) || filter !== 'all';

  const defaultExpanded = (member) => {
    if (hasSpecificFilter && filteredMembers.length <= 6) return true;
    return false;
  };

  const isMemberExpanded = (member) => {
    if (expandAllOverride !== null) return expandAllOverride;
    if (expandedIds.has(member.discordId)) return !defaultExpanded(member);
    return defaultExpanded(member);
  };

  const allExpanded =
    filteredMembers.length > 0 && filteredMembers.every((m) => isMemberExpanded(m));

  const toggleMemberExpand = (discordId) => {
    setExpandAllOverride(null);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(discordId)) next.delete(discordId);
      else next.add(discordId);
      return next;
    });
  };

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

  const manageMember = useMemo(
    () => (manageMemberId ? allMembers.find((m) => m.discordId === manageMemberId) || null : null),
    [allMembers, manageMemberId],
  );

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
              <h2 className="font-semibold text-white">Không tải được dữ liệu Gold Overview</h2>
              <p className="mt-1 text-xs text-red-200/90">
                {error?.message || 'Đã xảy ra lỗi khi truy vấn dữ liệu gold từ MongoDB.'}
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
            Gold &amp; Economy Overview
          </h1>
          <p className="text-xs text-zinc-400">
            Tổng hợp gold tuần toàn guild (tách rõ Unbound &amp; Bound 🔒, cảnh báo cấu hình Earner/Slot).
            {meta.resetKey && (
              <span className="ml-1.5 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                {meta.resetKey}
              </span>
            )}
          </p>
        </div>
      </div>

      <GoldKpiBar
        summary={summary}
        activeFilter={filter}
        onFilterAnomalies={() =>
          updateParams({ filter: filter === 'anomalies' ? 'all' : 'anomalies' })
        }
      />

      <GoldFilters
        search={search}
        filter={filter}
        sortBy={sortBy}
        hiddenCount={hiddenMembers.length}
        showHidden={showHidden}
        allExpanded={allExpanded}
        isFetching={isFetching}
        onSearchChange={(q) => updateParams({ q })}
        onFilterChange={(nextFilter) => updateParams({ filter: nextFilter })}
        onSortChange={(nextSort) => updateParams({ sort: nextSort })}
        onToggleShowHidden={() => setShowHidden((v) => !v)}
        onToggleExpandAll={toggleExpandAll}
        onRefresh={() => refetch()}
      />

      {showHidden && (
        <div className="flex items-center justify-between rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs text-violet-200">
          <span className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5" />
            <span>Đang xem {hiddenMembers.length} member đã ẩn (đồng bộ với Raid Check).</span>
          </span>
          <button
            type="button"
            onClick={() => setShowHidden(false)}
            className="font-medium text-violet-300 underline-offset-2 hover:underline"
          >
            Quay lại danh sách chính
          </button>
        </div>
      )}

      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-[#111114] px-6 py-12 text-center">
          {hasSpecificFilter ? (
            <>
              <SearchX className="h-8 w-8 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Không có member nào khớp bộ lọc hiện tại
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="mt-3 border-zinc-700 bg-zinc-900 text-xs text-zinc-200"
              >
                Xóa bộ lọc
              </Button>
            </>
          ) : (
            <>
              <Coins className="h-8 w-8 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-200">Chưa có dữ liệu Gold</p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredMembers.map((member) => (
            <GoldMemberCard
              key={member.discordId}
              member={member}
              expanded={isMemberExpanded(member)}
              isHidden={hiddenIds.has(member.discordId)}
              onToggleExpand={() => toggleMemberExpand(member.discordId)}
              onToggleHidden={toggleHiddenMember}
              onManageRoster={(m) => setManageMemberId(m.discordId)}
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
