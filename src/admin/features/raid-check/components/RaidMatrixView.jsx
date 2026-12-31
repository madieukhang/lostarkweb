import { ArrowDown, ArrowUp, ArrowUpDown, CheckCheck, Crown, Lock, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import ClassIcon from '@/components/ClassIcon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCharacterQuickTickState, makeQuickTickKey } from '../quickTick';
import { formatCombatPower, sortMatrixRows } from '../selectors';
import RaidSetPopover from './RaidSetPopover';

const MATRIX_SORT_STORAGE_KEY = 'lostark_admin_raid_matrix_sort_v1';
const VALID_MATRIX_SORTS = new Set([
  'cp_desc',
  'cp_asc',
  'role_sup',
  'role_dps',
  'name_asc',
  'member_asc',
]);

function loadMatrixSortPrefs() {
  const defaults = { sortBy: 'cp_desc', pendingFirst: false };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(MATRIX_SORT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      sortBy: VALID_MATRIX_SORTS.has(parsed?.sortBy) ? parsed.sortBy : 'cp_desc',
      pendingFirst: Boolean(parsed?.pendingFirst),
    };
  } catch {
    return defaults;
  }
}

function saveMatrixSortPrefs(prefs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MATRIX_SORT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

const MATRIX_SORT_PRESETS = [
  { id: 'cp_desc', label: 'CP giảm dần' },
  { id: 'role_sup', label: 'SUP → DPS' },
  { id: 'member_asc', label: 'Member A → Z' },
];

export default function RaidMatrixView({
  members,
  breakdown = [],
  selectedRaidIds = [],
  onToggleRaidId,
  onOpenMemberDetail,
  onRaidSet,
  busyRaidKey = null,
  quickTickMode = false,
  isBatchSaving = false,
  stagedMap = null,
  onQuickToggleRaid,
  onQuickToggleCharacter,
}) {
  const [sortPrefs, setSortPrefs] = useState(() => loadMatrixSortPrefs());
  const { sortBy, pendingFirst } = sortPrefs;

  const setSortBy = (updater) => {
    setSortPrefs((prev) => {
      const nextSort = typeof updater === 'function' ? updater(prev.sortBy) : updater;
      const next = {
        sortBy: VALID_MATRIX_SORTS.has(nextSort) ? nextSort : 'cp_desc',
        pendingFirst: prev.pendingFirst,
      };
      saveMatrixSortPrefs(next);
      return next;
    });
  };

  const setPendingFirst = (updater) => {
    setSortPrefs((prev) => {
      const next = {
        sortBy: prev.sortBy,
        pendingFirst: Boolean(typeof updater === 'function' ? updater(prev.pendingFirst) : updater),
      };
      saveMatrixSortPrefs(next);
      return next;
    });
  };

  const selectedRaidSet = new Set(Array.isArray(selectedRaidIds) ? selectedRaidIds : []);
  // Build columns from breakdown (already ordered) or fallback to raids present in members
  const columns =
    breakdown.length > 0
      ? breakdown
      : (() => {
          const map = new Map();
          for (const member of members || []) {
            for (const acc of member.accounts || []) {
              for (const char of acc.characters || []) {
                for (const raid of char.raids || []) {
                  let col = map.get(raid.raidId);
                  if (!col) {
                    col = {
                      raidId: raid.raidId,
                      label: raid.label,
                      retired: Boolean(raid.retired),
                      pending: 0,
                      supports: 0,
                      dps: 0,
                    };
                    map.set(raid.raidId, col);
                  }
                  if (raid.status !== 'done') {
                    col.pending += 1;
                    if (char.role === 'support') col.supports += 1;
                    else col.dps += 1;
                  }
                }
              }
            }
          }
          return [...map.values()];
        })();

  const visibleColumns =
    selectedRaidSet.size > 0
      ? columns.filter((c) => selectedRaidSet.has(c.raidId))
      : columns;

  const rows = useMemo(() => {
    const rawRows = [];
    for (const member of members || []) {
      for (const account of member.accounts || []) {
        for (const character of account.characters || []) {
          rawRows.push({ member, account, character });
        }
      }
    }
    return sortMatrixRows(rawRows, {
      sortBy,
      pendingFirst,
      targetRaidIds: selectedRaidIds,
    });
  }, [members, sortBy, pendingFirst, selectedRaidIds]);

  const toggleHeaderSort = (primary, secondary) => {
    setSortBy((prev) => (prev === primary ? secondary : primary));
  };

  const renderSortIcon = (ascId, descId) => {
    if (sortBy === ascId) return <ArrowUp className="h-3 w-3 text-violet-400" />;
    if (sortBy === descId) return <ArrowDown className="h-3 w-3 text-violet-400" />;
    return <ArrowUpDown className="h-3 w-3 text-zinc-600" />;
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-[#111114] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-500">Sắp xếp:</span>
          {MATRIX_SORT_PRESETS.map((preset) => {
            const active =
              sortBy === preset.id ||
              (preset.id === 'cp_desc' && sortBy === 'cp_asc') ||
              (preset.id === 'role_sup' && sortBy === 'role_dps') ||
              (preset.id === 'member_asc' && sortBy === 'name_asc');
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSortBy(preset.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-100'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPendingFirst((v) => !v)}
          aria-pressed={pendingFirst}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            pendingFirst
              ? 'border-amber-400/45 bg-amber-400/15 text-amber-200'
              : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <span>Chưa xong lên đầu</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-800/90 bg-[#111114]">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-950/90">
              <th className="sticky left-0 z-10 border-r border-zinc-800 bg-zinc-950 px-4 py-2.5 font-semibold text-zinc-300">
                <button
                  type="button"
                  onClick={() => toggleHeaderSort('member_asc', 'name_asc')}
                  className="inline-flex items-center gap-1.5 hover:text-white"
                  title="Bấm để chuyển giữa Member A→Z và Nhân vật A→Z"
                >
                  <span>
                    {sortBy === 'name_asc' ? 'Nhân vật A→Z' : 'Nhân vật / Member'}
                  </span>
                  {renderSortIcon('member_asc', 'name_asc')}
                </button>
              </th>
              <th className="px-3 py-2.5 font-mono font-semibold text-zinc-400">
                <button
                  type="button"
                  onClick={() => toggleHeaderSort('cp_desc', 'cp_asc')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <span>CP · iLvl</span>
                  {renderSortIcon('cp_asc', 'cp_desc')}
                </button>
              </th>
              <th className="px-2.5 py-2.5 font-mono font-semibold text-zinc-400">
                <button
                  type="button"
                  onClick={() => toggleHeaderSort('role_sup', 'role_dps')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <span>Role</span>
                  {renderSortIcon('role_dps', 'role_sup')}
                </button>
              </th>
              {visibleColumns.map((col) => {
                const active = selectedRaidSet.has(col.raidId);
                const isAllClear = col.pending === 0;
                return (
                  <th key={col.raidId} className="border-l border-zinc-800/80 px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        typeof onToggleRaidId === 'function' && onToggleRaidId(col.raidId)
                      }
                      className={`flex w-full flex-col gap-0.5 rounded-lg px-2 py-1 text-left transition ${
                        active
                          ? 'bg-violet-500/20 ring-1 ring-violet-500/50'
                          : 'hover:bg-zinc-900'
                      }`}
                    >
                      <span className="truncate font-semibold text-zinc-100">
                        {col.label}
                        {col.retired && (
                          <span className="ml-1 text-[10px] font-normal text-zinc-500">
                            (retired)
                          </span>
                        )}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isAllClear ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {isAllClear ? '✓ Clear' : `S:${col.supports} · D:${col.dps}`}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-800/80">
            {rows.map(({ member, account, character }) => {
              const multiRoster = (member.accounts || []).length > 1;
              const raidMap = new Map((character.raids || []).map((r) => [r.raidId, r]));
              const cpText = formatCombatPower(character);
              const visibleCharRaids = visibleColumns
                .map((col) => raidMap.get(col.raidId))
                .filter(Boolean);
              const charTickState = stagedMap
                ? getCharacterQuickTickState(stagedMap, {
                    discordId: member.discordId,
                    accountKey: account.accountKey,
                    character,
                    raids: visibleCharRaids,
                  })
                : {
                    totalRaids: visibleCharRaids.length,
                    effectiveDoneCount: 0,
                    stagedCount: 0,
                    allEffectiveDone: false,
                    nextIntent: 'none',
                  };

              return (
                <tr
                  key={`${member.discordId}-${account.accountKey}-${character.id}`}
                  className={`group transition-colors hover:bg-zinc-900/60 ${
                    charTickState.stagedCount > 0 ? 'admin-sync-row-selected' : ''
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 border-r border-zinc-800/80 px-4 py-2.5 transition-colors ${
                      charTickState.stagedCount > 0
                        ? 'admin-matrix-sticky-selected'
                        : 'bg-[#111114] group-hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ClassIcon classId={character.classId} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-white">{character.name}</span>
                            {character.publicLogDisabled && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex text-amber-300">
                                    <Lock className="h-3 w-3" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">Private Log</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              typeof onOpenMemberDetail === 'function' &&
                              onOpenMemberDetail(member.discordId)
                            }
                            className="inline-flex max-w-full items-center gap-1 truncate text-[11px] text-zinc-400 transition hover:text-violet-300 hover:underline"
                          >
                            {member.isManagerRoster && (
                              <Crown className="h-3 w-3 shrink-0 text-amber-400" aria-label="Raid Manager" />
                            )}
                            <span className="truncate">
                              {member.displayName}
                              {multiRoster ? ` · ${account.accountName}` : ''}
                            </span>
                          </button>
                        </div>
                      </div>

                      {quickTickMode &&
                        visibleCharRaids.length > 0 &&
                        typeof onQuickToggleCharacter === 'function' && (
                          <button
                            type="button"
                            disabled={isBatchSaving}
                            data-intent={charTickState.nextIntent}
                            aria-pressed={charTickState.allEffectiveDone}
                            onClick={() =>
                              onQuickToggleCharacter({
                                member,
                                account,
                                character,
                                raids: visibleCharRaids,
                              })
                            }
                            title={
                              charTickState.nextIntent === 'complete_all'
                                ? `Tick Complete cả ${charTickState.totalRaids} raid đang hiển thị`
                                : charTickState.nextIntent === 'undo_staged'
                                  ? 'Bỏ nháp Complete cho nhân vật này'
                                  : `Reset cả ${charTickState.totalRaids} raid đang hiển thị`
                            }
                            className="admin-quick-char-btn inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium disabled:opacity-55"
                          >
                            {charTickState.nextIntent === 'complete_all' && (
                              <>
                                <CheckCheck className="h-3 w-3" />
                                <span>Cả {charTickState.totalRaids}</span>
                              </>
                            )}
                            {charTickState.nextIntent === 'undo_staged' && (
                              <span>
                                {charTickState.effectiveDoneCount}/{charTickState.totalRaids}
                              </span>
                            )}
                            {charTickState.nextIntent === 'reset_all' && (
                              <>
                                <RotateCcw className="h-3 w-3" />
                                <span>RS {charTickState.totalRaids}</span>
                              </>
                            )}
                          </button>
                        )}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums">
                    <div className={cpText ? 'font-semibold text-zinc-100' : 'text-zinc-500'}>
                      {cpText ? `CP ${cpText}` : 'CP —'}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {character.itemLevel.toFixed(0)}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-2.5 py-2.5 font-mono">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        character.role === 'support'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {character.role === 'support' ? 'SUP' : 'DPS'}
                    </span>
                  </td>

                  {visibleColumns.map((col) => {
                    const raid = raidMap.get(col.raidId);
                    if (!raid) {
                      return (
                        <td
                          key={col.raidId}
                          className="border-l border-zinc-800/70 px-3 py-2.5 text-center font-mono text-zinc-600"
                        >
                          —
                        </td>
                      );
                    }

                    const rowKey = makeQuickTickKey(
                      member.discordId,
                      account.accountKey,
                      character.id,
                      raid.raidKey,
                    );
                    const staged = stagedMap ? stagedMap.get(rowKey) : undefined;
                    const isBusy = busyRaidKey === rowKey;

                    if (quickTickMode && typeof onQuickToggleRaid === 'function') {
                      const nextActionLabel = staged
                        ? `Bỏ nháp ${staged.action === 'complete' ? 'Complete' : 'Reset'} ${character.name} · ${raid.label}`
                        : raid.status === 'done'
                          ? `Đánh dấu Reset ${character.name} · ${raid.label}`
                          : `Đánh dấu Complete ${character.name} · ${raid.label}`;
                      return (
                        <td key={col.raidId} className="border-l border-zinc-800/70 px-2.5 py-2.5">
                          <button
                            type="button"
                            disabled={isBatchSaving}
                            aria-pressed={Boolean(staged)}
                            aria-label={nextActionLabel}
                            title={nextActionLabel}
                            onClick={() =>
                              onQuickToggleRaid({
                                member,
                                account,
                                character,
                                raid,
                              })
                            }
                            className={`flex w-full items-center justify-center gap-1 rounded-md border px-1.5 py-1 font-mono text-[11px] font-medium tabular-nums transition disabled:opacity-55 ${
                              staged?.action === 'complete'
                                ? 'admin-quick-pill-complete'
                                : staged?.action === 'reset'
                                  ? 'admin-quick-pill-reset'
                                  : 'border-transparent hover:border-violet-500/40 hover:bg-violet-500/10'
                            }`}
                          >
                            {staged?.action === 'complete' ? (
                              <span>+✓ Complete</span>
                            ) : staged?.action === 'reset' ? (
                              <span>↺ Reset</span>
                            ) : (
                              (raid.gates || []).map((gate) => (
                                <span
                                  key={gate.key}
                                  className={`flex-1 rounded border px-1.5 py-0.5 text-center font-medium ${
                                    gate.done
                                      ? 'border-emerald-500/30 bg-emerald-500/20 text-emerald-200'
                                      : raid.status === 'partial'
                                        ? 'border-amber-400/30 bg-amber-400/15 text-amber-200'
                                        : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                                  }`}
                                >
                                  {gate.key}
                                </span>
                              ))
                            )}
                          </button>
                        </td>
                      );
                    }

                    const cellContent = (
                      <button
                        type="button"
                        disabled={isBusy || isBatchSaving}
                        onClick={(e) => {
                          if (
                            (e.ctrlKey || e.metaKey) &&
                            !isBatchSaving &&
                            typeof onQuickToggleRaid === 'function'
                          ) {
                            e.preventDefault();
                            e.stopPropagation();
                            onQuickToggleRaid({
                              member,
                              account,
                              character,
                              raid,
                            });
                          }
                        }}
                        className="flex w-full items-center gap-1 rounded-md font-mono text-[11px] tabular-nums transition hover:opacity-90 disabled:opacity-60"
                      >
                        {staged?.action === 'complete' ? (
                          <span className="admin-quick-pill-complete w-full rounded border px-1.5 py-1 text-center">
                            +✓ Complete
                          </span>
                        ) : staged?.action === 'reset' ? (
                          <span className="admin-quick-pill-reset w-full rounded border px-1.5 py-1 text-center">
                            ↺ Reset
                          </span>
                        ) : (
                          (raid.gates || []).map((gate) => (
                            <span
                              key={gate.key}
                              className={`flex-1 rounded border px-1.5 py-1 text-center font-medium ${
                                gate.done
                                  ? 'border-emerald-500/30 bg-emerald-500/20 text-emerald-200'
                                  : raid.status === 'partial'
                                    ? 'border-amber-400/30 bg-amber-400/15 text-amber-200'
                                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                              }`}
                            >
                              {gate.key}
                            </span>
                          ))
                        )}
                      </button>
                    );

                    return (
                      <td key={col.raidId} className="border-l border-zinc-800/70 px-2.5 py-2.5">
                        {typeof onRaidSet === 'function' ? (
                          <RaidSetPopover
                            raid={raid}
                            characterName={character.name}
                            isBusy={isBusy || isBatchSaving}
                            isFiltered={selectedRaidSet.has(col.raidId)}
                            onSelectAction={({ action, gate }) =>
                              onRaidSet({
                                member,
                                account,
                                character,
                                raid,
                                action,
                                gate,
                              })
                            }
                            onToggleFilter={
                              typeof onToggleRaidId === 'function'
                                ? () => onToggleRaidId(col.raidId)
                                : undefined
                            }
                          >
                            {cellContent}
                          </RaidSetPopover>
                        ) : (
                          cellContent
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
