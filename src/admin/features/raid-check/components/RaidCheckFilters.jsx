import {
  ArrowUpDown,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Crown,
  EyeOff,
  Folder,
  LayoutList,
  RefreshCw,
  RotateCcw,
  Search,
  Swords,
  Table2,
  User,
  UsersRound,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CHAR_SORT_OPTIONS, MEMBER_SORT_OPTIONS } from '../selectors';

const STATUS_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'pending', label: 'Chưa xong' },
  { id: 'done', label: 'Đã xong' },
];

const VIEW_OPTIONS = [
  { id: 'cards', label: 'Cards', Icon: LayoutList },
  { id: 'matrix', label: 'Matrix', Icon: Table2 },
  { id: 'team', label: 'Xếp team', Icon: UsersRound },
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
  viewMode = 'cards',
  onChangeViewMode,
  memberSort = 'pending_desc',
  charSort = 'cp_desc',
  onChangeSort,
  quickTickMode = false,
  quickTickCount = 0,
  onToggleQuickTick,
}) {
  const [memberOpen, setMemberOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [raidOpen, setRaidOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  const activeMemberSortLabel =
    MEMBER_SORT_OPTIONS.find((opt) => opt.id === memberSort)?.label || MEMBER_SORT_OPTIONS[0].label;
  const isCustomSort = memberSort !== 'pending_desc' || charSort !== 'cp_desc';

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
  const selectedAccount = accounts.find((acc) => acc.accountKey === filters.accountKey);
  const selectedRaidIds = Array.isArray(filters.raidIds) ? filters.raidIds : [];
  const selectedRaidSet = new Set(selectedRaidIds);
  const raidOptionMap = useMemo(
    () => new Map(raidOptions.map((opt) => [opt.raidId, opt])),
    [raidOptions],
  );
  const firstSelectedRaid = selectedRaidIds.length > 0 ? raidOptionMap.get(selectedRaidIds[0]) : null;
  const raidTriggerLabel =
    selectedRaidIds.length === 0
      ? 'Tất cả Raid'
      : selectedRaidIds.length === 1
        ? firstSelectedRaid?.label || selectedRaidIds[0]
        : `${firstSelectedRaid?.label || selectedRaidIds[0]} +${selectedRaidIds.length - 1}`;

  const toggleRaidSelection = (raidId) => {
    const next = selectedRaidSet.has(raidId)
      ? selectedRaidIds.filter((id) => id !== raidId)
      : [...selectedRaidIds, raidId];
    onChangeFilter({ raidIds: next });
  };

  const activeChips = [];
  if (filters.userId) {
    activeChips.push({
      key: 'user',
      label: `Member: ${selectedMember?.displayName || filters.userId}`,
      onRemove: () => onChangeFilter({ userId: '', accountKey: '' }),
    });
  }
  if (filters.userId && filters.accountKey) {
    activeChips.push({
      key: 'account',
      label: `Roster: ${selectedAccount?.accountName || filters.accountKey}`,
      onRemove: () => onChangeFilter({ accountKey: '' }),
    });
  }
  for (const raidId of selectedRaidIds) {
    const opt = raidOptionMap.get(raidId);
    activeChips.push({
      key: `raid:${raidId}`,
      label: `Raid: ${opt?.label || raidId}`,
      onRemove: () => onChangeFilter({ raidIds: selectedRaidIds.filter((id) => id !== raidId) }),
    });
  }
  if (filters.status && filters.status !== 'all') {
    const statusLabel = STATUS_OPTIONS.find((s) => s.id === filters.status)?.label || filters.status;
    activeChips.push({
      key: 'status',
      label: `Trạng thái: ${statusLabel}`,
      onRemove: () => onChangeFilter({ status: 'all' }),
    });
  }

  const hasActiveFilter = activeChips.length > 0;

  return (
    <div className="admin-glass sticky top-14 z-20 space-y-2.5 rounded-2xl border border-white/10 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {/* Member Combobox */}
        <Popover open={memberOpen} onOpenChange={setMemberOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-9 min-w-[140px] max-w-[185px] justify-between gap-1.5 border-white/10 bg-zinc-900/80 px-2.5 text-xs font-normal text-zinc-200 hover:bg-zinc-800"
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
                            {m.isManagerRoster && (
                              <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                                <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                              </span>
                            )}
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

        {/* Account Popover (uses Popover instead of Select to avoid body scroll-lock breaking sticky bar) */}
        {selectedMember && accounts.length > 1 && (
          <Popover open={accountOpen} onOpenChange={setAccountOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-9 min-w-[135px] max-w-[175px] justify-between gap-1.5 border-white/10 bg-zinc-900/80 px-2.5 text-xs font-normal text-zinc-200 hover:bg-zinc-800"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span className="truncate">
                    {selectedAccount ? selectedAccount.accountName : `Tất cả Roster (${accounts.length})`}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2" align="start">
              <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilter({ accountKey: '' });
                    setAccountOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    !filters.accountKey ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                  }`}
                >
                  <span>Tất cả Roster ({accounts.length})</span>
                  {!filters.accountKey && <Check className="h-3.5 w-3.5 text-violet-400" />}
                </button>
                {accounts.map((acc) => {
                  const active = filters.accountKey === acc.accountKey;
                  return (
                    <button
                      key={acc.accountKey}
                      type="button"
                      onClick={() => {
                        onChangeFilter({ accountKey: acc.accountKey });
                        setAccountOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        active ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate">{acc.accountName}</span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          ({acc.characters.length})
                        </span>
                      </span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        )}

        {/* Multi-Raid Popover (uses Popover instead of Select to keep sticky bar intact) */}
        <Popover open={raidOpen} onOpenChange={setRaidOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={`h-9 min-w-[135px] max-w-[190px] justify-between gap-1.5 px-2.5 text-xs font-normal hover:bg-zinc-800 ${
                selectedRaidIds.length > 0
                  ? 'border-violet-500/45 bg-violet-500/12 text-violet-100'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Swords className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                <span className="truncate">{raidTriggerLabel}</span>
              </span>
              {selectedRaidIds.length > 0 ? (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Bỏ chọn tất cả raid"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeFilter({ raidIds: [] });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      onChangeFilter({ raidIds: [] });
                    }
                  }}
                  className="rounded p-0.5 text-violet-300 hover:bg-violet-500/30 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </span>
              ) : (
                <span className="flex items-center gap-1 text-zinc-500">
                  <span className="font-mono text-[11px]">{raidOptions.length}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </span>
              )}
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-72 p-2" align="start">
            <div className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => onChangeFilter({ raidIds: [] })}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  selectedRaidIds.length === 0
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-300 hover:bg-zinc-900'
                }`}
              >
                <span>Tất cả Raid</span>
                {selectedRaidIds.length === 0 && (
                  <Check className="h-3.5 w-3.5 text-violet-400" />
                )}
              </button>

              {raidOptions.map((opt) => {
                const checked = selectedRaidSet.has(opt.raidId);
                return (
                  <button
                    key={opt.raidId}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleRaidSelection(opt.raidId)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      checked ? 'bg-violet-500/15 text-violet-100' : 'text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-violet-400 bg-violet-600 text-white'
                            : 'border-zinc-700 bg-zinc-900'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className="truncate">
                        {opt.label}
                        {opt.retired && (
                          <span className="ml-1 text-[10px] text-zinc-500">(retired)</span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedRaidIds.length > 0 && (
              <div className="mt-2 flex items-center justify-between border-t border-zinc-800 px-1 pt-2 text-[11px]">
                <span className="text-zinc-400">
                  <strong className="font-mono text-zinc-200">{selectedRaidIds.length}</strong> raid đã chọn
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFilter({ raidIds: [] })}
                  className="font-medium text-violet-400 hover:text-violet-300 hover:underline"
                >
                  Xóa chọn
                </button>
              </div>
            )}
          </PopoverContent>
        </Popover>

        {/* Status Segmented Control (hidden in Team Builder, which has its own pending toggle) */}
        {(showHidden || viewMode !== 'team') && (
          <div
            role="radiogroup"
            aria-label="Lọc theo trạng thái raid"
            className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
          >
            {STATUS_OPTIONS.map((opt) => {
              const checked = filters.status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => onChangeFilter({ status: opt.id })}
                  onKeyDown={(e) =>
                    handleRadioGroupKeyDown(e, STATUS_OPTIONS, filters.status, (id) =>
                      onChangeFilter({ status: id }),
                    )
                  }
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    checked
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Right utility actions */}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {viewMode === 'cards' && !showHidden && typeof onChangeSort === 'function' && (
            <Popover open={sortOpen} onOpenChange={setSortOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title={isCustomSort ? `Sắp xếp: ${activeMemberSortLabel}` : 'Sắp xếp danh sách'}
                  aria-label="Sắp xếp danh sách"
                  className={`h-9 gap-1.5 px-2.5 text-xs ${
                    isCustomSort
                      ? 'border-violet-500/45 bg-violet-500/12 text-violet-100 hover:bg-violet-500/20'
                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                  <span className="hidden max-w-[115px] truncate 2xl:inline">
                    {isCustomSort ? activeMemberSortLabel : 'Sắp xếp'}
                  </span>
                  <span className="hidden xl:inline 2xl:hidden">Sort</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 space-y-2 p-2" align="end">
                <div>
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Thứ tự Member
                  </p>
                  <div className="space-y-0.5">
                    {MEMBER_SORT_OPTIONS.map((opt) => {
                      const active = memberSort === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeSort({ memberSort: opt.id, charSort });
                            setSortOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? 'bg-violet-500/15 text-violet-100'
                              : 'text-zinc-300 hover:bg-zinc-900'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="h-3.5 w-3.5 text-violet-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-zinc-800 pt-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Nhân vật trong Roster
                  </p>
                  <div className="space-y-0.5">
                    {CHAR_SORT_OPTIONS.map((opt) => {
                      const active = charSort === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeSort({ memberSort, charSort: opt.id });
                            setSortOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? 'bg-violet-500/15 text-violet-100'
                              : 'text-zinc-300 hover:bg-zinc-900'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="h-3.5 w-3.5 text-violet-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          {typeof onToggleQuickTick === 'function' && (showHidden || viewMode !== 'team') && (
            <button
              type="button"
              role="switch"
              aria-checked={quickTickMode}
              onClick={onToggleQuickTick}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition ${
                quickTickMode
                  ? 'border-violet-400/60 bg-violet-500/20 text-violet-100 ring-1 ring-violet-500/35'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
              title="Bật chế độ bấm chọn hàng loạt raid rồi lưu 1 lần"
            >
              <CheckCheck
                className={`h-3.5 w-3.5 shrink-0 ${quickTickMode ? 'text-violet-300' : 'text-zinc-400'}`}
              />
              <span>Tick nhanh</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  quickTickMode ? 'bg-violet-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white shadow transition-transform ${
                    quickTickMode ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              {quickTickCount > 0 && (
                <Badge className="ml-0.5 border-violet-400/40 bg-violet-500/30 px-1.5 py-0 font-mono text-[10px] tabular-nums text-violet-100">
                  {quickTickCount}
                </Badge>
              )}
            </button>
          )}

          {typeof onChangeViewMode === 'function' && !showHidden && (
            <div
              role="radiogroup"
              aria-label="Chế độ hiển thị"
              className="inline-flex h-9 items-center rounded-full border border-white/10 bg-zinc-950/75 p-0.5"
            >
              {VIEW_OPTIONS.map(({ id, label, Icon }) => {
                const checked = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    tabIndex={checked ? 0 : -1}
                    onClick={() => onChangeViewMode(id)}
                    onKeyDown={(e) =>
                      handleRadioGroupKeyDown(e, VIEW_OPTIONS, viewMode, onChangeViewMode)
                    }
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium transition ${
                      checked
                        ? 'bg-zinc-800 text-white ring-1 ring-violet-500/40'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {hiddenCount > 0 && typeof onToggleShowHidden === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleShowHidden}
              title={showHidden ? 'Quay lại danh sách chính' : `Xem ${hiddenCount} member đã ẩn`}
              aria-label={showHidden ? 'Quay lại danh sách chính' : `Xem ${hiddenCount} member đã ẩn`}
              className={`h-9 gap-1.5 whitespace-nowrap px-2.5 text-xs ${
                showHidden
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden 2xl:inline">Đã ẩn</span>
              <span className="font-mono text-[11px] tabular-nums">{hiddenCount}</span>
            </Button>
          )}

          {visibleCount > 0 && (showHidden || viewMode === 'cards') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleExpandAll}
              title={allExpanded ? 'Thu gọn tất cả' : 'Mở tất cả'}
              aria-label={allExpanded ? 'Thu gọn tất cả' : 'Mở tất cả'}
              className="h-9 w-9 p-0 border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              {allExpanded ? (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefreshData}
            disabled={isFetching}
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
            className="h-9 w-9 p-0 border-white/10 bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-violet-400' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Quick Tick Mode hint strip */}
      {quickTickMode && (showHidden || viewMode !== 'team') && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-zinc-300">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-medium text-violet-300">
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Chế độ Tick nhanh:</span>
            </span>
            <span className="text-zinc-400">
              Click thẳng từng raid để đánh dấu nháp, hoặc bấm nút{' '}
              <strong className="text-zinc-200">Tick tất cả</strong> trên mỗi nhân vật rồi nhấn{' '}
              <strong className="text-zinc-200">Lưu thay đổi</strong>.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-medium">
            <span className="inline-flex items-center gap-1 rounded border border-dashed border-violet-400/70 bg-violet-500/20 px-1.5 py-0.5 text-[10px] text-violet-200">
              +✓ Chờ Complete
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-dashed border-amber-400/70 bg-amber-400/15 px-1.5 py-0.5 text-[10px] text-amber-200">
              ↺ Chờ Reset
            </span>
          </div>
        </div>
      )}

      {/* Removable Active Filter Chips */}
      {hasActiveFilter && (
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
