import { CalendarClock, CheckCircle2, Shield, Swords, Users } from 'lucide-react';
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
  selectedRaidId,
  onSelectRaidId,
}) {
  const generatedAt = meta?.generatedAt || Date.now();
  const generatedLabel = new Date(generatedAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const resetCountdown = formatCountdown(meta?.nextResetAt, generatedAt);

  return (
    <section aria-label="Tổng quan tiến độ Raid" className="space-y-3">
      {/* Top 4 summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-zinc-800/90 bg-zinc-900/90">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-zinc-400">Raid chưa xong</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-white">
                  {summary.pendingRaids}
                </span>
                {summary.partialRaids > 0 && (
                  <span className="text-xs text-amber-300">({summary.partialRaids} partial)</span>
                )}
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
              <Swords className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-zinc-900/90">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-zinc-400">Pending theo Role</p>
              <div className="mt-1 flex items-center gap-2 font-mono text-sm tabular-nums">
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                  SUP {summary.pendingSupport}
                </span>
                <span className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 font-semibold text-zinc-200">
                  DPS {summary.pendingDps}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <Shield className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-zinc-900/90">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-400">Tiến độ hoàn thành</p>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold tabular-nums text-white">
                {summary.completionRate}%
              </span>
              <span className="font-mono text-xs tabular-nums text-zinc-400">
                {summary.doneRaids}/{summary.totalRaids} raids
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${summary.completionRate}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800/90 bg-zinc-900/90">
          <CardContent className="flex items-center justify-between p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-400">Phạm vi & Tuần hiện tại</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-200">
                <span className="font-mono font-semibold tabular-nums text-white">
                  {summary.totalMembers}
                </span>
                <span className="text-zinc-400">member ·</span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {summary.totalCharacters}
                </span>
                <span className="text-zinc-400">char</span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] text-zinc-400">
                {meta?.resetKey || '—'} · Reset {resetCountdown || '—'} · {generatedLabel}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
              <CalendarClock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Per-raid breakdown strip */}
      {breakdown.length > 0 && (
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/75 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <Users className="h-3.5 w-3.5 text-violet-400" />
              <span>Pending theo từng Raid</span>
              <span className="text-zinc-500">(bấm vào thẻ để lọc nhanh)</span>
            </div>
            {selectedRaidId && (
              <button
                type="button"
                onClick={() => onSelectRaidId('')}
                className="text-xs text-violet-400 hover:text-violet-300 hover:underline"
              >
                Bỏ lọc raid
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            {breakdown.map((item) => {
              const active = selectedRaidId === item.raidId;
              const isAllClear = item.pending === 0;
              return (
                <Tooltip key={item.raidId}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onSelectRaidId(active ? '' : item.raidId)}
                      className={`flex flex-col justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-violet-500/70 bg-violet-500/15 ring-1 ring-violet-500/40'
                          : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-zinc-100">
                          {item.label}
                          {item.retired && (
                            <span className="ml-1 text-[10px] font-normal text-zinc-500">(retired)</span>
                          )}
                        </span>
                        <Badge
                          variant={isAllClear ? 'outline' : 'secondary'}
                          className={`font-mono text-[11px] tabular-nums ${
                            isAllClear
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                          }`}
                        >
                          {isAllClear ? '✓ 0' : item.pending}
                        </Badge>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className="text-emerald-300">SUP {item.supports}</span>
                          <span className="text-zinc-600">·</span>
                          <span className="text-zinc-300">DPS {item.dps}</span>
                        </div>
                        <span className="text-zinc-500">
                          {item.done}/{item.total}
                        </span>
                      </div>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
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
    </section>
  );
}
