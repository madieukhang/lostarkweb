import { Crown, Lock } from 'lucide-react';
import ClassIcon from '@/components/ClassIcon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import RaidSetPopover from './RaidSetPopover';

export default function RaidMatrixView({
  members,
  breakdown = [],
  selectedRaidIds = [],
  onToggleRaidId,
  onOpenMemberDetail,
  onRaidSet,
  busyRaidKey = null,
}) {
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

  const rows = [];
  for (const member of members || []) {
    for (const account of member.accounts || []) {
      for (const character of account.characters || []) {
        rows.push({ member, account, character });
      }
    }
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-zinc-800/90 bg-[#111114]">
      <table className="w-full min-w-[680px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-zinc-800 bg-zinc-950/90">
            <th className="sticky left-0 z-10 border-r border-zinc-800 bg-zinc-950 px-4 py-3 font-semibold text-zinc-300">
              Nhân vật / Member
            </th>
            <th className="px-3 py-3 font-mono font-semibold text-zinc-400">iLvl · Role</th>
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

            return (
              <tr
                key={`${member.discordId}-${account.accountKey}-${character.id}`}
                className="group transition-colors hover:bg-zinc-900/60"
              >
                <td className="sticky left-0 z-10 border-r border-zinc-800/80 bg-[#111114] px-4 py-2.5 transition-colors group-hover:bg-zinc-900">
                  <div className="flex items-center gap-2.5">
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
                </td>

                <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums">
                  <span className="text-zinc-200">{character.itemLevel.toFixed(0)}</span>
                  <span
                    className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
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

                  const rowKey = `${member.discordId}:${account.accountKey}:${character.id}:${raid.raidKey}`;
                  const isBusy = busyRaidKey === rowKey;
                  const cellContent = (
                    <button
                      type="button"
                      disabled={isBusy}
                      className="flex w-full items-center gap-1 rounded-md font-mono text-[11px] tabular-nums transition hover:opacity-90 disabled:opacity-60"
                    >
                      {(raid.gates || []).map((gate) => (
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
                      ))}
                    </button>
                  );

                  return (
                    <td key={col.raidId} className="border-l border-zinc-800/70 px-2.5 py-2.5">
                      {typeof onRaidSet === 'function' ? (
                        <RaidSetPopover
                          raid={raid}
                          characterName={character.name}
                          isBusy={isBusy}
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
  );
}
