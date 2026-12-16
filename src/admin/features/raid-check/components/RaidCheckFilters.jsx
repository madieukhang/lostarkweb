import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Search,
  User,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const ALL_VALUE = '__all__';

export default function RaidCheckFilters({
  memberOptions,
  selectedMember,
  raidOptions,
  filters,
  onChangeFilter,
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
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  const filteredMemberOptions = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return memberOptions;
    return memberOptions.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.discordId.includes(q),
    );
  }, [memberOptions, memberSearch]);

  const accounts = selectedMember?.accounts || [];
  const hasActiveFilter = Boolean(
    filters.userId || filters.accountKey || filters.raidId || filters.status !== 'all',
  );

  return (
    <div className="sticky top-14 z-20 rounded-2xl border border-zinc-800/90 bg-zinc-950/95 p-3 shadow-lg shadow-black/40 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Member Combobox */}
        <Popover open={memberOpen} onOpenChange={setMemberOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-9 min-w-[200px] justify-between gap-2 border-zinc-800 bg-zinc-900/90 px-3 text-xs font-normal text-zinc-200 hover:bg-zinc-800"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <User className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                <span className="truncate">
                  {selectedMember ? selectedMember.displayName : 'Tất cả Member'}
                </span>
              </span>
              {selectedMember ? (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Bỏ chọn member"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeFilter({ userId: '', accountKey: '' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      onChangeFilter({ userId: '', accountKey: '' });
                    }
                  }}
                  className="rounded p-0.5 text-zinc-400 hover:bg-zinc-700 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </span>
              ) : (
                <span className="font-mono text-[11px] text-zinc-500">{memberOptions.length}</span>
              )}
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-80 p-2" align="start">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
              <Input
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Tìm tên member..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  onChangeFilter({ userId: '', accountKey: '' });
                  setMemberOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  !filters.userId ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                }`}
              >
                <span>Tất cả Member</span>
                {!filters.userId && <Check className="h-3.5 w-3.5 text-violet-400" />}
              </button>

              {filteredMemberOptions.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-500">Không tìm thấy member.</p>
              ) : (
                filteredMemberOptions.map((m) => {
                  const active = filters.userId === m.discordId;
                  return (
                    <button
                      key={m.discordId}
                      type="button"
                      onClick={() => {
                        onChangeFilter({ userId: m.discordId, accountKey: '' });
                        setMemberOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        active ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.displayName}
                            className="h-5 w-5 shrink-0 rounded-full border border-zinc-700 object-cover"
                          />
                        ) : (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-[10px] font-semibold text-zinc-300">
                            {String(m.displayName || '?').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {m.isManagerRoster && <span title="Raid Manager">👑</span>}
                            <span className="truncate font-medium">{m.displayName}</span>
                            {m.inGuild === false && (
                              <span className="rounded bg-red-500/15 px-1 py-0.2 text-[10px] text-red-300">
                                Out
                              </span>
                            )}
                          </div>
                          {m.username && (
                            <p className="truncate font-mono text-[10px] text-zinc-500">
                              @{m.username}
                            </p>
                          )}
                        </div>
                      </div>

                      <Badge
                        variant="secondary"
                        className={`shrink-0 font-mono text-[10px] tabular-nums ${
                          m.pendingCount > 0
                            ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        }`}
                      >
                        {m.pendingCount}
                      </Badge>
                    </button>
                  );
                })
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Account Select (shown when selected member has >1 account) */}
        {selectedMember && accounts.length > 1 && (
          <Select
            value={filters.accountKey || ALL_VALUE}
            onValueChange={(value) =>
              onChangeFilter({ accountKey: value === ALL_VALUE ? '' : value })
            }
          >
            <SelectTrigger className="h-9 w-[180px] border-zinc-800 bg-zinc-900/90 text-xs">
              <SelectValue placeholder="Tất cả Roster" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Tất cả Roster ({accounts.length})</SelectItem>
              {accounts.map((acc) => (
                <SelectItem key={acc.accountKey} value={acc.accountKey}>
                  {acc.accountName} ({acc.characters.length})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Raid + Mode Select */}
        <Select
          value={filters.raidId || ALL_VALUE}
          onValueChange={(value) =>
            onChangeFilter({ raidId: value === ALL_VALUE ? '' : value })
          }
        >
          <SelectTrigger className="h-9 w-[200px] border-zinc-800 bg-zinc-900/90 text-xs">
            <SelectValue placeholder="Tất cả Raid" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả Raid</SelectItem>
            {raidOptions.map((opt) => (
              <SelectItem key={opt.raidId} value={opt.raidId}>
                {opt.label}
                {opt.retired ? ' (retired)' : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Status Tabs */}
        <Tabs
          value={filters.status}
          onValueChange={(value) => onChangeFilter({ status: value })}
        >
          <TabsList className="h-9">
            <TabsTrigger value="all">Tất cả</TabsTrigger>
            <TabsTrigger value="pending">Chưa xong</TabsTrigger>
            <TabsTrigger value="done">Đã xong</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Right utility actions */}
        <div className="ml-auto flex items-center gap-2">
          {hasActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-8 gap-1 text-xs text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại</span>
            </Button>
          )}

          {hiddenCount > 0 && typeof onToggleShowHidden === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleShowHidden}
              className={`h-8 gap-1.5 text-xs ${
                showHidden
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                  : 'border-zinc-800 bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white'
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
              className="h-8 gap-1.5 border-zinc-800 bg-zinc-900/90 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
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
            className="h-8 gap-1.5 border-zinc-800 bg-zinc-900/90 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-violet-400' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
