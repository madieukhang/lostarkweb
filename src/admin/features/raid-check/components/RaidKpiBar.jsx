import { CalendarClock, Swords, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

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

export default function RaidKpiBar({
  summary,
  breakdown,
  meta,
  selectedRaidIds = [],
  onToggleRaidId,
  onClearRaids,
}) {
  const selectedRaidSet = new Set(Array.isArray(selectedRaidIds) ? selectedRaidIds : []);
  const generatedAt = meta?.generatedAt || Date.now();
  const generatedLabel = new Date(generatedAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const resetCountdown = formatCountdown(meta?.nextResetAt, generatedAt);

  const completionRate = Math.max(0, Math.min(100, Number(summary.completionRate) || 0));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (completionRate / 100) * circumference;

  const totalPendingRoles = summary.pendingSupport + summary.pendingDps;
  const supportRatioPct =
    totalPendingRoles > 0 ? Math.round((summary.pendingSupport / totalPendingRoles) * 100) : 0;

  return (
    <section aria-label="Tổng quan tiến độ Raid" className="grid gap-3 lg:grid-cols-12">
      {/* Hero Progress Ring Bento Tile */}
      <Card className="border-zinc-800/90 bg-[#111114] lg:col-span-5">
        <CardContent className="flex h-full items-center gap-4 p-4 sm:p-5">
          <div className="relative h-28 w-28 shrink-0">
            <svg
              className="h-28 w-28 -rotate-90"
              viewBox="0 0 112 112"
              role="progressbar"
              aria-valuenow={completionRate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ hoàn thành raid"
            >
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="var(--admin-ring-track, rgba(63, 63, 70, 0.45))"
                strokeWidth="10"
              />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={completionRate >= 75 ? '#10b981' : '#8b5cf6'}
                strokeWidth="10"
                strokeLinecap="round"
                className="admin-ring-arc"
                strokeDasharray={circumference.toFixed(2)}
                strokeDashoffset={dashOffset.toFixed(2)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-bold tabular-nums text-white">
                {completionRate}%
              </span>
              <span className="text-[11px] text-zinc-400">Hoàn thành</span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="text-xs font-medium text-zinc-400">Tiến độ tuần</p>
              <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-white">
                {summary.doneRaids}/{summary.totalRaids} raids
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                <span className="font-semibold text-emerald-300">
                  SUP {summary.pendingSupport}
                </span>
                <span className="font-semibold text-zinc-300">
                  DPS {summary.pendingDps}
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${supportRatioPct}%` }}
                />
                <div
                  className="bg-zinc-500 transition-all duration-300"
                  style={{ width: `${100 - supportRatioPct}%` }}
                />
              </div>
              <p className="text-[11px] text-zinc-500">Pending theo Role</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Secondary Bento Column */}
      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
        <Card className="border-zinc-800/90 bg-[#111114]">
          <CardContent className="flex h-full items-center justify-between gap-3 p-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-medium text-zinc-400">Raid chưa xong</p>
                {summary.partialRaids > 0 && (
                  <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                    {summary.partialRaids} partial
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-white">
                  {summary.pendingRaids}
                </span>
                <span className="text-xs text-zinc-400">lượt cần xếp team</span>
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
              <Swords className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-[#111114]">
          <CardContent className="flex h-full items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-medium text-zinc-400">Phạm vi &amp; Tuần</p>
                {meta?.resetKey && (
                  <span className="rounded-md border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[11px] text-violet-300">
                    {meta.resetKey}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-base font-bold tabular-nums text-white">
                Reset {resetCountdown || '—'}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                <span className="font-mono tabular-nums text-zinc-200">{summary.totalMembers}</span>{' '}
                member ·{' '}
                <span className="font-mono tabular-nums text-zinc-200">{summary.totalCharacters}</span>{' '}
                char · {generatedLabel}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
              <CalendarClock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Integrated Per-raid Breakdown Strip */}
        {breakdown.length > 0 && (
          <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-3 sm:col-span-2">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Users className="h-3.5 w-3.5 text-violet-400" />
                <span>Pending theo từng Raid</span>
                <span className="hidden text-zinc-500 sm:inline">(bấm vào thẻ để lọc nhanh)</span>
              </div>
              {selectedRaidSet.size > 0 && (
                <button
                  type="button"
                  onClick={() => typeof onClearRaids === 'function' && onClearRaids()}
                  className="text-xs text-violet-400 hover:text-violet-300 hover:underline"
                >
                  {selectedRaidSet.size > 1
                    ? `Bỏ lọc raid (${selectedRaidSet.size})`
                    : 'Bỏ lọc raid'}
                </button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {breakdown.map((item) => {
                const active = selectedRaidSet.has(item.raidId);
                const isAllClear = item.pending === 0;
                return (
                  <Tooltip key={item.raidId}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        title={item.label}
                        onClick={() =>
                          typeof onToggleRaidId === 'function' && onToggleRaidId(item.raidId)
                        }
                        className={`flex flex-col justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? 'border-violet-500/70 bg-violet-500/15 ring-1 ring-violet-500/40'
                            : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="line-clamp-2 text-xs font-semibold leading-tight text-zinc-100">
                            {item.label}
                            {item.retired && (
                              <span className="ml-1 text-[10px] font-normal text-zinc-500">
                                (retired)
                              </span>
                            )}
                          </span>
                          <Badge
                            variant={isAllClear ? 'outline' : 'secondary'}
                            className={`shrink-0 font-mono text-[11px] tabular-nums ${
                              isAllClear
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                            }`}
                          >
                            {isAllClear ? '✓ 0' : item.pending}
                          </Badge>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-1.5 font-mono text-[11px] tabular-nums">
                          <div className="flex items-center gap-1">
                            <span className="text-emerald-300">S:{item.supports}</span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-300">D:{item.dps}</span>
                          </div>
                          <span className="text-zinc-500">
                            {item.done}/{item.total}
                          </span>
                        </div>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      {active
                        ? `Đang lọc theo ${item.label} — bấm để bỏ lọc`
                        : `Lọc danh sách theo ${item.label}`}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
