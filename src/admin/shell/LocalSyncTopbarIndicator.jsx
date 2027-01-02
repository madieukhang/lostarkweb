import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  HardDrive,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLocalSyncRuntime } from '../features/local-sync/LocalSyncRuntimeContext';
import { deriveLocalSyncIndicatorState } from './localSyncIndicatorState';

function formatClockTime(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '—';
  }
}

function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

const TONE_PILL_STYLES = {
  emerald:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20',
  violet:
    'border-violet-500/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/20',
  amber:
    'border-amber-400/35 bg-amber-400/12 text-amber-200 hover:bg-amber-400/20',
  sky:
    'border-sky-500/35 bg-sky-500/12 text-sky-300 hover:bg-sky-500/15',
  error:
    'border-red-500/35 bg-red-500/15 text-red-300 hover:bg-red-500/20',
  neutral:
    'border-zinc-800 bg-zinc-900/90 text-zinc-300 hover:border-zinc-700 hover:text-white',
};

const TONE_DOT_STYLES = {
  emerald: 'bg-emerald-400',
  violet: 'bg-violet-400',
  amber: 'bg-amber-400',
  sky: 'bg-sky-400',
  error: 'bg-red-400',
  neutral: 'bg-zinc-500',
};

export default function LocalSyncTopbarIndicator() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const {
    selectedFile,
    fileHandle,
    isWatching,
    isScanning,
    observerActive,
    lastScanAt,
    scanError,
    view,
    autoApplyEnabled,
    autoScheduled,
    isApplying,
    sessionHistory,
    clearSessionHistory,
    handleToggleWatch,
    handleToggleAutoApply,
    handleRescan,
  } = useLocalSyncRuntime();

  const state = deriveLocalSyncIndicatorState({
    hasFile: Boolean(selectedFile),
    hasHandle: Boolean(fileHandle),
    isWatching,
    isScanning,
    autoApplyEnabled,
    autoScheduled,
    isApplying,
    scanError,
    newCount: view.summary.newCount,
    conflictCount: view.summary.conflictCount,
  });

  if (!state.visible) return null;

  const pillTone = TONE_PILL_STYLES[state.tone] || TONE_PILL_STYLES.neutral;
  const dotTone = TONE_DOT_STYLES[state.tone] || TONE_DOT_STYLES.neutral;
  const isBusy = state.mode === 'applying' || state.mode === 'scanning';
  const watchModeLabel = !fileHandle
    ? 'Ảnh tĩnh'
    : !isWatching
      ? 'Tạm dừng'
      : observerActive
        ? 'FS Observer'
        : 'Polling 20s';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Trạng thái Local Log Sync chạy ngầm"
          title={`${state.label} · ${selectedFile?.name || 'encounters.db'}`}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${pillTone}`}
        >
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <span className="relative flex h-2 w-2 shrink-0">
              {state.pulse && (
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${dotTone}`}
                />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${dotTone}`} />
            </span>
          )}
          <span className="hidden whitespace-nowrap sm:inline">{state.label}</span>
          {state.attentionCount > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums ${
                state.hasConflict
                  ? 'bg-amber-400/20 text-amber-200'
                  : 'bg-zinc-950/60 text-zinc-200'
              }`}
            >
              {state.attentionCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-80 space-y-3 p-3">
        {/* Header: File & Watch status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
              <HardDrive className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold text-white">
                {selectedFile?.name || 'encounters.db'}
              </p>
              <p className="text-[11px] text-zinc-400">
                {formatFileSize(selectedFile?.size)} · Quét: {formatClockTime(lastScanAt)}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
              isWatching && fileHandle
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400'
            }`}
          >
            {watchModeLabel}
          </span>
        </div>

        {scanError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span className="leading-snug">{scanError}</span>
          </div>
        )}

        {/* Quick Auto-Sync Switch */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-medium text-white">
              <Zap
                className={`h-3.5 w-3.5 shrink-0 ${
                  autoApplyEnabled ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              />
              <span>Tự động ghi (Auto-Sync)</span>
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500">
              Chạy ngầm xuyên trang · chỉ ghi clear đủ gate
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoApplyEnabled}
            aria-label="Bật tắt Tự động ghi"
            onClick={handleToggleAutoApply}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
              autoApplyEnabled
                ? 'border-emerald-500/50 bg-emerald-500/25'
                : 'border-zinc-700 bg-zinc-800'
            }`}
          >
            <span
              className={`h-3.5 w-3.5 rounded-full transition-transform ${
                autoApplyEnabled
                  ? 'translate-x-4 bg-emerald-400'
                  : 'translate-x-0.5 bg-zinc-400'
              }`}
            />
          </button>
        </div>

        {/* 3 Compact Counters */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
            <p className="font-mono text-sm font-bold tabular-nums text-emerald-300">
              {view.summary.newCount}
            </p>
            <p className="text-[10px] text-zinc-500">Clear mới</p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
            <p
              className={`font-mono text-sm font-bold tabular-nums ${
                view.summary.conflictCount > 0 ? 'text-amber-300' : 'text-zinc-400'
              }`}
            >
              {view.summary.conflictCount}
            </p>
            <p className="text-[10px] text-zinc-500">Lệch mode</p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
            <p className="font-mono text-sm font-bold tabular-nums text-violet-300">
              {sessionHistory.length}
            </p>
            <p className="text-[10px] text-zinc-500">Đã ghi phiên</p>
          </div>
        </div>

        {/* Recent Activity Log */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Nhật ký ghi gần nhất
            </span>
            {sessionHistory.length > 0 && (
              <button
                type="button"
                onClick={clearSessionHistory}
                className="inline-flex items-center gap-1 text-[10px] text-zinc-500 transition hover:text-zinc-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Xóa</span>
              </button>
            )}
          </div>

          {sessionHistory.length === 0 ? (
            <p className="rounded-lg border border-zinc-800/80 bg-zinc-950/40 px-2.5 py-2.5 text-center text-[11px] text-zinc-500">
              Chưa có lượt ghi nào trong phiên này.
            </p>
          ) : (
            <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
              {sessionHistory.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/50 px-2 py-1.5 text-[11px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                      <span className="truncate font-medium text-zinc-100">
                        {entry.characterName}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-semibold uppercase ${
                          entry.source === 'auto'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-violet-500/15 text-violet-300'
                        }`}
                      >
                        {entry.source === 'auto' ? 'Auto' : 'Tay'}
                      </span>
                    </div>
                    <p className="truncate pl-4 text-[10px] text-zinc-400">
                      {entry.raidLabel} {entry.modeLabel}
                      {entry.gate ? ` · ${entry.gate}` : ''}
                      {entry.memberName ? ` (${entry.memberName})` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-500">
                    {formatClockTime(entry.appliedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-1.5 border-t border-zinc-800 pt-2">
          {fileHandle && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleWatch}
              className="h-7 gap-1 border-zinc-800 bg-zinc-900 px-2 text-[11px] text-zinc-200 hover:bg-zinc-800"
            >
              {isWatching ? (
                <>
                  <Pause className="h-3 w-3" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span>Tiếp tục</span>
                </>
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRescan()}
            disabled={isScanning}
            className="h-7 gap-1 border-zinc-800 bg-zinc-900 px-2 text-[11px] text-zinc-200 hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3 w-3 ${isScanning ? 'animate-spin' : ''}`} />
            <span>Quét lại</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setOpen(false);
              navigate('/admin/local-sync');
            }}
            className="ml-auto h-7 gap-1 bg-violet-600 px-2.5 text-[11px] font-medium text-white hover:bg-violet-500"
          >
            <span>Mở trang</span>
            <ArrowUpRight className="h-3 w-3" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
