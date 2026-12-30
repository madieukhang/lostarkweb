import { AlertTriangle, Coins, Lock, TrendingUp } from 'lucide-react';
import { formatGold, formatGoldCompact } from '../selectors';

export default function GoldKpiBar({ summary, activeFilter, onFilterAnomalies }) {
  const potential = Number(summary?.potentialTotal) || 0;
  const earned = Number(summary?.earnedTotal) || 0;
  const remaining = Number(summary?.remainingTotal) || 0;
  const pct = potential > 0 ? Math.min(100, Math.round((earned / potential) * 100)) : 0;

  const unboundPot = Number(summary?.potentialUnbound) || 0;
  const unboundEarned = Number(summary?.earnedUnbound) || 0;
  const unboundPct = unboundPot > 0 ? Math.min(100, Math.round((unboundEarned / unboundPot) * 100)) : 0;

  const boundPot = Number(summary?.potentialBound) || 0;
  const boundEarned = Number(summary?.earnedBound) || 0;
  const boundPct = boundPot > 0 ? Math.min(100, Math.round((boundEarned / boundPot) * 100)) : 0;

  const anomalyMembers = Number(summary?.anomalyMemberCount) || 0;
  const underCap = Number(summary?.underEarnerCapAccounts) || 0;
  const overCap = Number(summary?.overEarnerCapAccounts) || 0;
  const manualOverrides = Number(summary?.manualOverrideChars) || 0;
  const underThreeRaids = Number(summary?.underThreeGoldRaidChars) || 0;
  const anomalyActive = activeFilter === 'anomalies';

  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
      {/* Card 1: Total Weekly Gold Progress */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 lg:col-span-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-zinc-400">Tiến độ Gold tuần</p>
            <p
              className="mt-1 font-mono text-2xl font-bold tabular-nums text-white"
              title={`${formatGold(earned)} / ${formatGold(potential)} g`}
            >
              {formatGoldCompact(earned)}{' '}
              <span className="text-base font-medium text-zinc-500">
                / {formatGoldCompact(potential)}g
              </span>
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/12 text-amber-300">
            <Coins className="h-4.5 w-4.5" />
          </span>
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="font-mono tabular-nums text-emerald-300">{pct}% hoàn thành</span>
            <span className="font-mono tabular-nums">
              {summary?.memberCount || 0} member · {summary?.accountCount || 0} roster
            </span>
          </div>
        </div>
      </div>

      {/* Card 2: Unbound vs Bound Split */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 lg:col-span-3">
        <p className="text-xs font-medium text-zinc-400">Tách Unbound / Bound</p>
        <div className="mt-2.5 space-y-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-amber-200">Unbound</span>
              <span
                className="font-mono tabular-nums text-zinc-200"
                title={`${formatGold(unboundEarned)} / ${formatGold(unboundPot)} g`}
              >
                {formatGoldCompact(unboundEarned)} / {formatGoldCompact(unboundPot)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800/90">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-300"
                style={{ width: `${unboundPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-sky-300">
                <Lock className="h-3 w-3" />
                <span>Bound</span>
              </span>
              <span
                className="font-mono tabular-nums text-zinc-200"
                title={`${formatGold(boundEarned)} / ${formatGold(boundPot)} g`}
              >
                {formatGoldCompact(boundEarned)} / {formatGoldCompact(boundPot)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800/90">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-300"
                style={{ width: `${boundPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Remaining Gold */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 lg:col-span-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-zinc-400">Gold chưa farm</p>
          <TrendingUp className="h-4 w-4 shrink-0 text-violet-400" />
        </div>
        <div className="mt-2">
          <p
            className="font-mono text-2xl font-bold tabular-nums text-white"
            title={`${formatGold(remaining)} g`}
          >
            {formatGoldCompact(remaining)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            <span className="font-mono tabular-nums text-zinc-300">
              {summary?.goldEarnerCount || 0}
            </span>{' '}
            Gold Earner
          </p>
        </div>
      </div>

      {/* Card 4: Configuration Anomalies (clickable filter) */}
      <button
        type="button"
        onClick={onFilterAnomalies}
        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition lg:col-span-3 ${
          anomalyActive
            ? 'border-amber-400/60 bg-amber-400/12 ring-1 ring-amber-400/40'
            : anomalyMembers > 0
              ? 'border-zinc-800/90 bg-[#111114] hover:border-amber-400/40 hover:bg-amber-400/5'
              : 'border-zinc-800/90 bg-[#111114] hover:border-zinc-700'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-zinc-400">Cảnh báo cấu hình</p>
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
              anomalyMembers > 0
                ? 'border-amber-400/35 bg-amber-400/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-800/80 text-zinc-500'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-2">
          <p className="font-mono text-2xl font-bold tabular-nums text-white">
            {anomalyMembers}{' '}
            <span className="text-xs font-normal text-zinc-500">member</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
            {overCap > 0 && (
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-medium text-amber-200">
                {overCap} roster &gt;6
              </span>
            )}
            {underCap > 0 && (
              <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-amber-200">
                {underCap} roster &lt;6
              </span>
            )}
            {underThreeRaids > 0 && (
              <span className="rounded bg-amber-400/12 px-1.5 py-0.5 text-amber-200">
                {underThreeRaids} char &lt;3 raid
              </span>
            )}
            {manualOverrides > 0 && (
              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200">
                {manualOverrides} pin thủ công
              </span>
            )}
            {anomalyMembers === 0 && (
              <span className="text-emerald-300">Không có bất thường</span>
            )}
          </div>
        </div>
      </button>
    </div>
  );
}
