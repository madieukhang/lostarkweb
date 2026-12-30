import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Crown,
  RotateCcw,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function formatEncounterTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ item }) {
  if (item.status === 'new') {
    return (
      <Badge className="border-emerald-500/35 bg-emerald-500/15 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/15">
        {item.isPartialUpgrade ? 'Nâng gate' : 'Mới'}
      </Badge>
    );
  }
  if (item.status === 'conflict') {
    return (
      <Badge className="gap-1 border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/15">
        <AlertTriangle className="h-3 w-3" />
        Lệch mode (DB: {item.existingModeLabel || item.existingModeKey})
      </Badge>
    );
  }
  if (item.status === 'ineligible') {
    return (
      <Badge className="border-red-500/30 bg-red-500/10 text-[10px] font-medium text-red-300 hover:bg-red-500/10">
        Thiếu iLvl {item.minItemLevel}
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 border-zinc-700 bg-zinc-800/80 text-[10px] font-medium text-zinc-400 hover:bg-zinc-800/80">
      <Check className="h-3 w-3 text-emerald-400" />
      Đã ghi
    </Badge>
  );
}

export default function MemberClearList({
  memberGroups,
  selectedKeys,
  onToggleKey,
  onSelectMemberNew,
  onClearMember,
}) {
  const [collapsedMap, setCollapsedMap] = useState(() => new Map());

  const isExpanded = (group) => {
    if (collapsedMap.has(group.discordId)) return !collapsedMap.get(group.discordId);
    return group.newCount > 0 || group.conflictCount > 0;
  };

  const toggleExpand = (discordId, currentlyExpanded) => {
    setCollapsedMap((prev) => {
      const next = new Map(prev);
      next.set(discordId, currentlyExpanded);
      return next;
    });
  };

  if (memberGroups.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-300">Không có mục nào khớp bộ lọc hiện tại.</p>
        <p className="mt-1 text-xs text-zinc-500">
          Thử chuyển sang &ldquo;Tất cả&rdquo; hoặc xóa từ khóa tìm kiếm.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {memberGroups.map((group) => {
        const expanded = isExpanded(group);
        const selectableNewKeys = group.items
          .filter((item) => item.status === 'new')
          .map((item) => item.clientKey);
        const selectedInGroup = group.items.filter((item) => selectedKeys.has(item.clientKey)).length;

        return (
          <div
            key={group.discordId}
            className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 transition hover:bg-zinc-900/60">
              <button
                type="button"
                onClick={() => toggleExpand(group.discordId, expanded)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                {expanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                )}

                {group.avatarUrl ? (
                  <img
                    src={group.avatarUrl}
                    alt={group.displayName}
                    className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-600/20 text-xs font-semibold text-violet-200">
                    {String(group.displayName || 'M').slice(0, 1).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {group.isManager && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                    <span className="truncate text-sm font-semibold text-white">
                      {group.displayName}
                    </span>
                    {group.username && (
                      <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                        @{group.username}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                    {group.newCount > 0 && (
                      <span className="font-medium text-emerald-400">{group.newCount} mới</span>
                    )}
                    {group.conflictCount > 0 && (
                      <span className="font-medium text-amber-400">
                        {group.conflictCount} lệch mode
                      </span>
                    )}
                    {group.syncedCount > 0 && (
                      <span className="text-zinc-500">{group.syncedCount} đã ghi</span>
                    )}
                    {selectedInGroup > 0 && (
                      <span className="font-medium text-violet-300">
                        · đang chọn {selectedInGroup}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                {selectableNewKeys.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectMemberNew(selectableNewKeys)}
                    className="h-7 border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-emerald-300 hover:bg-zinc-800"
                  >
                    Chọn mới ({selectableNewKeys.length})
                  </Button>
                )}
                {selectedInGroup > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onClearMember(group.items.map((item) => item.clientKey))}
                    className="h-7 border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-zinc-300 hover:bg-zinc-800"
                  >
                    Bỏ chọn
                  </Button>
                )}
              </div>
            </div>

            {expanded && (
              <div className="divide-y divide-zinc-800/70 border-t border-zinc-800 bg-zinc-950/60">
                {group.items.map((item) => {
                  const selectable = item.status === 'new' || item.status === 'conflict';
                  const checked = selectedKeys.has(item.clientKey);
                  const isConflictRow = item.status === 'conflict';

                  return (
                    <label
                      key={item.clientKey}
                      className={`flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 transition ${
                        selectable ? 'cursor-pointer hover:bg-zinc-900/60' : 'opacity-65'
                      } ${isConflictRow && checked ? 'bg-amber-500/10' : ''}`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <input
                          type="checkbox"
                          disabled={!selectable}
                          checked={checked}
                          onChange={() => onToggleKey(item)}
                          className={`h-4 w-4 shrink-0 rounded border-zinc-700 bg-zinc-900 ${
                            isConflictRow ? 'accent-amber-500' : 'accent-violet-500'
                          }`}
                        />

                        {item.iconUrl ? (
                          <img
                            src={item.iconUrl}
                            alt={item.className}
                            title={item.className}
                            className="h-7 w-7 shrink-0 rounded-md border border-zinc-800 bg-zinc-900 object-contain p-0.5"
                          />
                        ) : (
                          <span className="h-7 w-7 shrink-0 rounded-md border border-zinc-800 bg-zinc-900" />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="truncate text-xs font-semibold text-white">
                              {item.characterName}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400">
                              {item.itemLevel.toFixed(0)}
                            </span>
                            {item.hasMultipleAccounts && (
                              <span className="rounded bg-zinc-900/80 px-1.5 py-0.5 text-[10px] text-zinc-400">
                                {item.accountName}
                              </span>
                            )}
                            <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-medium text-violet-200">
                              {item.raidLabel} {item.modeLabel} · {item.gates.join('-')}
                            </span>
                            <StatusBadge item={item} />
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
                            <span className="font-mono">{formatEncounterTime(item.clearedAt)}</span>
                            {item.isCoRaid && (
                              <span className="inline-flex items-center gap-1 text-sky-300">
                                <Users className="h-3 w-3" />
                                Đi cùng: <strong className="font-medium">{item.sourceCharName}</strong>
                              </span>
                            )}
                            {item.modeKey === 'solo' && (
                              <span className="text-zinc-500">Solo (không lan party)</span>
                            )}
                            {item.willPreserveBaselineMode && item.baselineModeLabel && (
                              <span className="inline-flex items-center gap-1 text-amber-300">
                                <RotateCcw className="h-3 w-3" />
                                Tuần sau tự hoàn về {item.baselineModeLabel}
                              </span>
                            )}
                            {isConflictRow && checked && (
                              <span className="font-medium text-amber-300">
                                Sẽ ghi đè {item.existingModeLabel} ({item.existingClearedGates.join('-')}) → {item.modeLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
