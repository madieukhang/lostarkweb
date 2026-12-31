import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Crown,
  RotateCcw,
  SearchX,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import SyncCheckbox from './SyncCheckbox';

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
      <Badge className="min-w-[58px] justify-center whitespace-nowrap border-emerald-500/35 bg-emerald-500/15 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/15">
        {item.isPartialUpgrade ? 'Nâng gate' : 'Mới'}
      </Badge>
    );
  }
  if (item.status === 'conflict') {
    return (
      <Badge className="min-w-[58px] justify-center gap-1 whitespace-nowrap border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/15">
        <AlertTriangle className="h-3 w-3" />
        Lệch ({item.existingModeLabel || item.existingModeKey})
      </Badge>
    );
  }
  if (item.status === 'ineligible') {
    return (
      <Badge className="min-w-[58px] justify-center whitespace-nowrap border-red-500/30 bg-red-500/10 text-[10px] font-medium text-red-300 hover:bg-red-500/10">
        Thiếu iLvl {item.minItemLevel}
      </Badge>
    );
  }
  return (
    <Badge className="min-w-[58px] justify-center gap-1 whitespace-nowrap border-zinc-700 bg-zinc-800/80 text-[10px] font-medium text-zinc-400 hover:bg-zinc-800/80">
      <Check className="h-3 w-3 text-emerald-400" />
      Đã ghi
    </Badge>
  );
}

function formatShortModeLabel(modeKey, modeLabel) {
  if (modeKey === 'hard') return 'HM';
  if (modeKey === 'normal') return 'NM';
  if (modeKey === 'nightmare') return 'Nightmare';
  if (modeKey === 'solo') return 'Solo';
  return modeLabel || modeKey || '';
}

function groupHasAttention(group) {
  return group.items.some(
    (item) =>
      item.status === 'conflict' ||
      item.duplicateNameWarning ||
      Boolean(item.supersededByModeLabel) ||
      (item.status === 'new' && item.isFullClear === false),
  );
}

function buildRaidSummaryPills(items) {
  const actionable = items.filter((item) => item.status === 'new' || item.status === 'conflict');
  const muted = actionable.length === 0;
  const source = muted ? items : actionable;
  const counts = new Map();
  for (const item of source) {
    const shortMode = formatShortModeLabel(item.modeKey, item.modeLabel);
    const label = shortMode ? `${item.raidLabel} ${shortMode}` : item.raidLabel;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const entries = [...counts.entries()];
  return {
    pills: entries.slice(0, 3),
    overflowCount: Math.max(0, entries.length - 3),
    muted,
  };
}

export default function MemberClearList({
  memberGroups,
  selectedKeys,
  onToggleKey,
  onSelectMemberNew,
  onClearMember,
  collapsedMap: controlledCollapsedMap,
  autoCollapseSafe = false,
  onToggleExpand,
  totalCounts,
  statusFilter = 'actionable',
  hasExtraFilters = false,
  onShowAll,
  onResetFilters,
}) {
  const [internalCollapsedMap, setInternalCollapsedMap] = useState(() => new Map());
  const collapsedMap = controlledCollapsedMap || internalCollapsedMap;

  const isExpanded = (group) => {
    if (collapsedMap.has(group.discordId)) return !collapsedMap.get(group.discordId);
    if (autoCollapseSafe && !groupHasAttention(group)) return false;
    return group.newCount > 0 || group.conflictCount > 0;
  };

  const toggleExpand = (discordId, currentlyExpanded) => {
    if (typeof onToggleExpand === 'function') {
      onToggleExpand(discordId, currentlyExpanded);
      return;
    }
    setInternalCollapsedMap((prev) => {
      const next = new Map(prev);
      next.set(discordId, currentlyExpanded);
      return next;
    });
  };

  if (memberGroups.length === 0) {
    const safeCounts = totalCounts || { all: 0, actionable: 0, synced: 0 };
    const isAllSynced =
      statusFilter === 'actionable' &&
      !hasExtraFilters &&
      safeCounts.synced > 0 &&
      safeCounts.actionable === 0;

    if (isAllSynced) {
      return (
        <section
          role="status"
          className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/25 bg-[#111114] px-6 py-12 text-center"
        >
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <p className="text-sm font-semibold text-white">
            Tất cả {safeCounts.synced} clear tuần này đã được đồng bộ!
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Live Watch vẫn đang theo dõi — trận clear mới sẽ tự động hiện ngay tại đây.
          </p>
          {typeof onShowAll === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onShowAll}
              className="mt-4 h-8 border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              Xem tất cả ({safeCounts.all})
            </Button>
          )}
        </section>
      );
    }

    if (safeCounts.all === 0) {
      return (
        <section
          role="status"
          className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-12 text-center"
        >
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/60 text-zinc-400">
            <SearchX className="h-5 w-5" />
          </span>
          <p className="text-sm font-semibold text-zinc-200">
            Chưa có trận raid hợp lệ nào trong tuần này từ encounters.db
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Hoàn thành một gate raid (Act 4, Kazeros, Serca, Horizon, Belgardin) rồi quay lại — Live Watch sẽ tự cập nhật.
          </p>
        </section>
      );
    }

    return (
      <section
        role="status"
        className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-12 text-center"
      >
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/60 text-zinc-400">
          <SearchX className="h-5 w-5" />
        </span>
        <p className="text-sm font-semibold text-zinc-200">
          Không có mục nào khớp bộ lọc hiện tại
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Thử chuyển trạng thái sang &ldquo;Tất cả&rdquo; hoặc xóa từ khóa tìm kiếm.
        </p>
        {typeof onResetFilters === 'function' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="mt-4 h-8 border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            Đặt lại bộ lọc
          </Button>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-2.5">
      {memberGroups.map((group) => {
        const expanded = isExpanded(group);
        const selectableItems = group.items.filter(
          (item) => item.status === 'new' || item.status === 'conflict',
        );
        const selectableNewKeys = group.items
          .filter((item) => item.status === 'new' && item.defaultSelected)
          .map((item) => item.clientKey);
        const unselectedSafeNewKeys = selectableNewKeys.filter((k) => !selectedKeys.has(k));
        const selectedInGroup = selectableItems.filter((item) =>
          selectedKeys.has(item.clientKey),
        ).length;
        const allSafeNewSelected =
          selectableNewKeys.length > 0 && unselectedSafeNewKeys.length === 0;
        const headerChecked = allSafeNewSelected;
        const headerIndeterminate = !headerChecked && selectedInGroup > 0;
        const canToggleGroup = selectableNewKeys.length > 0 || selectedInGroup > 0;

        const handleGroupCheckboxChange = () => {
          if (unselectedSafeNewKeys.length > 0) {
            onSelectMemberNew(selectableNewKeys);
          } else if (selectedInGroup > 0) {
            onClearMember(group.items.map((item) => item.clientKey));
          }
        };

        const hasAttention = groupHasAttention(group);
        const raidSummary = buildRaidSummaryPills(group.items);

        return (
          <div
            key={group.discordId}
            className={`overflow-hidden rounded-2xl border bg-[#111114] ${
              !expanded && hasAttention ? 'border-amber-500/40' : 'border-zinc-800/90'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-zinc-900/60">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleExpand(group.discordId, expanded)}
                  aria-label={expanded ? `Thu gọn ${group.displayName}` : `Mở rộng ${group.displayName}`}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-800/80 hover:text-zinc-200"
                >
                  {expanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-zinc-500" />
                  )}
                </button>

                {selectableItems.length > 0 && (
                  <SyncCheckbox
                    standalone
                    checked={headerChecked}
                    indeterminate={headerIndeterminate}
                    disabled={!canToggleGroup}
                    onChange={handleGroupCheckboxChange}
                    ariaLabel={`Chọn các mục an toàn của ${group.displayName}`}
                    title={
                      !canToggleGroup
                        ? 'Chọn thủ công từng mục bên dưới để tránh ghi đè nhầm'
                        : unselectedSafeNewKeys.length > 0
                          ? `Chọn ${unselectedSafeNewKeys.length} clear mới của ${group.displayName}`
                          : `Bỏ chọn nhóm ${group.displayName}`
                    }
                  />
                )}

                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleExpand(group.discordId, expanded)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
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
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-zinc-400">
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
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {raidSummary.pills.map(([label, count]) => (
                  <span
                    key={label}
                    className={`hidden items-center gap-1 whitespace-nowrap rounded-md border border-zinc-800 bg-zinc-950/75 px-2 py-0.5 text-[10px] font-medium tabular-nums sm:inline-flex ${
                      raidSummary.muted ? 'text-zinc-500' : 'text-zinc-400'
                    }`}
                  >
                    <span
                      className={`font-mono font-semibold ${
                        raidSummary.muted ? 'text-zinc-400' : 'text-white'
                      }`}
                    >
                      {count}×
                    </span>
                    <span>{label}</span>
                  </span>
                ))}
                {raidSummary.overflowCount > 0 && (
                  <span className="hidden items-center rounded-md border border-zinc-800 bg-zinc-950/75 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-400 sm:inline-flex">
                    +{raidSummary.overflowCount}
                  </span>
                )}
                {unselectedSafeNewKeys.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectMemberNew(selectableNewKeys)}
                    className="h-7 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-emerald-300 hover:bg-zinc-800"
                  >
                    Chọn mới ({unselectedSafeNewKeys.length})
                  </Button>
                )}
              </div>
            </div>

            {expanded && (
              <div className="grid grid-cols-1 gap-1.5 border-t border-zinc-800 bg-zinc-950/60 p-2.5 xl:grid-cols-2">
                {group.items.map((item) => {
                  const selectable = item.status === 'new' || item.status === 'conflict';
                  const checked = selectedKeys.has(item.clientKey);
                  const isConflictRow = item.status === 'conflict';
                  const showAccountBadge =
                    item.hasMultipleAccounts &&
                    item.accountName &&
                    item.accountName.toLowerCase() !== String(item.characterName || '').toLowerCase();
                  const hasWarningOrNote =
                    (item.status === 'new' && item.isFullClear === false) ||
                    item.duplicateNameWarning ||
                    Boolean(item.supersededByModeLabel) ||
                    (item.willPreserveBaselineMode && item.baselineModeLabel) ||
                    (isConflictRow && checked);
                  const isFullWidth = isConflictRow || hasWarningOrNote;

                  return (
                    <label
                      key={item.clientKey}
                      className={`relative flex items-start gap-2.5 overflow-hidden rounded-xl border px-3 py-2.5 transition ${
                        isFullWidth ? 'xl:col-span-2' : ''
                      } ${
                        selectable
                          ? checked
                            ? isConflictRow
                              ? 'group cursor-pointer border-amber-500/40 admin-sync-row-conflict'
                              : 'group cursor-pointer border-violet-500/35 admin-sync-row-selected'
                            : isConflictRow
                              ? 'group cursor-pointer border-amber-500/30 bg-[#111114] hover:border-amber-500/40 hover:bg-zinc-900/60'
                              : 'group cursor-pointer border-zinc-800/80 bg-[#111114] hover:border-zinc-700 hover:bg-zinc-900/60'
                          : 'border-zinc-800/80 bg-[#111114] opacity-65'
                      }`}
                    >
                      <SyncCheckbox
                        disabled={!selectable}
                        checked={checked}
                        tone={isConflictRow ? 'amber' : 'violet'}
                        onChange={() => onToggleKey(item)}
                        ariaLabel={`Chọn ${item.characterName} - ${item.raidLabel} ${item.modeLabel}`}
                        className="mt-0.5 shrink-0"
                      />

                      {item.iconUrl ? (
                        <img
                          src={item.iconUrl}
                          alt={item.className}
                          title={item.className}
                          className="mt-0.5 h-6 w-6 shrink-0 rounded-md border border-zinc-800 bg-zinc-900 object-contain p-0.5"
                        />
                      ) : (
                        <span className="mt-0.5 h-6 w-6 shrink-0 rounded-md border border-zinc-800 bg-zinc-900" />
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Line 1: Identity + Raid + StatusBadge */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                            <span className="truncate text-xs font-semibold text-white">
                              {item.characterName}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                              {item.itemLevel.toFixed(0)}
                            </span>
                            <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-medium text-violet-200">
                              {item.raidLabel} {item.modeLabel} · {item.gates.join('-')}
                            </span>
                          </div>
                          <div className="shrink-0">
                            <StatusBadge item={item} />
                          </div>
                        </div>

                        {/* Line 2: Co-raid / solo / account + timestamp */}
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {item.isCoRaid ? (
                              <span className="inline-flex items-center gap-1 text-sky-300">
                                <Users className="h-3 w-3" />
                                <span>{item.sourceCharName}</span>
                              </span>
                            ) : item.modeKey === 'solo' ? (
                              <span className="text-zinc-500">Solo (không lan party)</span>
                            ) : null}
                            {showAccountBadge && (
                              <span className="rounded bg-zinc-900/80 px-1.5 py-0.5 text-[10px] text-zinc-400">
                                {item.accountName}
                              </span>
                            )}
                          </div>
                          <span className="whitespace-nowrap font-mono tabular-nums text-zinc-400">
                            {formatEncounterTime(item.clearedAt)}
                          </span>
                        </div>

                        {/* Line 3: Warnings / notes (full width) */}
                        {hasWarningOrNote && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
                            {item.status === 'new' && item.isFullClear === false && (
                              <span className="inline-flex items-center gap-1 text-zinc-400">
                                <Clock className="h-3 w-3" />
                                Chưa đủ gate ({item.gates.length}/{item.totalGates}) — chờ đủ gate mới tự tick &amp; tự ghi
                              </span>
                            )}
                            {item.duplicateNameWarning && (
                              <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                Trùng tên giữa nhiều roster — hãy tự chọn đúng chủ char
                              </span>
                            )}
                            {item.supersededByModeLabel && (
                              <span className="inline-flex items-center gap-1 text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                Cùng raid có bản {item.supersededByModeLabel} mới hơn (mặc định bỏ tick)
                              </span>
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
                        )}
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
