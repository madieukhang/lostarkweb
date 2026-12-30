import { CheckCircle2, Filter, Loader2, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export default function RaidSetPopover({
  raid,
  characterName,
  isBusy = false,
  isFiltered = false,
  onSelectAction,
  onToggleFilter,
  align = 'start',
  children,
}) {
  const [open, setOpen] = useState(false);

  const gates = Array.isArray(raid?.gates) ? raid.gates : [];
  const allDone = raid?.status === 'done';
  const noneDone = gates.every((g) => !g.done);

  const handleAction = async (action, gate) => {
    if (isBusy || typeof onSelectAction !== 'function') return;
    setOpen(false);
    await onSelectAction({ action, gate });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={align} className="w-64 space-y-2.5 p-3">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">{raid.label}</p>
            {isBusy && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-violet-400" />}
          </div>
          <p className="truncate text-[11px] text-zinc-400">
            {characterName} ·{' '}
            {gates.map((g) => `${g.key} ${g.done ? '✓' : '○'}`).join(' · ')}
          </p>
          {raid.pendingModeAuto && raid.pendingModeLabel && (
            <p className="rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] text-amber-200">
              Reset hết gate sẽ tự hoàn về {raid.pendingModeLabel}.
            </p>
          )}
        </div>

        {/* Complete / Reset quick buttons */}
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={isBusy || allDone}
            onClick={() => handleAction('complete')}
            className="h-8 gap-1 bg-violet-600 text-xs text-white hover:bg-violet-500 disabled:opacity-45"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Complete</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy || noneDone}
            onClick={() => handleAction('reset')}
            className="h-8 gap-1 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </Button>
        </div>

        {/* Per-gate cumulative buttons */}
        {gates.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Cập nhật theo gate (cộng dồn)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {gates.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleAction('process', g.key)}
                  className={`flex-1 rounded-lg border px-2 py-1.5 font-mono text-xs font-medium transition disabled:opacity-50 ${
                    g.done
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-violet-500/50 hover:bg-violet-500/15'
                  }`}
                >
                  {g.key} {g.done ? '✓' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filter shortcut */}
        {typeof onToggleFilter === 'function' && (
          <div className="border-t border-zinc-800 pt-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onToggleFilter();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-violet-300 transition hover:bg-violet-500/15"
            >
              <Filter className="h-3 w-3" />
              <span>{isFiltered ? 'Bỏ lọc theo raid này' : 'Lọc theo raid này'}</span>
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
