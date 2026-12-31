import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  EyeOff,
  SearchX,
  Swords,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import SyncCheckbox from './SyncCheckbox';

function formatEncounterTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function participantStatusChip(p) {
  if (p.status === 'new') {
    return (
      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
        {p.isPartialUpgrade ? 'Nâng gate' : 'Mới'}
      </span>
    );
  }
  if (p.status === 'conflict') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
        <AlertTriangle className="h-2.5 w-2.5" />
        Lệch ({p.existingModeLabel})
      </span>
    );
  }
  if (p.status === 'synced') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
        <Check className="h-2.5 w-2.5 text-emerald-400" />
        Đã ghi
      </span>
    );
  }
  if (p.status === 'ineligible') {
    return (
      <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-300">
        Thiếu iLvl
      </span>
    );
  }
  return (
    <span className="rounded bg-zinc-900/80 px-1.5 py-0.5 text-[10px] text-zinc-500">
      PUG
    </span>
  );
}

export default function EncounterTimelineList({
  encounters,
  itemsByKey,
  selectedKeys,
  onToggleKey,
  onSelectEncounterNew,
  onClearEncounter,
  hidePugs = true,
  onToggleHidePugs,
  collapsedMap: controlledCollapsedMap,
  onToggleExpand,
  totalCounts,
  statusFilter = 'actionable',
  hasExtraFilters = false,
  onShowAll,
  onResetFilters,
}) {
  const [internalCollapsedMap, setInternalCollapsedMap] = useState(() => new Map());
  const collapsedMap = controlledCollapsedMap || internalCollapsedMap;

  const isExpanded = (enc) => {
    if (collapsedMap.has(enc.id)) return !collapsedMap.get(enc.id);
    return true;
  };

  const toggleExpand = (encounterId, currentlyExpanded) => {
    if (typeof onToggleExpand === 'function') {
      onToggleExpand(encounterId, currentlyExpanded);
      return;
    }
    setInternalCollapsedMap((prev) => {
      const next = new Map(prev);
      next.set(encounterId, currentlyExpanded);
      return next;
    });
  };
  if (encounters.length === 0) {
    const safeCounts = totalCounts || { encounters: 0, actionableEncounters: 0, synced: 0 };
    const isAllSynced =
      statusFilter === 'actionable' &&
      !hasExtraFilters &&
      safeCounts.encounters > 0 &&
      safeCounts.actionableEncounters === 0;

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
            Mọi trận clear tuần này đều đã đồng bộ xong!
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Bạn có thể xem lại toàn bộ {safeCounts.encounters} trận party đã đi chung trong tuần.
          </p>
          {typeof onShowAll === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onShowAll}
              className="mt-4 h-8 border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              Xem tất cả ({safeCounts.encounters} trận)
            </Button>
          )}
        </section>
      );
    }

    if (safeCounts.encounters === 0) {
      return (
        <section
          role="status"
          className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-12 text-center"
        >
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/60 text-zinc-400">
            <SearchX className="h-5 w-5" />
          </span>
          <p className="text-sm font-semibold text-zinc-200">
            Chưa có trận raid hợp lệ nào trong tuần này
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Live Watch đang hoạt động — trận vừa clear sẽ hiện ngay tại đây.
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
          Không có trận clear nào khớp bộ lọc hiện tại
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Thử tắt &ldquo;Đi cùng member&rdquo; hoặc chuyển bộ lọc sang &ldquo;Tất cả&rdquo;.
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
    <div className="space-y-3">
      {encounters.map((enc) => {
        const newKeys = [
          ...new Set(
            enc.participants
              .filter(
                (p) =>
                  p.managed &&
                  p.status === 'new' &&
                  p.defaultSelected &&
                  p.clientKey &&
                  itemsByKey.has(p.clientKey),
              )
              .map((p) => p.clientKey),
          ),
        ];
        const selectableKeys = [
          ...new Set(
            enc.participants
              .filter(
                (p) =>
                  p.managed &&
                  (p.status === 'new' || p.status === 'conflict') &&
                  p.clientKey &&
                  itemsByKey.has(p.clientKey),
              )
              .map((p) => p.clientKey),
          ),
        ];
        const unselectedNewKeys = newKeys.filter((k) => !selectedKeys.has(k));
        const selectedInEncCount = selectableKeys.filter((k) => selectedKeys.has(k)).length;
        const expanded = isExpanded(enc);
        const pugCount = enc.participants.filter((p) => !p.managed).length;
        const visibleParticipants = hidePugs
          ? enc.participants.filter((p) => p.managed)
          : enc.participants;
        const encounterLabel = `${enc.raidLabel} ${enc.modeLabel} ${enc.gate}`;

        return (
          <div
            key={enc.id}
            className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]"
          >
            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-zinc-900/60 ${
                expanded ? 'border-b border-zinc-800' : ''
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-label={expanded ? `Thu gọn ${encounterLabel}` : `Mở rộng ${encounterLabel}`}
                  onClick={() => toggleExpand(enc.id, expanded)}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-800/80 hover:text-zinc-200"
                >
                  {expanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-zinc-500" />
                  )}
                </button>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleExpand(enc.id, expanded)}
                  className="flex min-w-0 flex-wrap items-center gap-2 text-left"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
                    <Swords className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {enc.raidLabel} {enc.modeLabel}
                  </span>
                  <Badge className="border-zinc-700 bg-zinc-900/80 font-mono text-[10px] text-zinc-200 hover:bg-zinc-900/80">
                    {enc.gate}
                  </Badge>
                  <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-zinc-400">
                    {formatEncounterTime(enc.clearedAt)}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {enc.localCharName && (
                  <span className="rounded bg-zinc-900/80 px-2 py-0.5 text-zinc-400">
                    Log từ: <strong className="text-zinc-200">{enc.localCharName}</strong>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-medium tabular-nums text-sky-300">
                  <Users className="h-3 w-3" />
                  {enc.managedCount}/{enc.totalParticipants} member
                </span>
                {hidePugs && pugCount > 0 && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-zinc-700 bg-zinc-900/80 px-2 py-0.5 font-medium tabular-nums text-zinc-400">
                    <EyeOff className="h-3 w-3" />+{pugCount} PUG
                  </span>
                )}
                {enc.newCount > 0 && (
                  <span className="whitespace-nowrap font-semibold tabular-nums text-emerald-400">+{enc.newCount} mới</span>
                )}
                {enc.conflictCount > 0 && (
                  <span className="whitespace-nowrap font-semibold tabular-nums text-amber-400">{enc.conflictCount} lệch</span>
                )}
                {unselectedNewKeys.length > 0 && typeof onSelectEncounterNew === 'function' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectEncounterNew(unselectedNewKeys)}
                    className="h-7 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-emerald-300 hover:bg-zinc-800"
                  >
                    Chọn mới (+{unselectedNewKeys.length})
                  </Button>
                )}
                {selectedInEncCount > 0 && typeof onClearEncounter === 'function' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onClearEncounter(selectableKeys)}
                    className="h-7 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-zinc-300 hover:bg-zinc-800"
                  >
                    Bỏ chọn
                  </Button>
                )}
              </div>
            </div>

            {expanded &&
              (visibleParticipants.length === 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-2 bg-zinc-950/60 px-4 py-4 text-xs text-zinc-400">
                  <span>Trận này chỉ có {pugCount} người chơi PUG (đang ẩn).</span>
                  {typeof onToggleHidePugs === 'function' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onToggleHidePugs}
                      className="h-7 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-zinc-200 hover:bg-zinc-800"
                    >
                      Hiện PUG
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 bg-zinc-950/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
                  {visibleParticipants.map((p) => {
                    const aggItem = p.clientKey ? itemsByKey.get(p.clientKey) : null;
                    const selectable =
                      p.managed && (p.status === 'new' || p.status === 'conflict') && Boolean(aggItem);
                    const checked = p.clientKey ? selectedKeys.has(p.clientKey) : false;

                    if (!p.managed) {
                      return (
                        <div
                          key={`${enc.id}:${p.charName}`}
                          className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 px-2.5 py-2 opacity-55"
                        >
                          {p.iconUrl ? (
                            <img
                              src={p.iconUrl}
                              alt={p.className}
                              title={p.className}
                              className="h-6 w-6 shrink-0 rounded object-contain"
                            />
                          ) : (
                            <span className="h-6 w-6 shrink-0 rounded bg-zinc-800" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs text-zinc-300">{p.charName}</p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              {p.isLocalPlayer && (
                                <span className="text-[10px] text-zinc-400">Chủ log</span>
                              )}
                              {participantStatusChip(p)}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const cardTone =
                      p.status === 'conflict'
                        ? checked
                          ? 'border-amber-500/40 admin-sync-row-conflict'
                          : 'border-amber-500/30 bg-zinc-900/80'
                        : p.status === 'new'
                          ? checked
                            ? 'border-violet-500/45 admin-sync-row-selected'
                            : 'border-zinc-700/90 bg-zinc-900/80'
                          : 'border-zinc-800 bg-zinc-900/80';

                    return (
                      <label
                        key={`${enc.id}:${p.charName}`}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition ${cardTone} ${
                          selectable ? 'group cursor-pointer hover:border-violet-400/40' : ''
                        }`}
                      >
                        {selectable && (
                          <SyncCheckbox
                            size="sm"
                            checked={checked}
                            tone={p.status === 'conflict' ? 'amber' : 'violet'}
                            onChange={() => onToggleKey(aggItem)}
                            ariaLabel={`Chọn ${p.charName} (${enc.raidLabel} ${enc.modeLabel})`}
                          />
                        )}
                        {p.iconUrl ? (
                          <img
                            src={p.iconUrl}
                            alt={p.className}
                            title={p.className}
                            className="h-6 w-6 shrink-0 rounded object-contain"
                          />
                        ) : (
                          <span className="h-6 w-6 shrink-0 rounded bg-zinc-800" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            {p.memberIsManager && (
                              <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                            )}
                            <span className="truncate text-xs font-semibold text-white">
                              {p.charName}
                            </span>
                          </div>
                          <p className="truncate text-[10px] tabular-nums text-zinc-400">
                            {p.memberDisplayName}
                            {p.itemLevel > 0 ? ` · ${p.itemLevel.toFixed(0)}` : ''}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {participantStatusChip(p)}
                            {p.status === 'new' && p.isFullClear === false && (
                              <span className="rounded bg-zinc-800/80 px-1 py-0.5 text-[10px] text-zinc-400">
                                Chưa đủ gate
                              </span>
                            )}
                            {p.duplicateNameWarning && (
                              <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[10px] font-medium text-amber-300">
                                Trùng tên
                              </span>
                            )}
                            {p.isLocalPlayer && (
                              <span className="rounded bg-violet-500/15 px-1 py-0.5 text-[10px] text-violet-300">
                                Log
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
}
