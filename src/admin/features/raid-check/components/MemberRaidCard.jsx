import { AlertTriangle, ChevronDown, ChevronRight, Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatRelativeTimeVi, isTimestampStale } from '../selectors';

const SYNC_MODE_META = {
  auto: {
    label: 'Auto-Sync',
    className: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
  local: {
    label: 'Local Sync',
    className: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  },
  off: {
    label: 'Manual',
    className: 'border-zinc-700 bg-zinc-800/90 text-zinc-400',
  },
};

const RAID_STATUS_STYLES = {
  done: {
    symbol: '✓',
    boxClass: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-200',
    symbolClass: 'text-emerald-400',
  },
  partial: {
    symbol: '◐',
    boxClass: 'border-amber-400/35 bg-amber-400/12 text-amber-100',
    symbolClass: 'text-amber-300',
  },
  pending: {
    symbol: '○',
    boxClass: 'border-zinc-700/90 bg-zinc-900/90 text-zinc-300',
    symbolClass: 'text-zinc-500',
  },
};

function computeAccountProgress(account) {
  let done = 0;
  let total = 0;
  let pendingSup = 0;
  let pendingDps = 0;

  for (const char of account.characters) {
    for (const raid of char.raids) {
      total += 1;
      if (raid.status === 'done') {
        done += 1;
      } else if (char.role === 'support') {
        pendingSup += 1;
      } else {
        pendingDps += 1;
      }
    }
  }
  return { done, total, pending: total - done, pendingSup, pendingDps };
}

function computeMemberProgress(member) {
  let done = 0;
  let total = 0;
  let pendingSup = 0;
  let pendingDps = 0;
  let totalChars = 0;

  for (const acc of member.accounts) {
    totalChars += acc.characters.length;
    const accStats = computeAccountProgress(acc);
    done += accStats.done;
    total += accStats.total;
    pendingSup += accStats.pendingSup;
    pendingDps += accStats.pendingDps;
  }
  return { done, total, pending: total - done, pendingSup, pendingDps, totalChars };
}

export default function MemberRaidCard({
  member,
  expanded,
  onToggle,
  nowMs,
  isHidden = false,
  onToggleHidden,
}) {
  const [expandedAccounts, setExpandedAccounts] = useState(() => new Set());
  const syncMeta = SYNC_MODE_META[member.syncMode] || SYNC_MODE_META.off;
  const stats = computeMemberProgress(member);
  const syncStale =
    member.syncMode === 'auto' && isTimestampStale(member.lastAutoManageSyncAt, nowMs);
  const multiRoster = member.accounts.length > 1;

  const toggleAccount = (accountKey) => {
    setExpandedAccounts((prev) => {
      const next = new Set(prev);
      if (next.has(accountKey)) next.delete(accountKey);
      else next.add(accountKey);
      return next;
    });
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/85 shadow-sm">
      {/* Collapsible header */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition hover:bg-zinc-800/40">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="text-zinc-400">
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </span>

            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.displayName}
                className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-xs font-semibold text-zinc-200">
                {String(member.displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {member.isManagerRoster && (
                  <span title="Raid Manager" aria-label="Raid Manager">
                    👑
                  </span>
                )}
                <span className="truncate text-sm font-semibold text-white">{member.displayName}</span>

                <Badge className={`text-[11px] ${syncMeta.className}`}>{syncMeta.label}</Badge>

                {isHidden && (
                  <Badge className="border-zinc-700 bg-zinc-800 text-[11px] text-zinc-300">
                    Đang ẩn
                  </Badge>
                )}

                {member.inGuild === false && (
                  <Badge variant="destructive" className="text-[11px]">
                    Rời server
                  </Badge>
                )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                {member.username && <span className="font-mono">@{member.username}</span>}
                <span>
                  {member.username ? '· ' : ''}
                  {multiRoster ? `${member.accounts.length} roster · ` : ''}
                  {stats.totalChars} char
                </span>
                {member.syncMode === 'auto' && (
                  <span className={syncStale ? 'text-amber-300' : 'text-zinc-400'}>
                    · Sync: {formatRelativeTimeVi(member.lastAutoManageSyncAt, nowMs)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
            {stats.pending > 0 ? (
              <>
                {stats.pendingSup > 0 && (
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                    SUP {stats.pendingSup}
                  </span>
                )}
                {stats.pendingDps > 0 && (
                  <span className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                    DPS {stats.pendingDps}
                  </span>
                )}
                <Badge className="border-amber-400/30 bg-amber-400/15 text-amber-200">
                  {stats.done}/{stats.total} xong
                </Badge>
              </>
            ) : (
              <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                ✓ {stats.done}/{stats.total} xong
              </Badge>
            )}
          </div>
        </button>

        {typeof onToggleHidden === 'function' &&
          (isHidden ? (
            <button
              type="button"
              onClick={onToggleHidden}
              title="Hiện lại member này trong Raid Check"
              aria-label="Hiện lại member"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/90 px-2 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-violet-500/50 hover:bg-zinc-800 hover:text-white"
            >
              <Eye className="h-3.5 w-3.5 text-violet-300" />
              <span>Hiện lại</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleHidden}
              title="Ẩn member này khỏi Raid Check"
              aria-label="Ẩn member"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          ))}
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="divide-y divide-zinc-800/80 border-t border-zinc-800/80 bg-zinc-950/60">
          {member.accounts.map((account) => {
            const refreshStale = isTimestampStale(account.lastRefreshedAt, nowMs);
            const accountExpanded = !multiRoster || expandedAccounts.has(account.accountKey);
            const accStats = multiRoster ? computeAccountProgress(account) : null;

            return (
              <div key={account.accountKey} className={multiRoster ? 'px-4 py-3' : 'p-4'}>
                {multiRoster ? (
                  <button
                    type="button"
                    onClick={() => toggleAccount(account.accountKey)}
                    aria-expanded={accountExpanded}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1 text-left transition hover:bg-zinc-900/70"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                      <span className="text-zinc-400">
                        {accountExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span>{account.isManagerRoster ? '👑' : '📁'}</span>
                      <span>{account.accountName}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        ({account.characters.length} char)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                      {accStats.pending > 0 ? (
                        <>
                          {accStats.pendingSup > 0 && (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.2 text-[10px] text-emerald-300">
                              SUP {accStats.pendingSup}
                            </span>
                          )}
                          {accStats.pendingDps > 0 && (
                            <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.2 text-[10px] text-zinc-300">
                              DPS {accStats.pendingDps}
                            </span>
                          )}
                          <span className="rounded border border-amber-400/30 bg-amber-400/15 px-1.5 py-0.2 text-[10px] text-amber-200">
                            {accStats.done}/{accStats.total}
                          </span>
                        </>
                      ) : (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.2 text-[10px] text-emerald-300">
                          ✓ {accStats.done}/{accStats.total}
                        </span>
                      )}

                      <span
                        className={`flex items-center gap-1 font-sans text-[11px] ${
                          refreshStale ? 'text-amber-300' : 'text-zinc-400'
                        }`}
                      >
                        {refreshStale && <AlertTriangle className="h-3 w-3 shrink-0" />}
                        <span>
                          Refresh roster: {formatRelativeTimeVi(account.lastRefreshedAt, nowMs)}
                        </span>
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                      <span>{account.isManagerRoster ? '👑' : '📁'}</span>
                      <span>{account.accountName}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        ({account.characters.length} char)
                      </span>
                    </div>

                    <div
                      className={`flex items-center gap-1 text-[11px] ${
                        refreshStale ? 'text-amber-300' : 'text-zinc-400'
                      }`}
                    >
                      {refreshStale && <AlertTriangle className="h-3 w-3 shrink-0" />}
                      <span>
                        Refresh roster: {formatRelativeTimeVi(account.lastRefreshedAt, nowMs)}
                      </span>
                    </div>
                  </div>
                )}

                {accountExpanded && (
                  <div className={`space-y-2 ${multiRoster ? 'mt-2.5' : ''}`}>
                    {account.characters.map((character) => (
                      <div
                        key={character.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-900/75 px-3 py-2 lg:flex-row lg:items-center lg:justify-between"
                      >
                        {/* Character identity */}
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <ClassIcon classId={character.classId} size="md" />

                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-zinc-100">
                              {character.name}
                            </span>
                            {character.renamedFrom && (
                              <span className="text-[11px] text-zinc-500">
                                (↳ {character.renamedFrom})
                              </span>
                            )}
                          </div>

                          <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs tabular-nums text-zinc-200">
                            {character.itemLevel.toFixed(2)}
                          </code>

                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              character.role === 'support'
                                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                : 'border border-zinc-700 bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {character.role === 'support' ? 'SUP' : 'DPS'}
                          </span>

                          {character.publicLogDisabled && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                  <Lock className="h-2.5 w-2.5" />
                                  <span>Private Log</span>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                lostark.bible báo Logs not enabled cho nhân vật này
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>

                        {/* Raid chips */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {character.raids.map((raid) => {
                            const style =
                              RAID_STATUS_STYLES[raid.status] || RAID_STATUS_STYLES.pending;
                            return (
                              <div
                                key={raid.raidId}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${style.boxClass}`}
                              >
                                <span className={`font-bold ${style.symbolClass}`}>
                                  {style.symbol}
                                </span>
                                <span className="font-medium">
                                  {raid.label}
                                  {raid.retired ? ' (retired)' : ''}
                                </span>
                                <span className="flex items-center gap-1 pl-0.5 font-mono text-[10px]">
                                  {raid.gates.map((gate) => (
                                    <span
                                      key={gate.key}
                                      className={`rounded px-1 py-0.2 ${
                                        gate.done
                                          ? 'bg-emerald-500/25 text-emerald-200'
                                          : 'bg-zinc-950/70 text-zinc-400'
                                      }`}
                                      title={
                                        gate.done && gate.completedAt
                                          ? `${gate.key}: hoàn thành lúc ${new Date(
                                              gate.completedAt,
                                            ).toLocaleString('vi-VN')}`
                                          : `${gate.key}: chưa xong`
                                      }
                                    >
                                      {gate.key}
                                    </span>
                                  ))}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
