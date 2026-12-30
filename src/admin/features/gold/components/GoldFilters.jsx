import {
  ArrowUpDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { GOLD_FILTER_OPTIONS, GOLD_SORT_OPTIONS } from '../selectors';

export default function GoldFilters({
  search,
  filter,
  sortBy,
  hiddenCount,
  showHidden,
  allExpanded,
  isFetching,
  onSearchChange,
  onFilterChange,
  onSortChange,
  onToggleShowHidden,
  onToggleExpandAll,
  onRefresh,
}) {
  const activeSortLabel =
    GOLD_SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label || GOLD_SORT_OPTIONS[0].label;

  return (
    <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-800/90 bg-[#0d0d10]/95 p-2.5 backdrop-blur-md">
      {/* Search */}
      <div className="relative min-w-[190px] flex-1 sm:max-w-[260px]">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
        <Input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm member, roster, char..."
          className="h-8 border-zinc-800 bg-zinc-950/90 pl-8 pr-7 text-xs text-white placeholder:text-zinc-500"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Xóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Status filter pills */}
      <div className="inline-flex h-8 items-center rounded-lg border border-zinc-800 bg-zinc-950/80 p-0.5 text-xs">
        {GOLD_FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onFilterChange(opt.id)}
              className={`h-full rounded-md px-2.5 font-medium transition ${
                active
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Sort Popover (Radix Popover preserves sticky behavior) */}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-200 hover:bg-zinc-900"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-violet-400" />
            <span>{activeSortLabel}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-48 space-y-0.5 p-1.5">
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Sắp xếp (Leader luôn ở đầu)
          </p>
          {GOLD_SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSortChange(opt.id)}
                className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  active
                    ? 'bg-violet-600/20 font-medium text-violet-200'
                    : 'text-zinc-300 hover:bg-zinc-800/80'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </PopoverContent>
      </Popover>

      <div className="ml-auto flex items-center gap-1.5">
        {hiddenCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleShowHidden}
            className={`h-8 gap-1.5 border-zinc-800 text-xs ${
              showHidden
                ? 'bg-violet-600/20 text-violet-200 hover:bg-violet-600/30'
                : 'bg-zinc-950/80 text-zinc-300 hover:bg-zinc-900'
            }`}
          >
            {showHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{showHidden ? `Đang xem ẩn (${hiddenCount})` : `Đã ẩn (${hiddenCount})`}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleExpandAll}
          className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-300 hover:bg-zinc-900"
        >
          {allExpanded ? (
            <ChevronsDownUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronsUpDown className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">{allExpanded ? 'Thu gọn' : 'Mở tất cả'}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isFetching}
          className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-300 hover:bg-zinc-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      </div>
    </div>
  );
}
