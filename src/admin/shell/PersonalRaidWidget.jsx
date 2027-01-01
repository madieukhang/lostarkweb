import { ArrowRight, CheckCircle2, Swords } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export default function PersonalRaidWidget({
  summary,
  isLoading = false,
  collapsed = false,
  onOpen,
}) {
  const hasData = Boolean(summary?.hasRoster && summary.total > 0);
  const allDone = hasData && summary.remaining === 0;
  const countText = hasData ? `${summary.done}/${summary.total}` : '—';

  if (collapsed) {
    const tooltipText = isLoading
      ? 'Đang tải tiến độ Raid của tôi...'
      : hasData
        ? allDone
          ? `Raid của tôi: ${countText} · Đã xong hết tuần này (Alt+M)`
          : `Raid của tôi: ${countText} · Còn ${summary.remaining} raid (Alt+M)`
        : 'Raid của tôi · Chưa có dữ liệu tuần này (Alt+M)';

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onOpen}
            aria-label={tooltipText}
            className={`mx-auto flex h-10 w-10 flex-col items-center justify-center gap-0.5 rounded-lg border transition ${
              allDone
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-zinc-800'
                : 'border-white/10 bg-zinc-900/80 text-zinc-200 hover:border-violet-500/40 hover:bg-violet-500/15 hover:text-violet-200'
            }`}
          >
            <Swords className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono text-[9px] font-semibold leading-none tabular-nums">
              {isLoading ? '…' : countText}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{tooltipText}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      title="Xem nhanh tiến độ Raid cá nhân (Alt+M)"
      className="group w-full rounded-xl border border-white/10 bg-zinc-900/80 px-2.5 py-2 text-left transition hover:border-violet-500/40 hover:bg-zinc-800"
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
          {allDone ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <Swords className="h-3.5 w-3.5 shrink-0 text-violet-400" />
          )}
          <span className="truncate">Raid của tôi</span>
        </span>
        <span
          className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums ${
            allDone
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : hasData
                ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                : 'border-white/10 bg-zinc-800/80 text-zinc-400'
          }`}
        >
          {isLoading ? '…' : countText}
        </span>
      </div>

      {hasData ? (
        <>
          <div className="my-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-950/75">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                allDone ? 'bg-emerald-500' : 'bg-violet-500'
              }`}
              style={{ width: `${summary.percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
            <span className="truncate">
              {allDone
                ? 'Xong hết tuần này'
                : `Còn ${summary.remaining} raid (${summary.pendingChars} char)`}
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-violet-300 transition group-hover:text-violet-200">
              <span>Xem</span>
              <ArrowRight className="h-2.5 w-2.5" />
            </span>
          </div>
        </>
      ) : (
        <p className="mt-1 text-[10px] text-zinc-500">
          {isLoading ? 'Đang tải tiến độ tuần...' : 'Bấm để kiểm tra roster của bạn'}
        </p>
      )}
    </button>
  );
}
