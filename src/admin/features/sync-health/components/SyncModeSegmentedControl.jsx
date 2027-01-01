import { Globe, HardDrive, Loader2, SlidersHorizontal } from 'lucide-react';
import { useRef } from 'react';

export const SYNC_MODE_CHOICES = [
  {
    id: 'local',
    label: 'Local Sync',
    hint: 'Đồng bộ từ file encounters.db trên máy (hoặc Admin Local Log Sync).',
    Icon: HardDrive,
    activeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
  },
  {
    id: 'auto',
    label: 'Bible Auto',
    hint: 'Bot tự quét clear định kỳ từ lostark.bible (cần bật Public Log).',
    Icon: Globe,
    activeClass: 'border-violet-500/40 bg-violet-500/15 text-violet-200',
  },
  {
    id: 'off',
    label: 'Manual',
    hint: 'Tắt tự động đồng bộ — chỉ tick tiến độ thủ công hoặc ghi từ Local Log Sync.',
    Icon: SlidersHorizontal,
    activeClass: 'border-white/10 bg-zinc-800 text-white',
  },
];

export function getSyncModeLabel(mode) {
  return SYNC_MODE_CHOICES.find((c) => c.id === mode)?.label || 'Manual';
}

export function getSyncModeHint(mode) {
  return SYNC_MODE_CHOICES.find((c) => c.id === mode)?.hint || '';
}

export default function SyncModeSegmentedControl({
  value = 'off',
  pendingMode = null,
  disabled = false,
  compact = false,
  ariaLabel = 'Chế độ đồng bộ',
  onChange,
}) {
  const buttonRefs = useRef([]);
  const currentMode = value === 'local' || value === 'auto' ? value : 'off';
  const isBusy = Boolean(disabled || pendingMode);

  const handleSelect = (nextMode) => {
    if (isBusy || nextMode === currentMode) return;
    onChange?.(nextMode);
  };

  const handleKeyDown = (e, idx) => {
    if (isBusy) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (idx + 1) % SYNC_MODE_CHOICES.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (idx - 1 + SYNC_MODE_CHOICES.length) % SYNC_MODE_CHOICES.length;
    }
    if (nextIdx >= 0) {
      const next = SYNC_MODE_CHOICES[nextIdx];
      buttonRefs.current[nextIdx]?.focus();
      handleSelect(next.id);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-white/10 bg-zinc-950/75 p-0.5"
    >
      {SYNC_MODE_CHOICES.map(({ id, label, hint, Icon, activeClass }, idx) => {
        const active = currentMode === id;
        const isPendingTarget = pendingMode === id;
        return (
          <button
            key={id}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={isBusy}
            title={hint}
            onClick={() => handleSelect(id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
              compact ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-xs'
            } ${
              active
                ? activeClass
                : 'border-transparent text-zinc-400 hover:bg-zinc-900/80 hover:text-zinc-200'
            }`}
          >
            {isPendingTarget ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Icon className="h-3 w-3 shrink-0" />
            )}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
