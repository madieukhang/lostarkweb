import { Activity, AlertTriangle, EyeOff, RefreshCw, ShieldAlert, UserPlus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export default function SyncHealthKpiBar({
  summary,
  meta,
  activeHealthFilter = 'all',
  activeSyncMode = 'all',
  onSelectHealthFilter,
  onSelectSyncMode,
}) {
  const total = summary.totalMembers || 0;
  const healthyPct = total > 0 ? Math.round((summary.healthyMembers / total) * 100) : 0;
  const warningPct = total > 0 ? Math.round((summary.warningMembers / total) * 100) : 0;
  const criticalPct = total > 0 ? Math.max(0, 100 - healthyPct - warningPct) : 0;

  const generatedLabel = meta?.generatedAt
    ? new Date(meta.generatedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  const toggleHealth = (filterId) => {
    onSelectHealthFilter?.(activeHealthFilter === filterId ? 'all' : filterId);
  };

  const toggleMode = (modeId) => {
    onSelectSyncMode?.(activeSyncMode === modeId ? 'all' : modeId);
  };

  return (
    <section aria-label="Tổng quan sức khỏe đồng bộ" className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
      {/* Health distribution tile */}
      <Card className="border-zinc-800/90 bg-[#111114] lg:col-span-4">
        <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-zinc-400">Sức khỏe Roster</p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
                {healthyPct}%
                <span className="ml-1.5 text-xs font-normal text-zinc-400">
                  ổn định ({summary.healthyMembers}/{total})
                </span>
              </p>
            </div>
            <Activity className="h-4 w-4 shrink-0 text-violet-400" />
          </div>

          <div className="space-y-2">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="bg-emerald-500 transition-all duration-300"
                style={{ width: `${healthyPct}%` }}
              />
              <div
                className="bg-amber-400 transition-all duration-300"
                style={{ width: `${warningPct}%` }}
              />
              <div
                className="bg-red-500 transition-all duration-300"
                style={{ width: `${criticalPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => toggleHealth('critical')}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono tabular-nums transition ${
                  activeHealthFilter === 'critical'
                    ? 'border-red-400/60 bg-red-500/20 text-red-100'
                    : 'border-red-500/25 bg-red-500/10 text-red-300 hover:border-red-400/50'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                <span>Lỗi {summary.criticalMembers}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleHealth('attention')}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono tabular-nums transition ${
                  activeHealthFilter === 'attention'
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                    : 'border-amber-400/25 bg-amber-400/10 text-amber-200 hover:border-amber-400/50'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Cần xử lý {summary.criticalMembers + summary.warningMembers}</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sync Mode breakdown tile */}
      <Card className="border-zinc-800/90 bg-[#111114] lg:col-span-3">
        <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-400">Chế độ đồng bộ</p>
            {generatedLabel && (
              <span className="font-mono text-[10px] text-zinc-500">{generatedLabel}</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => toggleMode('auto')}
              className={`rounded-lg border px-2 py-2 text-left transition ${
                activeSyncMode === 'auto'
                  ? 'border-violet-400/60 bg-violet-500/20 text-white'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <span className="block font-mono text-base font-semibold tabular-nums text-violet-300">
                {summary.autoSyncMembers}
              </span>
              <span className="block text-[10px] text-zinc-400">Auto</span>
            </button>

            <button
              type="button"
              onClick={() => toggleMode('local')}
              className={`rounded-lg border px-2 py-2 text-left transition ${
                activeSyncMode === 'local'
                  ? 'border-sky-400/60 bg-sky-500/20 text-white'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <span className="block font-mono text-base font-semibold tabular-nums text-sky-300">
                {summary.localSyncMembers}
              </span>
              <span className="block text-[10px] text-zinc-400">Local</span>
            </button>

            <button
              type="button"
              onClick={() => toggleMode('off')}
              className={`rounded-lg border px-2 py-2 text-left transition ${
                activeSyncMode === 'off'
                  ? 'border-zinc-500 bg-zinc-700/40 text-white'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <span className="block font-mono text-base font-semibold tabular-nums text-zinc-200">
                {summary.offSyncMembers}
              </span>
              <span className="block text-[10px] text-zinc-400">Off</span>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Private Logs tile */}
      <button
        type="button"
        onClick={() => toggleHealth('private_log')}
        className="text-left lg:col-span-2"
      >
        <Card
          className={`h-full transition ${
            activeHealthFilter === 'private_log'
              ? 'border-red-400/60 bg-red-500/10'
              : 'border-zinc-800/90 bg-[#111114] hover:border-red-500/40'
          }`}
        >
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Public Log tắt</span>
              <EyeOff className="h-4 w-4 text-red-400" />
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-white">
                {summary.privateLogChars}
              </p>
              <p className="text-[11px] text-zinc-500">
                char · {summary.privateLogMembers} member
              </p>
            </div>
          </CardContent>
        </Card>
      </button>

      {/* Sync / Refresh issues tile */}
      <button
        type="button"
        onClick={() => toggleHealth('sync_issue')}
        className="text-left lg:col-span-3"
      >
        <Card
          className={`h-full transition ${
            activeHealthFilter === 'sync_issue'
              ? 'border-amber-400/60 bg-amber-500/10'
              : 'border-zinc-800/90 bg-[#111114] hover:border-amber-400/40'
          }`}
        >
          <CardContent className="flex h-full items-start justify-between gap-3 p-4">
            <div className="flex h-full flex-col justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">Sync lỗi / Cũ</span>
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-white">
                  {summary.syncIssueMembers}
                </p>
                <p className="text-[11px] text-zinc-500">
                  member · {summary.staleRosters} roster cũ
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <div className="mt-auto text-right">
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  <RefreshCw className="h-2.5 w-2.5 text-zinc-400" />
                  {summary.totalAccounts} rosters
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </button>

      {/* Roster Changes (7d) compact bar on mobile/tablet or second row trigger */}
      {(summary.renamedChars > 0 || summary.newRosterChars > 0 || activeHealthFilter === 'roster_changes') && (
        <div className="md:col-span-2 lg:col-span-12">
          <button
            type="button"
            onClick={() => toggleHealth('roster_changes')}
            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left text-xs transition ${
              activeHealthFilter === 'roster_changes'
                ? 'border-violet-400/60 bg-violet-500/15 text-violet-100'
                : 'border-zinc-800/90 bg-[#111114] text-zinc-300 hover:border-violet-500/40'
            }`}
          >
            <span className="flex items-center gap-2">
              <UserPlus className="h-3.5 w-3.5 text-violet-400" />
              <span>
                Biến động roster trong 7 ngày qua:{' '}
                <strong className="font-mono text-white">{summary.renamedChars}</strong> char đổi tên ·{' '}
                <strong className="font-mono text-white">{summary.newRosterChars}</strong> char mới trên Bible
              </span>
            </span>
            <span className="shrink-0 font-mono text-[11px] text-violet-300">
              {summary.rosterChangeMembers} member
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
