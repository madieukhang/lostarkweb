import { Lock } from 'lucide-react';
import ClassIcon from '@/components/ClassIcon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const RAID_PILL_STYLES = {
  done: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20',
  partial: 'border-amber-400/35 bg-amber-400/12 text-amber-200 hover:bg-amber-400/20',
  pending: 'border-zinc-800 bg-zinc-900/90 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200',
};

export default function RaidCompactCardsView({
  members,
  selectedRaidId = '',
  onSelectRaidId,
  onOpenMemberDetail,
}) {
  const items = [];
  for (const member of members || []) {
    for (const account of member.accounts || []) {
      for (const character of account.characters || []) {
        items.push({ member, account, character });
      }
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>Clear</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span>Partial</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-500" />
            <span>Chưa clear</span>
          </span>
        </div>
        <span className="font-mono tabular-nums text-zinc-400">
          {items.length} nhân vật
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ member, account, character }) => {
          const multiRoster = (member.accounts || []).length > 1;
          return (
            <article
              key={`${member.discordId}-${account.accountKey}-${character.id}`}
              className="space-y-2.5 rounded-xl border border-zinc-800/90 bg-[#111114] p-3 transition hover:border-zinc-700/90"
            >
              {/* Top row: Character + Member + iLvl/Role */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ClassIcon classId={character.classId} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-white">
                        {character.name}
                      </span>
                      {character.publicLogDisabled && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex shrink-0 text-amber-300">
                              <Lock className="h-3 w-3" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">
                            lostark.bible báo Logs not enabled cho nhân vật này
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        typeof onOpenMemberDetail === 'function' &&
                        onOpenMemberDetail(member.discordId)
                      }
                      className="block max-w-full truncate text-left text-[11px] text-zinc-400 transition hover:text-violet-300 hover:underline"
                    >
                      {member.isManagerRoster ? '👑 ' : ''}
                      {member.displayName}
                      {multiRoster ? ` · ${account.accountName}` : ''}
                    </button>
                  </div>
                </div>

                <div className="shrink-0 font-mono text-xs tabular-nums">
                  <span className="text-zinc-200">{character.itemLevel.toFixed(0)}</span>
                  <span className="mx-1 text-zinc-600">·</span>
                  <span
                    className={
                      character.role === 'support'
                        ? 'font-semibold text-emerald-300'
                        : 'text-zinc-300'
                    }
                  >
                    {character.role === 'support' ? 'SUP' : 'DPS'}
                  </span>
                </div>
              </div>

              {/* Bottom row: Color-coded Raid Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(character.raids || []).map((raid) => {
                  const gates = raid.gates || [];
                  const doneGates = gates.filter((g) => g.done).length;
                  const active = selectedRaidId === raid.raidId;
                  const pillStyle = RAID_PILL_STYLES[raid.status] || RAID_PILL_STYLES.pending;
                  const gateSummary = gates
                    .map((g) => `${g.key} ${g.done ? '✓' : '○'}`)
                    .join(' · ');
                  const lastCompletedAt = gates
                    .map((g) => g.completedAt)
                    .filter((ts) => Number.isFinite(ts) && ts > 0)
                    .sort((a, b) => b - a)[0];

                  return (
                    <Tooltip key={raid.raidId}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() =>
                            typeof onSelectRaidId === 'function' &&
                            onSelectRaidId(active ? '' : raid.raidId)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition ${pillStyle} ${
                            active ? 'ring-1 ring-violet-500/60' : ''
                          }`}
                        >
                          {raid.status === 'done' && <span>✓</span>}
                          <span>
                            {raid.label}
                            {raid.retired ? ' (retired)' : ''}
                          </span>
                          {raid.status === 'partial' && (
                            <span className="rounded bg-amber-400/20 px-1 font-mono text-[10px] tabular-nums text-amber-200">
                              {doneGates}/{gates.length}
                            </span>
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <div className="space-y-0.5">
                          <p className="font-medium text-white">
                            {raid.label}: {gateSummary || `${doneGates}/${gates.length}`}
                          </p>
                          {lastCompletedAt && (
                            <p className="text-[11px] text-zinc-400">
                              Cập nhật: {new Date(lastCompletedAt).toLocaleString('vi-VN')}
                            </p>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
