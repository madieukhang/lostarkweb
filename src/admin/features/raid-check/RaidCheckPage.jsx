import { AlertCircle, Database, RefreshCw, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import MemberRaidCard from './components/MemberRaidCard';
import RaidCheckFilters from './components/RaidCheckFilters';
import RaidKpiBar from './components/RaidKpiBar';
import { useRaidCheckOverview } from './queries';
import {
  computeMemberFilterOptions,
  computeRaidBreakdown,
  computeRaidCheckSummary,
  filterRaidCheckMembers,
  normalizeStatusFilter,
} from './selectors';

export default function RaidCheckPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [expandAllOverride, setExpandAllOverride] = useState(null);

  const { data: response, isLoading, isFetching, isError, error, refetch } = useRaidCheckOverview();

  const filters = useMemo(
    () => ({
      userId: searchParams.get('user') || '',
      accountKey: searchParams.get('account') || '',
      raidId: searchParams.get('raid') || '',
      status: normalizeStatusFilter(searchParams.get('status') || 'all'),
    }),
    [searchParams],
  );

  const updateFilters = (patch) => {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams();
    if (next.userId) params.set('user', next.userId);
    if (next.userId && next.accountKey) params.set('account', next.accountKey);
    if (next.raidId) params.set('raid', next.raidId);
    if (next.status && next.status !== 'all') params.set('status', next.status);
    setSearchParams(params, { replace: true });
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const allMembers = response?.data?.members || [];
  const raidOptions = response?.data?.raidOptions || [];
  const meta = response?.meta || {};

  const selectedMember = useMemo(
    () => (filters.userId ? allMembers.find((m) => m.discordId === filters.userId) || null : null),
    [allMembers, filters.userId],
  );

  const memberOptions = useMemo(
    () => computeMemberFilterOptions(allMembers, { raidId: filters.raidId }),
    [allMembers, filters.raidId],
  );

  const filteredMembers = useMemo(
    () => filterRaidCheckMembers(allMembers, filters),
    [allMembers, filters],
  );

  const summary = useMemo(
    () => computeRaidCheckSummary(filteredMembers),
    [filteredMembers],
  );

  const breakdown = useMemo(
    () =>
      computeRaidBreakdown(allMembers, raidOptions, {
        userId: filters.userId,
        accountKey: filters.accountKey,
      }),
    [allMembers, raidOptions, filters.userId, filters.accountKey],
  );

  // Default expand when filtering to a single user or a specific raid/status;
  // collapse by default on full overview so managers can scan easily.
  const autoExpandedByFilter = Boolean(filters.userId || filters.raidId);

  const isMemberExpanded = (discordId) => {
    if (expandAllOverride !== null) return expandAllOverride;
    if (expandedIds.has(discordId)) return !autoExpandedByFilter;
    return autoExpandedByFilter;
  };

  const toggleMemberCard = (discordId) => {
    if (expandAllOverride !== null) {
      const nextSet = new Set();
      for (const m of filteredMembers) {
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
    filteredMembers.length > 0 && filteredMembers.every((m) => isMemberExpanded(m.discordId));

  const toggleExpandAll = () => {
    setExpandedIds(new Set());
    setExpandAllOverride(!allExpanded);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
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
      </div>

      <RaidKpiBar
        summary={summary}
        breakdown={breakdown}
        meta={meta}
        selectedRaidId={filters.raidId}
        onSelectRaidId={(raidId) => updateFilters({ raidId })}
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
        visibleCount={filteredMembers.length}
      />

      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-900/60 px-4 py-14 text-center">
          <SearchX className="h-8 w-8 text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            Không có member hoặc raid nào khớp bộ lọc hiện tại
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Thử đổi trạng thái hoặc đặt lại bộ lọc để xem toàn bộ danh sách.
          </p>
          {(filters.userId || filters.raidId || filters.status !== 'all') && (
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
        <div className="space-y-3">
          {filteredMembers.map((member) => (
            <MemberRaidCard
              key={member.discordId}
              member={member}
              expanded={isMemberExpanded(member.discordId)}
              onToggle={() => toggleMemberCard(member.discordId)}
              nowMs={nowMs}
            />
          ))}
        </div>
      )}
    </div>
  );
}
