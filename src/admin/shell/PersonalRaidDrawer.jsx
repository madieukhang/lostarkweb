import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Folder,
  Loader2,
  Lock,
  RefreshCw,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { lockBodyScroll } from '@/lib/scrollLock';
import { RAID_CHECK_QUERY_KEY, useRaidSetMutation } from '../features/raid-check/queries';
import {
  filterPersonalAccounts,
  formatCompactRaidChipLabel,
  formatPersonalRaidChipStatus,
  resolveManagerDiscordId,
} from './personalRaidSummary';

export default function PersonalRaidDrawer({
  open,
  member,
  summary,
  manager,
  resetKey = '',
  isLoading = false,
  isFetching = false,
  onRefresh,
  onClose,
}) {
  const [onlyPending, setOnlyPending] = useState(false);
  const [raidFilter, setRaidFilter] = useState('all');
  const [busyChipKey, setBusyChipKey] = useState(null);
  const closeButtonRef = useRef(null);
  const filterAllRef = useRef(null);
  const filterPendingRef = useRef(null);
  const previousFocusRef = useRef(null);
  const isMountedRef = useRef(true);
  const queryClient = useQueryClient();
  const raidSetMutation = useRaidSetMutation();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const unlock = lockBodyScroll();

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      unlock();
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open, onClose]);

  const filteredAccounts = useMemo(
    () => filterPersonalAccounts(member, { onlyPending, raidKey: raidFilter }),
    [member, onlyPending, raidFilter],
  );

  // Reset raid filter if the filtered raid disappears after roster update
  useEffect(() => {
    if (raidFilter === 'all') return;
    const exists = (summary?.raidBreakdown || []).some((b) => b.raidKey === raidFilter);
    if (!exists) setRaidFilter('all');
  }, [raidFilter, summary?.raidBreakdown]);

  if (!open) return null;

  const managerId = resolveManagerDiscordId(manager);
  const raidCheckUrl = managerId
    ? `/admin/raid-check?user=${encodeURIComponent(managerId)}`
    : '/admin/raid-check';

  const handleToggleChip = async (account, character, raid) => {
    if (!member?.discordId || busyChipKey || raid.retired) return;
    const key = `${account.accountKey}:${character.id}:${raid.raidKey}`;
    const action = raid.status === 'done' ? 'reset' : 'complete';
    setBusyChipKey(key);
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
        expectedResetKey: resetKey || undefined,
      });

      const nextStatus = action === 'complete' ? 'done' : 'pending';
      const nextGateDone = action === 'complete';
      queryClient.setQueryData(RAID_CHECK_QUERY_KEY, (prev) => {
        const members = prev?.data?.members;
        if (!Array.isArray(members)) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            members: members.map((m) => {
              if (m?.discordId !== member.discordId) return m;
              return {
                ...m,
                accounts: (m.accounts || []).map((acc) => {
                  if (acc?.accountKey !== account.accountKey) return acc;
                  return {
                    ...acc,
                    characters: (acc.characters || []).map((ch) => {
                      if (ch?.id !== character.id) return ch;
                      return {
                        ...ch,
                        raids: (ch.raids || []).map((r) => {
                          if (r?.raidKey !== raid.raidKey) return r;
                          return {
                            ...r,
                            status: nextStatus,
                            gates: (r.gates || []).map((g) => ({ ...g, done: nextGateDone })),
                          };
                        }),
                      };
                    }),
                  };
                }),
              };
            }),
          },
        };
      });

      toast.success(
        `${character.name} · ${raid.label}: ${action === 'complete' ? 'Đã clear' : 'Đã hoàn tác'}`,
      );
    } catch (err) {
      toast.error(err?.message || 'Cập nhật tiến độ raid thất bại.');
    } finally {
      if (isMountedRef.current) {
        setBusyChipKey((prev) => (prev === key ? null : prev));
      }
    }
  };

  const allDone = Boolean(summary?.hasRoster && summary.total > 0 && summary.remaining === 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Tiến độ Raid cá nhân"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="admin-drawer-panel flex h-full w-full max-w-[490px] flex-col border-l border-zinc-800 bg-[#0d0d10] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Swords className="h-4 w-4 shrink-0 text-violet-400" />
              <h2 className="text-sm font-semibold text-white">Raid của tôi</h2>
              {summary?.hasRoster && summary.total > 0 && (
                <Badge
                  className={`font-mono text-[11px] tabular-nums ${
                    allDone
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                  }`}
                >
                  {summary.done}/{summary.total}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {isLoading
                ? 'Đang tải dữ liệu raid tuần này...'
                : !summary?.hasRoster
                  ? 'Tài khoản của bạn chưa có roster trong Raid Check.'
                  : allDone
                    ? 'Đã hoàn thành toàn bộ raid tuần này!'
                    : `Còn ${summary.remaining} raid ở ${summary.pendingChars} char · bấm chip để tick nhanh`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {typeof onRefresh === 'function' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isFetching}
                onClick={onRefresh}
                aria-label="Làm mới tiến độ raid"
                title="Làm mới dữ liệu"
                className="h-8 w-8 border border-zinc-800 bg-zinc-900 p-0 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              </Button>
            )}
            <Button
              ref={closeButtonRef}
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              aria-label="Đóng bảng Raid của tôi"
              className="h-8 gap-1 border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Esc</span>
            </Button>
          </div>
        </div>

        {/* Filter Toolbar */}
        {summary?.hasRoster && summary.total > 0 && (
          <div className="space-y-2 border-b border-zinc-800 bg-zinc-950/50 px-4 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="radiogroup"
                aria-label="Lọc trạng thái nhân vật"
                className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-zinc-950/75 p-0.5"
              >
                <button
                  ref={filterAllRef}
                  type="button"
                  role="radio"
                  aria-checked={!onlyPending}
                  tabIndex={!onlyPending ? 0 : -1}
                  onClick={() => setOnlyPending(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      setOnlyPending(true);
                      filterPendingRef.current?.focus();
                    }
                  }}
                  className={`h-7 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium transition ${
                    !onlyPending
                      ? 'bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Tất cả ({summary.totalChars})
                </button>
                <button
                  ref={filterPendingRef}
                  type="button"
                  role="radio"
                  aria-checked={onlyPending}
                  tabIndex={onlyPending ? 0 : -1}
                  onClick={() => setOnlyPending(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      setOnlyPending(false);
                      filterAllRef.current?.focus();
                    }
                  }}
                  className={`h-7 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium transition ${
                    onlyPending
                      ? 'bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Chỉ còn thiếu ({summary.pendingChars})
                </button>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                {summary.percent}% tuần
              </span>
            </div>

            {summary.raidBreakdown.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRaidFilter('all')}
                  className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[11px] font-medium transition ${
                    raidFilter === 'all'
                      ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                      : 'border-white/10 bg-zinc-900/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  <span>Tất cả Raid</span>
                  {summary.remaining > 0 && (
                    <span className="font-mono text-[10px] tabular-nums opacity-80">
                      {summary.remaining}
                    </span>
                  )}
                </button>
                {summary.raidBreakdown.map((item) => {
                  const active = raidFilter === item.raidKey;
                  return (
                    <button
                      key={item.raidKey}
                      type="button"
                      onClick={() => setRaidFilter(active ? 'all' : item.raidKey)}
                      className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[11px] font-medium transition ${
                        active
                          ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                          : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <span>{item.raidLabel}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          item.pending === 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {item.pending === 0 ? '✓' : `còn ${item.pending}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Scrollable Swiss Compact Cards */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-violet-300" />
              <span>Đang tải danh sách raid của bạn...</span>
            </div>
          ) : !summary?.hasRoster ? (
            <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-5 py-10 text-center">
              <Swords className="mx-auto h-7 w-7 text-zinc-500" />
              <p className="mt-2.5 text-sm font-medium text-white">Chưa tìm thấy roster cá nhân</p>
              <p className="mt-1 text-xs text-zinc-400">
                Thêm roster cho tài khoản của bạn trong Raid Check để theo dõi nhanh từ mọi trang.
              </p>
              <Link
                to="/admin/raid-check"
                onClick={onClose}
                className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 text-xs font-medium text-violet-200 transition hover:bg-zinc-800"
              >
                <span>Đi tới Raid Check</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-5 py-10 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
              <p className="mt-2 text-sm font-semibold text-emerald-300">
                Không còn raid nào khớp bộ lọc!
              </p>
              {(onlyPending || raidFilter !== 'all') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setOnlyPending(false);
                    setRaidFilter('all');
                  }}
                  className="mt-3 h-7 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  Hiện tất cả char
                </Button>
              )}
            </div>
          ) : (
            filteredAccounts.map((acc) => (
              <section key={acc.accountKey} className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Folder className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                    <span className="truncate">{acc.accountName}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                    {acc.characters.length} char
                  </span>
                </div>

                <div className="space-y-2">
                  {acc.characters.map((char) => (
                    <div
                      key={char.id}
                      className={`rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-3 py-2.5 transition ${
                        char.allClear ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <ClassIcon classId={char.classId} size="sm" className="shrink-0" />
                          <span className="truncate text-xs font-semibold text-white">
                            {char.name}
                          </span>
                          {char.itemLevel > 0 && (
                            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                              {Math.floor(char.itemLevel)}
                            </span>
                          )}
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                            char.allClear ? 'text-emerald-300' : 'text-zinc-400'
                          }`}
                        >
                          {char.charDone}/{char.charTotal}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {char.displayRaids.map((raid) => {
                          const chipKey = `${acc.accountKey}:${char.id}:${raid.raidKey}`;
                          const isBusy = busyChipKey === chipKey;
                          const isDone = raid.status === 'done';
                          const isPartial = raid.status === 'partial';
                          const isRetired = raid.retired === true;
                          const compactLabel = formatCompactRaidChipLabel(raid);
                          const statusTag = formatPersonalRaidChipStatus(raid);

                          return (
                            <button
                              key={raid.raidId}
                              type="button"
                              disabled={Boolean(busyChipKey) || isRetired}
                              title={
                                isRetired
                                  ? `${raid.label} (mode cũ, không thể tick)`
                                  : isDone
                                    ? `${raid.label} · Đã clear — bấm để hoàn tác`
                                    : `${raid.label} · Bấm để đánh dấu đã clear`
                              }
                              onClick={() => handleToggleChip(acc, char, raid)}
                              className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                isDone
                                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-zinc-800'
                                  : isPartial
                                    ? 'border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-zinc-800'
                                    : 'border-white/10 bg-zinc-950/75 text-zinc-200 hover:border-violet-500/40 hover:bg-zinc-800'
                              }`}
                            >
                              <span className="truncate">{compactLabel}</span>
                              <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums">
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : isRetired ? (
                                  <Lock className="h-3 w-3 opacity-60" />
                                ) : (
                                  statusTag
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/50 px-4 py-2.5 text-[11px] text-zinc-400">
          <span>
            Phím tắt <kbd className="rounded border border-white/10 bg-zinc-900/80 px-1 py-0.5 font-mono text-[10px] text-zinc-300">Alt+M</kbd>
          </span>
          <Link
            to={raidCheckUrl}
            onClick={onClose}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-zinc-900/80 px-2.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            <span>Mở Raid Check</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
