import {
  AlertCircle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns3,
  Copy,
  Crown,
  Database,
  EyeOff,
  Flame,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import MemberDetailDrawer from '../raid-check/components/MemberDetailDrawer';
import { loadHiddenMemberIds, saveHiddenMemberIds } from '../raid-check/hiddenMembers';
import { useRaidCheckOverview, useRaidSetMutation } from '../raid-check/queries';
import { buildDiscordRaidReminder, copyTextToClipboard } from '../raid-check/reminder';
import { normalizeRaidIds } from '../raid-check/selectors';
import {
  MEMBER_STATS_SORT_OPTIONS,
  MEMBER_STATS_STATUS_OPTIONS,
  buildGuildMemberStatsSummaryText,
  buildMemberRaidStatsRows,
  computeMemberStatsOverview,
  computeMemberStatsStatusCounts,
  filterAndSortMemberStatsRows,
  normalizeMemberStatsSort,
  normalizeMemberStatsStatus,
} from './selectors';

const SORT_STORAGE_KEY = 'la_admin_member_stats_sort_v1';
const SHOW_DONE_STORAGE_KEY = 'la_admin_member_stats_show_done_v1';

function loadInitialSort() {
  if (typeof window === 'undefined') return 'pending_desc';
  try {
    return normalizeMemberStatsSort(window.localStorage.getItem(SORT_STORAGE_KEY));
  } catch {
    return 'pending_desc';
  }
}

function loadInitialShowDone() {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SHOW_DONE_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

function formatCountdown(nextResetAt, nowMs) {
  if (!Number.isFinite(nextResetAt)) return '';
  const diffMs = Math.max(0, nextResetAt - nowMs);
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatRoleShort(pendingSup, pendingDps) {
  const parts = [];
  if (pendingSup > 0) parts.push(`${pendingSup}S`);
  if (pendingDps > 0) parts.push(`${pendingDps}D`);
  return parts.join('·');
}

function formatPendingCharsPreview(pendingChars = [], maxVisible = 6) {
  if (!Array.isArray(pendingChars) || pendingChars.length === 0) return '';
  const shown = pendingChars.slice(0, maxVisible).map((c) => {
    const roleTag = c.role === 'support' ? 'SUP' : 'DPS';
    const gateTag =
      c.status === 'partial' && Array.isArray(c.remainingGates) && c.remainingGates.length > 0
        ? ` · còn ${c.remainingGates.join('/')}`
        : '';
    return `${c.name} (${roleTag}${gateTag})`;
  });
  const more = pendingChars.length - shown.length;
  return more > 0 ? `${shown.join(', ')} +${more}` : shown.join(', ');
}

export default function MemberStatsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState(() => loadInitialSort());
  const [showDoneCol, setShowDoneCol] = useState(() => loadInitialShowDone());
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [hiddenIds, setHiddenIds] = useState(() => loadHiddenMemberIds());
  const [includeHidden, setIncludeHidden] = useState(false);
  const [raidOpen, setRaidOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [detailMemberId, setDetailMemberId] = useState(null);
  const [busyRaidKey, setBusyRaidKey] = useState(null);
  const statusPillRefs = useRef([]);

  const { data: response, isLoading, isFetching, isError, error, refetch } = useRaidCheckOverview();
  const raidSetMutation = useRaidSetMutation();

  const selectedRaidIds = useMemo(
    () => normalizeRaidIds(searchParams.get('raid') || ''),
    [searchParams],
  );
  const statusFilter = useMemo(
    () => normalizeMemberStatsStatus(searchParams.get('status') || 'all'),
    [searchParams],
  );
  const selectedRaidSet = useMemo(() => new Set(selectedRaidIds), [selectedRaidIds]);

  const updateUrlFilters = ({ raidIds, status }) => {
    const nextRaidIds = raidIds !== undefined ? normalizeRaidIds(raidIds) : selectedRaidIds;
    const nextStatus = status !== undefined ? normalizeMemberStatsStatus(status) : statusFilter;
    const params = new URLSearchParams();
    if (nextRaidIds.length > 0) params.set('raid', nextRaidIds.join(','));
    if (nextStatus !== 'all') params.set('status', nextStatus);
    setSearchParams(params, { replace: true });
  };

  const toggleRaidId = (raidId) => {
    if (!raidId) {
      updateUrlFilters({ raidIds: [] });
      return;
    }
    const next = selectedRaidSet.has(raidId)
      ? selectedRaidIds.filter((id) => id !== raidId)
      : [...selectedRaidIds, raidId];
    updateUrlFilters({ raidIds: next });
  };

  const handleChangeSort = (nextSort) => {
    const normalized = normalizeMemberStatsSort(nextSort);
    setSortBy(normalized);
    try {
      window.localStorage.setItem(SORT_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleShowDone = () => {
    setShowDoneCol((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SHOW_DONE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const allMembers = response?.data?.members || [];
  const raidOptions = response?.data?.raidOptions || [];
  const meta = response?.meta || {};
  const nowMs = meta.generatedAt || Date.now();

  useEffect(() => {
    if (!detailMemberId) return;
    if (!isLoading && !allMembers.some((m) => m.discordId === detailMemberId)) {
      setDetailMemberId(null);
    }
  }, [allMembers, detailMemberId, isLoading]);

  const hiddenCount = useMemo(
    () => allMembers.filter((m) => hiddenIds.has(m.discordId)).length,
    [allMembers, hiddenIds],
  );

  const scopedMembers = useMemo(
    () => (includeHidden ? allMembers : allMembers.filter((m) => !hiddenIds.has(m.discordId))),
    [allMembers, hiddenIds, includeHidden],
  );

  const baseRows = useMemo(
    () => buildMemberRaidStatsRows(scopedMembers, raidOptions, { raidIds: selectedRaidIds }),
    [scopedMembers, raidOptions, selectedRaidIds],
  );

  const overview = useMemo(() => computeMemberStatsOverview(baseRows), [baseRows]);

  const statusCounts = useMemo(
    () => computeMemberStatsStatusCounts(baseRows, { search: searchQuery }),
    [baseRows, searchQuery],
  );

  const visibleRows = useMemo(
    () =>
      filterAndSortMemberStatsRows(baseRows, {
        search: searchQuery,
        status: statusFilter,
        sortBy,
      }),
    [baseRows, searchQuery, statusFilter, sortBy],
  );

  const detailMember = useMemo(
    () => (detailMemberId ? allMembers.find((m) => m.discordId === detailMemberId) || null : null),
    [allMembers, detailMemberId],
  );

  const raidOptionMap = useMemo(
    () => new Map(raidOptions.map((opt) => [opt.raidId, opt])),
    [raidOptions],
  );

  const raidTriggerLabel =
    selectedRaidIds.length === 0
      ? 'Tất cả Raid'
      : selectedRaidIds.length === 1
        ? raidOptionMap.get(selectedRaidIds[0])?.label || selectedRaidIds[0]
        : `${raidOptionMap.get(selectedRaidIds[0])?.label || selectedRaidIds[0]} +${selectedRaidIds.length - 1}`;

  const activeSortLabel =
    MEMBER_STATS_SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label ||
    MEMBER_STATS_SORT_OPTIONS[0].label;

  const allExpanded =
    visibleRows.length > 0 && visibleRows.every((row) => expandedIds.has(row.discordId));

  const toggleRowExpand = (discordId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(discordId)) next.delete(discordId);
      else next.add(discordId);
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(visibleRows.map((row) => row.discordId)));
    }
  };

  const toggleHiddenMember = (member) => {
    if (!member?.discordId) return;
    setHiddenIds((prev) => {
      const next = new Set(prev);
      const wasHidden = next.has(member.discordId);
      if (wasHidden) next.delete(member.discordId);
      else next.add(member.discordId);
      saveHiddenMemberIds(next);
      toast.success(
        wasHidden
          ? `Đã hiện lại ${member.displayName} trong danh sách`
          : `Đã ẩn ${member.displayName} khỏi Raid Check & Member Stats`,
      );
      return next;
    });
  };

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

  const handleCopyMemberReminder = async (row) => {
    const text = buildDiscordRaidReminder(row.member);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy nhắc raid Discord cho ${row.displayName}`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  const handleCopyGuildSummary = async () => {
    const raidLabels = selectedRaidIds.map((id) => raidOptionMap.get(id)?.label || id);
    const text = buildGuildMemberStatsSummaryText(visibleRows, {
      resetKey: meta.resetKey || '',
      raidLabels,
    });
    if (!text) {
      toast.info('Không có dữ liệu để copy.');
      return;
    }
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy tóm tắt tiến độ (${visibleRows.length} thành viên)`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  const openInRaidCheck = (discordId, raidId) => {
    const params = new URLSearchParams();
    if (discordId) params.set('user', discordId);
    if (raidId) params.set('raid', raidId);
    navigate(`/admin/raid-check?${params.toString()}`);
  };

  const handleStatusKeyDown = (e, idx) => {
    const len = MEMBER_STATS_STATUS_OPTIONS.length;
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % len;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + len) % len;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = len - 1;
    if (nextIdx < 0) return;
    e.preventDefault();
    updateUrlFilters({ status: MEMBER_STATS_STATUS_OPTIONS[nextIdx].id });
    statusPillRefs.current[nextIdx]?.focus();
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    updateUrlFilters({ raidIds: [], status: 'all' });
  };

  const hasActiveFilter =
    Boolean(searchQuery.trim()) || selectedRaidIds.length > 0 || statusFilter !== 'all';

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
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
              {isConfigErr
                ? 'Chưa cấu hình database Raid'
                : 'Không thể tải dữ liệu thống kê Member'}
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

  const resetCountdown = formatCountdown(meta?.nextResetAt, nowMs);
  const topPending = overview.topPendingRaid;
  const topPendingActive = Boolean(topPending && selectedRaidSet.has(topPending.raidId));
  const tableColSpan = showDoneCol ? 5 : 4;

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Thống kê Raid theo Thành viên
          </h1>
          <p className="text-xs text-zinc-400">
            Tổng số lượt raid tuần, các raid đã clear đủ và chi tiết raid còn lại của từng thành viên
            {meta?.resetKey ? ` · ${meta.resetKey}` : ''}
            {resetCountdown ? ` (Reset ${resetCountdown})` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 border-white/10 bg-zinc-900/80 px-3 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <Link to="/admin/raid-check">
              <Swords className="h-3.5 w-3.5 text-violet-400" />
              <span>Mở Raid Check</span>
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleCopyGuildSummary}
            disabled={visibleRows.length === 0}
            className="h-9 gap-1.5 bg-violet-600 px-3 text-xs font-medium text-white shadow-sm hover:bg-violet-500"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy tóm tắt tuần</span>
          </Button>
        </div>
      </div>

      {/* Compact 4-Tile KPI Strip */}
      <section aria-label="Tổng quan thống kê thành viên" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-zinc-800/90 bg-[#111114]">
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Tiến độ toàn guild</span>
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  overview.completionRate >= 75 ? 'text-emerald-300' : 'text-violet-300'
                }`}
              >
                {overview.completionRate}%
              </span>
            </div>
            <p className="font-mono text-xl font-bold tabular-nums text-white">
              {overview.doneRaids}
              <span className="ml-1 text-xs font-normal text-zinc-500">
                / {overview.totalRaids} raids
              </span>
            </p>
            <div
              role="progressbar"
              aria-valuenow={overview.completionRate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ raid toàn guild"
              className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  overview.completionRate >= 75 ? 'bg-emerald-500' : 'bg-violet-500'
                }`}
                style={{ width: `${overview.completionRate}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-[#111114]">
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Lượt raid còn lại</span>
              {overview.partialRaids > 0 && (
                <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-amber-200">
                  {overview.partialRaids} partial
                </span>
              )}
            </div>
            <p
              className={`font-mono text-xl font-bold tabular-nums ${
                overview.pendingRaids === 0 ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {overview.pendingRaids}
            </p>
            <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
              <span className="font-semibold text-emerald-300">SUP {overview.pendingSup}</span>
              <span className="text-zinc-600">·</span>
              <span className="font-semibold text-zinc-300">DPS {overview.pendingDps}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-[#111114]">
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Thành viên xong 100%</span>
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
                {overview.memberCompletionRate}%
              </span>
            </div>
            <p className="font-mono text-xl font-bold tabular-nums text-white">
              {overview.completedMembers}
              <span className="ml-1 text-xs font-normal text-zinc-500">
                / {overview.totalMembers} member
              </span>
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Users className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>
                {overview.pendingMembers > 0
                  ? `${overview.pendingMembers} thành viên còn raid`
                  : 'Tất cả thành viên đã clear'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`border-zinc-800/90 bg-[#111114] transition ${
            topPendingActive ? 'border-violet-500/60 ring-1 ring-violet-500/30' : ''
          }`}
        >
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Raid tồn đọng nhiều nhất</span>
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            </div>
            {topPending ? (
              <button
                type="button"
                onClick={() => toggleRaidId(topPending.raidId)}
                title={
                  topPendingActive
                    ? `Bỏ lọc ${topPending.label}`
                    : `Bấm để lọc nhanh theo ${topPending.label}`
                }
                className="group text-left"
              >
                <p className="truncate text-base font-bold text-white transition group-hover:text-violet-300">
                  {topPending.label}
                </p>
                <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-400">
                  Còn{' '}
                  <span className="font-semibold text-amber-300">{topPending.pending}</span> lượt ở{' '}
                  <span className="text-zinc-200">{topPending.memberCount}</span> thành viên
                </p>
              </button>
            ) : (
              <div>
                <p className="text-base font-bold text-emerald-300">Tất cả đã clear ✓</p>
                <p className="mt-1 text-[11px] text-zinc-500">Không còn raid tồn đọng</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Sticky Glass Filter Toolbar */}
      <div className="admin-glass sticky top-14 z-20 space-y-2 rounded-2xl border border-white/10 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative min-w-[180px] flex-1 sm:max-w-[230px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm thành viên, @user, char..."
              aria-label="Tìm thành viên"
              className="h-9 border-white/10 bg-zinc-900/80 pl-8 pr-7 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-2 rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter Pills */}
          <div
            role="radiogroup"
            aria-label="Lọc theo trạng thái hoàn thành"
            className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
          >
            {MEMBER_STATS_STATUS_OPTIONS.map((opt, idx) => {
              const checked = statusFilter === opt.id;
              const count = statusCounts[opt.id] ?? 0;
              return (
                <button
                  key={opt.id}
                  ref={(el) => {
                    statusPillRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => updateUrlFilters({ status: opt.id })}
                  onKeyDown={(e) => handleStatusKeyDown(e, idx)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    checked
                      ? 'bg-zinc-800 text-white ring-1 ring-violet-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Multi-Raid Popover */}
          <Popover open={raidOpen} onOpenChange={setRaidOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={`h-9 min-w-[130px] max-w-[195px] justify-between gap-1.5 px-2.5 text-xs font-normal hover:bg-zinc-800 ${
                  selectedRaidIds.length > 0
                    ? 'border-violet-500/45 bg-violet-500/15 text-violet-100'
                    : 'border-white/10 bg-zinc-900/80 text-zinc-200'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Swords className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                  <span className="truncate">{raidTriggerLabel}</span>
                </span>
                {selectedRaidIds.length > 0 ? (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Bỏ lọc raid"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateUrlFilters({ raidIds: [] });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation();
                        updateUrlFilters({ raidIds: [] });
                      }
                    }}
                    className="rounded p-0.5 text-violet-300 hover:bg-violet-500/30 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </span>
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-2" align="start">
              <div className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => {
                    updateUrlFilters({ raidIds: [] });
                    setRaidOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    selectedRaidIds.length === 0
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-300 hover:bg-zinc-900'
                  }`}
                >
                  <span>Tất cả Raid</span>
                  {selectedRaidIds.length === 0 && (
                    <Check className="h-3.5 w-3.5 text-violet-400" />
                  )}
                </button>
                {raidOptions.map((opt) => {
                  const checked = selectedRaidSet.has(opt.raidId);
                  return (
                    <button
                      key={opt.raidId}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleRaidId(opt.raidId)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        checked
                          ? 'bg-violet-500/15 text-violet-100'
                          : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            checked
                              ? 'border-violet-400 bg-violet-600 text-white'
                              : 'border-zinc-700 bg-zinc-900'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate">
                          {opt.label}
                          {opt.retired && (
                            <span className="ml-1 text-[10px] text-zinc-500">(retired)</span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>

          {/* Right Utilities */}
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {/* Sort Popover */}
            <Popover open={sortOpen} onOpenChange={setSortOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title={`Sắp xếp: ${activeSortLabel}`}
                  className={`h-9 gap-1.5 px-2.5 text-xs ${
                    sortBy !== 'pending_desc'
                      ? 'border-violet-500/45 bg-violet-500/15 text-violet-100 hover:bg-violet-500/20'
                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                  <span className="hidden max-w-[130px] truncate xl:inline">{activeSortLabel}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-60 space-y-0.5 p-2" align="end">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                  Thứ tự Thành viên
                </p>
                {MEMBER_STATS_SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        handleChangeSort(opt.id);
                        setSortOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        active
                          ? 'bg-violet-500/15 text-violet-100'
                          : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-3.5 w-3.5 text-violet-400" />}
                    </button>
                  );
                })}
              </PopoverContent>
            </Popover>

            {/* Toggle Done Column */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={showDoneCol}
              onClick={handleToggleShowDone}
              title={showDoneCol ? 'Ẩn cột Raid đã xong cho bảng gọn hơn' : 'Hiện cột Raid đã xong'}
              className={`h-9 gap-1.5 px-2.5 text-xs ${
                showDoneCol
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Cột Đã xong</span>
            </Button>

            {/* Hidden members toggle if any exist */}
            {hiddenCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={includeHidden}
                onClick={() => setIncludeHidden((v) => !v)}
                title={
                  includeHidden
                    ? 'Đang gộp cả member đã ẩn — bấm để chỉ xem member hoạt động'
                    : `Có ${hiddenCount} member đang ẩn (đồng bộ với Raid Check) — bấm để hiện thêm`
                }
                className={`h-9 gap-1.5 px-2.5 text-xs ${
                  includeHidden
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                    : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono text-[11px] tabular-nums">{hiddenCount}</span>
              </Button>
            )}

            {/* Expand / Collapse all sub-rows */}
            {visibleRows.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleExpandAll}
                title={allExpanded ? 'Thu gọn chi tiết tất cả' : 'Mở phân rã chi tiết tất cả'}
                aria-label={allExpanded ? 'Thu gọn chi tiết tất cả' : 'Mở phân rã chi tiết tất cả'}
                className="h-9 w-9 border-white/10 bg-zinc-900/80 p-0 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                {allExpanded ? (
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                )}
              </Button>
            )}

            {/* Refresh */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu"
              className="h-9 w-9 border-white/10 bg-zinc-900/80 p-0 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-violet-400' : ''}`}
              />
            </Button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilter && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
            <span className="text-[11px] font-medium text-zinc-400">Đang lọc:</span>
            {searchQuery.trim() && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-xs text-violet-100">
                <span>Tìm: {searchQuery.trim()}</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Gỡ từ khóa tìm kiếm"
                  className="rounded-full p-0.5 text-violet-300 hover:bg-violet-500/30 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {selectedRaidIds.map((raidId) => (
              <span
                key={raidId}
                className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-xs text-violet-100"
              >
                <span>Raid: {raidOptionMap.get(raidId)?.label || raidId}</span>
                <button
                  type="button"
                  onClick={() => toggleRaidId(raidId)}
                  aria-label={`Gỡ lọc ${raidOptionMap.get(raidId)?.label || raidId}`}
                  className="rounded-full p-0.5 text-violet-300 hover:bg-violet-500/30 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {statusFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-xs text-violet-100">
                <span>
                  Trạng thái:{' '}
                  {MEMBER_STATS_STATUS_OPTIONS.find((s) => s.id === statusFilter)?.label}
                </span>
                <button
                  type="button"
                  onClick={() => updateUrlFilters({ status: 'all' })}
                  aria-label="Gỡ lọc trạng thái"
                  className="rounded-full p-0.5 text-violet-300 hover:bg-violet-500/30 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Đặt lại tất cả</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Dense Analytical Table (Hướng A) */}
      {visibleRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-900/60 px-4 py-14 text-center">
          <SearchX className="h-8 w-8 text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            Không có thành viên nào khớp bộ lọc hiện tại
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Thử đổi từ khóa, raid hoặc trạng thái để xem danh sách thống kê.
          </p>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetAllFilters}
              className="mt-4 border-zinc-700 bg-zinc-900 text-xs text-zinc-200"
            >
              Đặt lại bộ lọc
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114] shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-800/90 bg-zinc-950/70 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="px-3 py-2.5">Thành viên ({visibleRows.length})</th>
                  <th className="w-[180px] px-3 py-2.5">Tổng · Xong · Còn</th>
                  <th className="px-3 py-2.5">Raid còn lại (Chưa đi xong)</th>
                  {showDoneCol && <th className="px-3 py-2.5">Raid đã đi xong</th>}
                  <th className="w-[88px] px-3 py-2.5 text-right">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {visibleRows.map((row) => {
                  const expanded = expandedIds.has(row.discordId);
                  const isHidden = hiddenIds.has(row.discordId);
                  const isAllDone = row.pendingRaids === 0 && row.totalRaids > 0;
                  const barClass = isAllDone
                    ? 'bg-emerald-500'
                    : row.completionRate >= 70
                      ? 'bg-violet-500'
                      : 'bg-amber-400';

                  return (
                    <Fragment key={row.discordId}>
                      <tr className="transition hover:bg-zinc-900/60">
                        {/* Member */}
                        <td className="px-3 py-3 align-top">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(row.discordId)}
                              aria-expanded={expanded}
                              aria-label={`${expanded ? 'Thu gọn' : 'Mở'} phân rã raid của ${row.displayName}`}
                              title="Bung phân rã chi tiết từng raid"
                              className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-transparent text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
                            >
                              {expanded ? (
                                <ChevronDown className="h-3.5 w-3.5 text-violet-300" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>

                            {row.avatarUrl ? (
                              <img
                                src={row.avatarUrl}
                                alt={row.displayName}
                                className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-500/20 text-xs font-semibold text-violet-200">
                                {String(row.displayName || '?').slice(0, 1).toUpperCase()}
                              </span>
                            )}

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {row.isManagerRoster && (
                                  <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                                    <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDetailMemberId(row.discordId)}
                                  className="truncate text-left text-sm font-semibold text-white transition hover:text-violet-300 hover:underline"
                                >
                                  {row.displayName}
                                </button>
                                {isHidden && (
                                  <Badge className="border-zinc-700 bg-zinc-800 px-1.5 py-0 text-[10px] text-zinc-300">
                                    Ẩn
                                  </Badge>
                                )}
                                {row.inGuild === false && (
                                  <span className="rounded border border-red-500/30 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-300">
                                    Rời server
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                                {row.username ? `@${row.username} · ` : ''}
                                {row.totalRosters > 1 ? `${row.totalRosters} roster · ` : ''}
                                {row.totalChars} char
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Progress Summary */}
                        <td className="px-3 py-3 align-top">
                          <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
                            <span className="text-xs font-semibold text-white">
                              {row.doneRaids}/{row.totalRaids}{' '}
                              <span className="font-sans text-[11px] font-normal text-zinc-500">
                                xong
                              </span>
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                isAllDone ? 'text-emerald-300' : 'text-amber-200'
                              }`}
                            >
                              {row.completionRate}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-valuenow={row.completionRate}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Tiến độ raid của ${row.displayName}`}
                            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800"
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                              style={{ width: `${row.completionRate}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums">
                            {row.pendingRaids > 0 ? (
                              <>
                                <span className="text-zinc-400">
                                  Còn{' '}
                                  <strong className="text-amber-300">{row.pendingRaids}</strong>
                                </span>
                                <span className="text-zinc-600">·</span>
                                <span className="text-emerald-300">S:{row.pendingSup}</span>
                                <span className="text-zinc-300">D:{row.pendingDps}</span>
                              </>
                            ) : (
                              <span className="text-emerald-300">✓ Hoàn tất</span>
                            )}
                          </div>
                        </td>

                        {/* Pending Raids */}
                        <td className="px-3 py-3 align-top">
                          {row.pendingRaidsList.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.pendingRaidsList.map((r) => {
                                const roleShort = formatRoleShort(r.pendingSup, r.pendingDps);
                                const charsPreview = formatPendingCharsPreview(r.pendingChars);
                                return (
                                  <Tooltip key={r.raidId}>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        onClick={() => openInRaidCheck(row.discordId, r.raidId)}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-400/12 px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:border-amber-400/60 hover:bg-amber-400/20"
                                      >
                                        {r.partial > 0 && (
                                          <span
                                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                                            aria-label="Có partial gate"
                                          />
                                        )}
                                        <span>{r.shortLabel}</span>
                                        <span className="font-mono font-bold tabular-nums">
                                          ×{r.pending}
                                        </span>
                                        {roleShort && (
                                          <span className="border-l border-amber-400/35 pl-1.5 font-mono text-[10px] tabular-nums opacity-85">
                                            {roleShort}
                                          </span>
                                        )}
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom" className="max-w-xs">
                                      <p className="font-semibold">
                                        {r.label}: xong {r.done}/{r.total} · còn {r.pending}
                                        {r.partial > 0 ? ` (${r.partial} partial)` : ''}
                                      </p>
                                      {charsPreview && (
                                        <p className="mt-1 text-[11px] opacity-90">{charsPreview}</p>
                                      )}
                                      <p className="mt-1 text-[10px] opacity-70">
                                        Bấm để mở Raid Check lọc sẵn member &amp; raid này
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Đã clear hết tuần</span>
                            </span>
                          )}
                        </td>

                        {/* Done Raids (Optional Column) */}
                        {showDoneCol && (
                          <td className="px-3 py-3 align-top">
                            {row.doneRaidsList.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {row.doneRaidsList.map((r) => (
                                  <Tooltip key={r.raidId}>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        onClick={() => openInRaidCheck(row.discordId, r.raidId)}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                                      >
                                        <span>✓ {r.shortLabel}</span>
                                        <span className="font-mono text-[10px] tabular-nums opacity-85">
                                          {r.done}/{r.total}
                                        </span>
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom">
                                      {r.label}: hoàn thành {r.done}/{r.total} — bấm để xem trong Raid Check
                                    </TooltipContent>
                                  </Tooltip>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-zinc-500">
                                Chưa clear trọn raid nào
                              </span>
                            )}
                          </td>
                        )}

                        {/* Row Quick Actions */}
                        <td className="px-3 py-3 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setDetailMemberId(row.discordId)}
                              title={`Mở chi tiết & tick raid cho ${row.displayName}`}
                              aria-label={`Mở chi tiết ${row.displayName}`}
                              className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-violet-300"
                            >
                              <PanelRightOpen className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCopyMemberReminder(row)}
                              title={`Copy nhắc raid Discord cho ${row.displayName}`}
                              aria-label={`Copy nhắc raid của ${row.displayName}`}
                              className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Per-Raid Breakdown Sub-Row */}
                      {expanded && (
                        <tr className="bg-zinc-950/60">
                          <td colSpan={tableColSpan} className="px-4 py-3 pl-11">
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                              {row.raids.map((r) => {
                                const rDone = r.pending === 0;
                                const charsText = formatPendingCharsPreview(r.pendingChars, 4);
                                return (
                                  <button
                                    key={r.raidId}
                                    type="button"
                                    onClick={() => openInRaidCheck(row.discordId, r.raidId)}
                                    className={`flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition ${
                                      rDone
                                        ? 'border-emerald-500/30 bg-zinc-900/70 hover:border-emerald-500/50'
                                        : 'border-amber-400/30 bg-zinc-900/70 hover:border-amber-400/55'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate text-xs font-semibold text-zinc-100">
                                        {r.label}
                                      </span>
                                      <span
                                        className={`shrink-0 font-mono text-[11px] font-bold tabular-nums ${
                                          rDone ? 'text-emerald-300' : 'text-amber-300'
                                        }`}
                                      >
                                        {rDone
                                          ? `✓ ${r.done}/${r.total}`
                                          : `Còn ${r.pending} (${r.done}/${r.total})`}
                                      </span>
                                    </div>
                                    <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                                      <div
                                        className={`h-full rounded-full ${
                                          rDone ? 'bg-emerald-500' : 'bg-amber-400'
                                        }`}
                                        style={{ width: `${r.completionRate}%` }}
                                      />
                                    </div>
                                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums text-zinc-400">
                                      <span>
                                        {rDone
                                          ? 'Hoàn tất 100%'
                                          : `Thiếu: ${r.pendingSup} SUP · ${r.pendingDps} DPS`}
                                      </span>
                                      <span>
                                        {r.partial > 0 ? `${r.partial} partial` : `${r.completionRate}%`}
                                      </span>
                                    </div>
                                    {!rDone && charsText && (
                                      <p className="truncate text-[10px] text-zinc-500" title={charsText}>
                                        {charsText}
                                      </p>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reusable Member Detail Drawer */}
      <MemberDetailDrawer
        member={detailMember}
        nowMs={nowMs}
        isHidden={detailMember ? hiddenIds.has(detailMember.discordId) : false}
        onClose={() => setDetailMemberId(null)}
        onRaidSet={handleRaidSet}
        busyRaidKey={busyRaidKey}
        onToggleHidden={detailMember ? () => toggleHiddenMember(detailMember) : undefined}
      />
    </div>
  );
}
