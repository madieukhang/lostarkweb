import { CheckCircle2, ChevronUp, Loader2, RotateCcw, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export default function QuickTickDock({
  summary,
  isSaving = false,
  onRemoveItem,
  onClearAll,
  onExitMode,
  onSave,
}) {
  const [reviewOpen, setReviewOpen] = useState(false);

  const total = summary?.total || 0;
  const completeCount = summary?.completeCount || 0;
  const resetCount = summary?.resetCount || 0;
  const memberCount = summary?.memberCount || 0;
  const items = summary?.items || [];
  const failedCount = items.filter((item) => Boolean(item?.lastError)).length;
  const resetOnly = total > 0 && completeCount === 0 && resetCount > 0;

  useEffect(() => {
    if (total === 0 && reviewOpen) {
      setReviewOpen(false);
    }
  }, [total, reviewOpen]);

  return (
    <div className="sticky bottom-4 z-30 mx-auto max-w-4xl">
      <div
        data-has-selection={total > 0 ? 'true' : 'false'}
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 admin-glass admin-sync-dock px-4 py-2.5"
      >
        <div className="min-w-0 text-xs tabular-nums text-zinc-200">
          {total > 0 ? (
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>
                Đã chọn <strong className="text-white">{total}</strong> thay đổi (
                {completeCount > 0 && (
                  <span className="font-medium text-violet-300">{completeCount} Complete</span>
                )}
                {completeCount > 0 && resetCount > 0 && ' · '}
                {resetCount > 0 && (
                  <span className="font-medium text-amber-300">{resetCount} Reset</span>
                )}
                {' · '}
                <span className="text-zinc-300">{memberCount} member</span>
                {failedCount > 0 && (
                  <>
                    {' · '}
                    <span className="font-medium text-red-300">{failedCount} lỗi</span>
                  </>
                )}
                )
              </span>
            </p>
          ) : (
            <p className="text-zinc-400">
              Chế độ <strong className="text-zinc-200">Tick nhanh</strong> đang bật — bấm vào raid hoặc nút{' '}
              <strong className="text-violet-300">Tick tất cả</strong> trên từng nhân vật để gom thay đổi rồi lưu 1 lần.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {total > 0 && (
            <Popover open={total > 0 && reviewOpen} onOpenChange={setReviewOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  className="h-8 gap-1 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
                >
                  <span>Xem ({total})</span>
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                </Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="end" className="w-80 p-2 sm:w-96">
                <div className="flex items-center justify-between border-b border-zinc-800 px-2 pb-2">
                  <p className="text-xs font-semibold text-white">
                    Thay đổi chờ lưu ({total})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewOpen(false);
                      onClearAll?.();
                    }}
                    className="text-[11px] font-medium text-zinc-400 transition hover:text-white"
                  >
                    Bỏ tất cả
                  </button>
                </div>

                <div className="mt-1.5 max-h-64 space-y-1 overflow-y-auto pr-0.5">
                  {items.map((item) => {
                    const isReset = item.action === 'reset';
                    const hasError = Boolean(item.lastError);
                    return (
                      <div
                        key={item.key}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                          hasError
                            ? 'border-red-500/30 bg-red-500/10'
                            : 'border-zinc-800/80 bg-zinc-950/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-white">
                                {item.characterName}
                              </span>
                              <span className="truncate text-[11px] text-zinc-500">
                                · {item.memberName}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-zinc-400">{item.raidLabel}</p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge
                              className={`gap-1 border text-[10px] ${
                                isReset
                                  ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                                  : 'border-violet-400/40 bg-violet-500/20 text-violet-200'
                              }`}
                            >
                              {isReset ? (
                                <>
                                  <RotateCcw className="h-2.5 w-2.5" />
                                  <span>Reset</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  <span>Complete</span>
                                </>
                              )}
                            </Badge>

                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => onRemoveItem?.(item.key)}
                              aria-label={`Bỏ ${item.characterName} ${item.raidLabel}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-800 hover:text-white disabled:opacity-40"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {hasError && (
                          <p className="mt-1 text-[11px] leading-snug text-red-300">
                            {item.lastError}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {total > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={onClearAll}
              className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              Hủy chọn
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExitMode}
              className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              Thoát
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            disabled={total === 0 || isSaving}
            onClick={onSave}
            className={`h-8 gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white disabled:opacity-50 ${
              resetOnly
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-violet-600 hover:bg-violet-500'
            }`}
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Lưu thay đổi ({total})</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
