import {
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  EyeOff,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const HEALTH_FILTER_OPTIONS = [
  { id: 'all', label: 'Tất cả trạng thái' },
  { id: 'attention', label: 'Cần xử lý (Lỗi + Cảnh báo)' },
  { id: 'critical', label: 'Chỉ lỗi nghiêm trọng' },
  { id: 'private_log', label: 'Public Log tắt' },
  { id: 'sync_issue', label: 'Sync lỗi / Refresh cũ' },
  { id: 'roster_changes', label: 'Đổi tên & Char mới (7d)' },
  { id: 'healthy', label: 'Ổn định' },
];

const SYNC_MODE_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'auto', label: 'Auto' },
  { id: 'local', label: 'Local' },
  { id: 'off', label: 'Off' },
];

function handleRadioGroupKeyDown(e, options, currentId, onSelect) {
  const idx = options.findIndex((o) => o.id === currentId);
  if (idx < 0) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    onSelect(options[(idx + 1) % options.length].id);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    onSelect(options[(idx - 1 + options.length) % options.length].id);
  }
}

export default function SyncHealthFilters({
  search,
  healthFilter,
  syncMode,
  onChangeSearch,
  onChangeHealthFilter,
  onChangeSyncMode,
  onResetFilters,
  allExpanded,
  onToggleExpandAll,
  onRefreshData,
  isFetching,
  visibleCount,
  hiddenCount = 0,
  showHidden = false,
  onToggleShowHidden,
}) {
  const [healthOpen, setHealthOpen] = useState(false);

  const selectedHealth =
    HEALTH_FILTER_OPTIONS.find((opt) => opt.id === healthFilter) || HEALTH_FILTER_OPTIONS[0];

  const activeChips = [];
  if (search.trim()) {
    activeChips.push({
      key: 'search',
      label: `Tìm: "${search.trim()}"`,
      onRemove: () => onChangeSearch(''),
    });
  }
  if (healthFilter !== 'all') {
    activeChips.push({
      key: 'health',
      label: selectedHealth.label,
      onRemove: () => onChangeHealthFilter('all'),
    });
  }
  if (syncMode !== 'all') {
    const modeLabel = SYNC_MODE_OPTIONS.find((m) => m.id === syncMode)?.label || syncMode;
    activeChips.push({
      key: 'mode',
      label: `Sync: ${modeLabel}`,
      onRemove: () => onChangeSyncMode('all'),
    });
  }

  return (
    <div className="admin-glass sticky top-14 z-20 space-y-2.5 rounded-2xl border border-white/10 p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search input */}
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm member, roster, tên char..."
            className="h-9 border-white/10 bg-zinc-900/80 pl-8 pr-8 text-xs text-zinc-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-2 rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Health Status Popover (avoids Radix Select scroll-lock breaking sticky toolbar) */}
        <Popover open={healthOpen} onOpenChange={setHealthOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={`h-9 min-w-[195px] justify-between gap-2 px-3 text-xs font-normal hover:bg-zinc-800 ${
                healthFilter !== 'all'
                  ? 'border-violet-500/45 bg-violet-500/12 text-violet-100'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                <span className="truncate">{selectedHealth.label}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-1.5" align="start">
            <div className="space-y-0.5">
              {HEALTH_FILTER_OPTIONS.map((opt) => {
                const active = opt.id === healthFilter;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeHealthFilter(opt.id);
                      setHealthOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      active ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        {/* Sync Mode Segmented Control */}
        <div
          role="radiogroup"
          aria-label="Lọc theo chế độ đồng bộ"
          className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
        >
          {SYNC_MODE_OPTIONS.map((opt) => {
            const checked = syncMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => onChangeSyncMode(opt.id)}
                onKeyDown={(e) =>
                  handleRadioGroupKeyDown(e, SYNC_MODE_OPTIONS, syncMode, onChangeSyncMode)
                }
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  checked ? 'bg-violet-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Right utility actions */}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {hiddenCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleShowHidden}
              className={`h-9 gap-1.5 text-xs ${
                showHidden
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>Đã ẩn ({hiddenCount})</span>
            </Button>
          )}

          {visibleCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleExpandAll}
              className="h-9 gap-1.5 border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Thu gọn</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mở tất cả</span>
                </>
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefreshData}
            disabled={isFetching}
            className="h-9 gap-1.5 border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-violet-400' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </Button>
        </div>
      </div>

      {/* Removable Active Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
          <span className="text-[11px] font-medium text-zinc-400">Đang lọc:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-xs text-violet-100"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Gỡ ${chip.label}`}
                className="rounded-full p-0.5 text-violet-300 transition hover:bg-violet-500/30 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onResetFilters}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Đặt lại tất cả</span>
          </button>
        </div>
      )}
    </div>
  );
}
