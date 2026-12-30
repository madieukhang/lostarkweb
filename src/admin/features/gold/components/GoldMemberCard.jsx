import {
  ChevronDown,
  Coins,
  Crown,
  Eye,
  EyeOff,
  Folder,
  Lock,
  Pin,
  Settings2,
} from 'lucide-react';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCombatPower } from '../../raid-check/selectors';
import { formatGold, formatGoldCompact } from '../selectors';

const RAID_STATUS_CLASS = {
  done: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  partial: 'border-amber-400/35 bg-amber-400/12 text-amber-200',
  pending: 'border-zinc-700/90 bg-zinc-900 text-zinc-300',
};

export default function GoldMemberCard({
  member,
  expanded,
  isHidden = false,
  onToggleExpand,
  onToggleHidden,
  onManageRoster,
}) {
  const g = member.gold || {};
  const potential = Number(g.potentialTotal) || 0;
  const earned = Number(g.earnedTotal) || 0;
  const remaining = Number(g.remainingTotal) || 0;
  const pct = potential > 0 ? Math.min(100, Math.round((earned / potential) * 100)) : 0;

  return (
    <article className="overflow-hidden rounded-xl border border-zinc-800/90 bg-[#111114] transition">
      {/* Header row */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-zinc-900/60"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
              expanded ? 'rotate-180 text-violet-300' : ''
            }`}
          />

          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.displayName}
              className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-500/20 text-xs font-semibold text-violet-200">
              {String(member.displayName || '?').slice(0, 1).toUpperCase()}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {member.isManagerRoster && (
                <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                  <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                </span>
              )}
              <span className="truncate text-sm font-semibold text-white">
                {member.displayName}
              </span>
              {member.username && (
                <span className="truncate font-mono text-[11px] text-zinc-500">
                  @{member.username}
                </span>
              )}
              <span className="font-mono text-[10px] text-zinc-500">
                · {member.accounts.length} roster · {member.goldEarnerCount} earner
              </span>
            </div>

            {member.anomalies?.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {member.anomalies.map((anomaly) => (
                  <span
                    key={anomaly.code}
                    title={anomaly.detail}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                      anomaly.severity === 'warning'
                        ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                        : 'border-violet-500/30 bg-violet-500/10 text-violet-200'
                    }`}
                  >
                    {anomaly.label}
                    {anomaly.count > 1 ? ` (${anomaly.count})` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right gold summary & actions */}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1.5 text-[10px] md:flex">
            <span
              className="rounded-md border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono tabular-nums text-amber-200"
              title={`Unbound: ${formatGold(g.earnedUnbound)} / ${formatGold(g.potentialUnbound)}g`}
            >
              U: {formatGoldCompact(g.earnedUnbound)}/{formatGoldCompact(g.potentialUnbound)}
            </span>
            {g.potentialBound > 0 && (
              <span
                className="inline-flex items-center gap-0.5 rounded-md border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 font-mono tabular-nums text-sky-200"
                title={`Bound: ${formatGold(g.earnedBound)} / ${formatGold(g.potentialBound)}g`}
              >
                <Lock className="h-2.5 w-2.5" />
                {formatGoldCompact(g.earnedBound)}/{formatGoldCompact(g.potentialBound)}
              </span>
            )}
          </div>

          <div
            className="flex min-w-[116px] flex-col items-end gap-0.5"
            title={`${formatGold(earned)} / ${formatGold(potential)}g (còn ${formatGold(remaining)}g)`}
          >
            <span className="font-mono text-xs font-semibold tabular-nums text-white">
              {formatGoldCompact(earned)}{' '}
              <span className="font-normal text-zinc-500">/ {formatGoldCompact(potential)}g</span>
            </span>
            <div className="flex w-full items-center gap-1.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    pct >= 100 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono text-[10px] tabular-nums text-zinc-400">{pct}%</span>
            </div>
          </div>

          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onManageRoster?.(member)}
              title="Quản lý Roster & cấu hình Gold"
              aria-label={`Quản lý Gold của ${member.displayName}`}
              className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-violet-300"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </Button>

            {typeof onToggleHidden === 'function' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onToggleHidden(member)}
                title={isHidden ? 'Hiện lại member' : 'Ẩn member khỏi danh sách'}
                aria-label={isHidden ? `Hiện lại ${member.displayName}` : `Ẩn ${member.displayName}`}
                className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded accounts & characters */}
      {expanded && (
        <div className="space-y-2.5 border-t border-zinc-800/80 bg-zinc-950/50 px-4 py-3">
          {member.accounts.map((acc) => {
            const ag = acc.gold || {};
            return (
              <div
                key={acc.accountKey}
                className="overflow-hidden rounded-lg border border-zinc-800/80 bg-[#111114]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 bg-zinc-900/40 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Folder className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                    <span className="truncate text-xs font-semibold text-white">
                      {acc.accountName}
                    </span>
                    <Badge
                      className={`font-mono text-[10px] ${
                        acc.flaggedGoldEarnerCount > 6 ||
                        (acc.flaggedGoldEarnerCount < 6 && acc.eligibleNonEarnerCount > 0)
                          ? 'border-amber-400/35 bg-amber-400/12 text-amber-200'
                          : 'border-zinc-700 bg-zinc-800/70 text-zinc-300'
                      }`}
                    >
                      {acc.flaggedGoldEarnerCount > 6
                        ? `${acc.flaggedGoldEarnerCount}/6 · Vượt cap`
                        : `${acc.goldEarnerCount}/6 Earner`}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-amber-200">
                      U: {formatGoldCompact(ag.earnedUnbound)}/{formatGoldCompact(ag.potentialUnbound)}
                    </span>
                    {ag.potentialBound > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-sky-300">
                        <Lock className="h-2.5 w-2.5" />
                        {formatGoldCompact(ag.earnedBound)}/{formatGoldCompact(ag.potentialBound)}
                      </span>
                    )}
                    <span className="font-semibold text-white">
                      {formatGold(ag.earnedTotal)} / {formatGold(ag.potentialTotal)}g
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-zinc-800/60">
                  {acc.characters.map((char) => {
                    const cg = char.gold || {};
                    const cpText = formatCombatPower(char);
                    return (
                      <div
                        key={char.id}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs ${
                          char.earnsGold ? '' : 'opacity-60'
                        }`}
                      >
                        <div className="flex min-w-[200px] items-center gap-2">
                          <ClassIcon classId={char.classId} size="sm" />
                          <span className="font-medium text-zinc-100">{char.name}</span>
                          {cpText && (
                            <span className="font-mono text-[10px] tabular-nums text-zinc-300">
                              CP {cpText}
                            </span>
                          )}
                          <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                            {Math.floor(char.itemLevel)}
                          </span>
                          {!char.isGoldEarner && (
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-medium text-zinc-400">
                              No Gold
                            </span>
                          )}
                          {char.isGoldEarner && !char.earnsGold && (
                            <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                              Ngoài top 6
                            </span>
                          )}
                          {char.anomalies?.includes('under_three_gold_raids') && (
                            <span className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[9px] text-amber-200">
                              {char.goldReceivingCount}/3 raid
                            </span>
                          )}
                        </div>

                        {/* 3 gold raid pills */}
                        <div className="flex flex-1 flex-wrap items-center gap-1.5 lg:justify-center">
                          {char.goldRaids.length === 0 ? (
                            <span className="text-[10px] text-zinc-600">Không có slot gold</span>
                          ) : (
                            char.goldRaids.map((raid) => (
                              <span
                                key={raid.raidId}
                                title={`${raid.label}: ${formatGold(raid.earnedTotal)} / ${formatGold(raid.potentialTotal)}g${raid.goldBound ? ' (Bound)' : ''}`}
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                                  RAID_STATUS_CLASS[raid.status] || RAID_STATUS_CLASS.pending
                                }`}
                              >
                                {raid.goldOverride === 'include' && (
                                  <Pin className="h-2.5 w-2.5 text-violet-300" />
                                )}
                                {raid.goldBound && <Lock className="h-2.5 w-2.5 text-sky-300" />}
                                <span>{raid.label}</span>
                              </span>
                            ))
                          )}
                        </div>

                        <div className="flex min-w-[130px] items-center justify-end gap-1.5 font-mono text-[11px] tabular-nums">
                          {char.earnsGold ? (
                            <>
                              <Coins className="h-3 w-3 text-amber-400/80" />
                              <span className="text-zinc-200">{formatGold(cg.earnedTotal)}</span>
                              <span className="text-zinc-600">/</span>
                              <span className="text-zinc-400">{formatGold(cg.potentialTotal)}</span>
                            </>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
