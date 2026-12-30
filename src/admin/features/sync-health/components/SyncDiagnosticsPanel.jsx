import {
  ChevronDown,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatRelativeTimeVi } from '../../raid-check/selectors';
import { formatVnDateTime } from '../selectors';

const JOB_STATUS_META = {
  pending: { label: 'Chờ áp dụng', className: 'border-amber-400/35 bg-amber-400/12 text-amber-200' },
  applying: { label: 'Đang áp dụng', className: 'border-sky-400/35 bg-sky-400/12 text-sky-200' },
  applied: { label: 'Đã áp dụng', className: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300' },
  failed: { label: 'Thất bại', className: 'border-red-500/35 bg-red-500/15 text-red-200' },
  cancelled: { label: 'Đã hủy', className: 'border-zinc-700 bg-zinc-800/70 text-zinc-400' },
  superseded: { label: 'Đã thay thế', className: 'border-zinc-700 bg-zinc-800/70 text-zinc-400' },
};

export default function SyncDiagnosticsPanel({ diagnostics, nowMs }) {
  const localSync = diagnostics?.localSync || {
    pendingCount: 0,
    failedCount: 0,
    applyingCount: 0,
    appliedRecentCount: 0,
    totalRecentCount: 0,
    jobs: [],
  };
  const bridge = diagnostics?.supportBridge || {
    dayKey: '',
    dailyProposed: 0,
    dailyCap: 24,
    monthKey: '',
    monthlyLookbackProposed: 0,
    monthlyLookbackCap: 2,
    currentWeekLookbackMembers: 0,
    totalLookbackCursors: 0,
    seenEncounterCount: 0,
  };

  const hasUrgentJobs = localSync.failedCount > 0 || localSync.pendingCount > 0;
  const [expanded, setExpanded] = useState(hasUrgentJobs);
  const userToggledRef = useRef(false);
  const prevHasUrgentRef = useRef(hasUrgentJobs);

  useEffect(() => {
    if (!prevHasUrgentRef.current && hasUrgentJobs && !userToggledRef.current) {
      setExpanded(true);
    }
    prevHasUrgentRef.current = hasUrgentJobs;
  }, [hasUrgentJobs]);

  const dailyPct =
    bridge.dailyCap > 0
      ? Math.min(100, Math.round((bridge.dailyProposed / bridge.dailyCap) * 100))
      : 0;
  const monthlyPct =
    bridge.monthlyLookbackCap > 0
      ? Math.min(100, Math.round((bridge.monthlyLookbackProposed / bridge.monthlyLookbackCap) * 100))
      : 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          userToggledRef.current = true;
          setExpanded((v) => !v);
        }}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-zinc-900/50"
      >
        <div className="flex flex-wrap items-center gap-2">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
              expanded ? 'rotate-180 text-violet-300' : ''
            }`}
          />
          <Database className="h-4 w-4 text-violet-400" />
          <span className="text-xs font-semibold text-white">
            Chẩn đoán Local Sync &amp; Support Bridge
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {localSync.failedCount > 0 && (
            <Badge className="border-red-500/35 bg-red-500/15 text-[10px] text-red-200">
              {localSync.failedCount} job lỗi
            </Badge>
          )}
          {localSync.pendingCount > 0 && (
            <Badge className="border-amber-400/35 bg-amber-400/12 text-[10px] text-amber-200">
              {localSync.pendingCount} chờ sync
            </Badge>
          )}
          {localSync.failedCount === 0 && localSync.pendingCount === 0 && (
            <Badge className="border-zinc-700 bg-zinc-800/70 text-[10px] text-zinc-300">
              Local: {localSync.totalRecentCount} job gần đây
            </Badge>
          )}
          <Badge className="border-violet-500/30 bg-violet-500/12 font-mono text-[10px] text-violet-200">
            Sup ngày {bridge.dailyProposed}/{bridge.dailyCap}
          </Badge>
          <Badge className="border-sky-400/30 bg-sky-400/12 font-mono text-[10px] text-sky-200">
            Lookback {bridge.monthlyLookbackProposed}/{bridge.monthlyLookbackCap}
          </Badge>
        </div>
      </button>

      {expanded && (
        <div className="grid gap-3 border-t border-zinc-800/80 bg-zinc-950/50 p-4 lg:grid-cols-2">
          {/* Card 1: Local Sync Preview Jobs */}
          <div className="space-y-2.5 rounded-xl border border-zinc-800/80 bg-[#111114] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-sky-400" />
                <h3 className="text-xs font-semibold text-white">Local Sync Preview Jobs</h3>
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
                <span className="rounded bg-amber-400/12 px-1.5 py-0.5 text-amber-200">
                  {localSync.pendingCount} pending
                </span>
                <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-red-200">
                  {localSync.failedCount} failed
                </span>
                <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-emerald-300">
                  {localSync.appliedRecentCount} applied
                </span>
              </div>
            </div>

            {localSync.jobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                Chưa có job Local Sync nào gần đây.
              </p>
            ) : (
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {localSync.jobs.map((job) => {
                  const statusMeta = JOB_STATUS_META[job.status] || {
                    label: job.status,
                    className: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
                  };
                  return (
                    <div
                      key={job.jobId || `${job.discordId}-${job.createdAt}`}
                      className="space-y-1 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2 text-[11px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate font-semibold text-zinc-100">
                            {job.displayName}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.2 text-[9px] font-semibold uppercase ${
                              job.scope === 'solo'
                                ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                                : 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                            }`}
                          >
                            {job.scope}
                          </span>
                          <span className="font-mono text-[10px] text-zinc-400">
                            {job.deltaCount} delta
                            {job.partyDeltaCount > 0 ? ` (+${job.partyDeltaCount} party)` : ''}
                          </span>
                        </div>
                        <Badge className={`text-[10px] ${statusMeta.className}`}>
                          {statusMeta.label}
                        </Badge>
                      </div>

                      {job.failureReason && (
                        <p className="rounded border border-red-500/25 bg-red-500/10 px-2 py-1 font-mono text-[10px] text-red-200">
                          {job.failureReason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-zinc-500">
                        <span title={job.createdAt ? formatVnDateTime(job.createdAt) : undefined}>
                          Tạo: {job.createdAt ? formatRelativeTimeVi(job.createdAt, nowMs) : '—'}
                        </span>
                        {job.appliedAt ? (
                          <span title={formatVnDateTime(job.appliedAt)}>
                            Áp dụng: {formatRelativeTimeVi(job.appliedAt, nowMs)}
                          </span>
                        ) : job.expiresAt ? (
                          <span>Hết hạn: {formatVnDateTime(job.expiresAt)}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 2: Support Auto-Whitelist / Blacklist Bridge */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#111114] p-3.5">
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
                <h3 className="text-xs font-semibold text-white">
                  Support Auto-Whitelist / Blacklist Bridge
                </h3>
              </div>

              {/* Daily pass budget */}
              <div className="space-y-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-200">
                    Quota đề xuất ngày ({bridge.dayKey || 'VN'})
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-violet-200">
                    {bridge.dailyProposed} / {bridge.dailyCap}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      dailyPct >= 100 ? 'bg-amber-400' : 'bg-violet-500'
                    }`}
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              </div>

              {/* Monthly lookback budget */}
              <div className="space-y-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-200">
                    Quota lookback tháng 30 ngày ({bridge.monthKey || 'VN'})
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-sky-200">
                    {bridge.monthlyLookbackProposed} / {bridge.monthlyLookbackCap}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      monthlyPct >= 100 ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${monthlyPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Member đã quét tuần này
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                  {bridge.currentWeekLookbackMembers}{' '}
                  <span className="text-[10px] font-normal text-zinc-500">
                    / {bridge.totalLookbackCursors} cursor
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Encounter đã cache (35d)
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                  {bridge.seenEncounterCount.toLocaleString('en-US')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
