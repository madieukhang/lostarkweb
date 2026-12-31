import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useLoaLogsHealth, useResetMonitorMutation } from './queries';

function formatDuration(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ${min % 60}m`;
  const days = Math.floor(hr / 24);
  return `${days}d ${hr % 24}h`;
}

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}

function serverStatusBadge(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'online') {
    return (
      <Badge className="border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-200">
        Online
      </Badge>
    );
  }
  if (s === 'maintenance') {
    return (
      <Badge className="border-amber-500/40 bg-amber-500/15 text-[10px] text-amber-200">
        Maintenance
      </Badge>
    );
  }
  if (s === 'offline') {
    return (
      <Badge className="border-red-500/40 bg-red-500/15 text-[10px] text-red-200">Offline</Badge>
    );
  }
  return <Badge className="border-zinc-700 bg-zinc-800 text-[10px] text-zinc-400">Unknown</Badge>;
}

function jobStatusBadge(status) {
  if (status === 'done') {
    return (
      <Badge className="border-emerald-500/35 bg-emerald-500/15 text-[10px] text-emerald-200">
        done
      </Badge>
    );
  }
  if (status === 'failed') {
    return (
      <Badge className="border-red-500/35 bg-red-500/15 text-[10px] text-red-200">failed</Badge>
    );
  }
  if (status === 'in_progress') {
    return (
      <Badge className="border-sky-500/35 bg-sky-500/15 text-[10px] text-sky-200">running</Badge>
    );
  }
  if (status === 'cancelled') {
    return (
      <Badge className="border-zinc-700 bg-zinc-800 text-[10px] text-zinc-400">cancelled</Badge>
    );
  }
  return (
    <Badge className="border-amber-500/35 bg-amber-500/15 text-[10px] text-amber-200">
      pending
    </Badge>
  );
}

const LIST_LABELS = {
  black: 'Blacklist',
  watch: 'Watchlist',
  white: 'Whitelist',
};

export default function LoaLogsHealthPage() {
  const { data: response, isLoading, isFetching, isError, error, refetch } = useLoaLogsHealth();
  const resetMutation = useResetMonitorMutation();
  const [jobFilter, setJobFilter] = useState('all');

  const payload = response?.data;
  const worker = payload?.worker;
  const scrapeQueue = payload?.scrapeQueue;
  const serverMonitors = payload?.serverMonitors || [];
  const evidence = payload?.evidence;
  const pendingApprovals = payload?.pendingApprovals;

  const filteredJobs = useMemo(() => {
    const jobs = scrapeQueue?.recentJobs || [];
    if (jobFilter === 'all') return jobs;
    if (jobFilter === 'cf') return jobs.filter((j) => j.cfBlocked);
    return jobs.filter((j) => j.status === jobFilter);
  }, [scrapeQueue, jobFilter]);

  const handleResetMonitor = async (serverName = '') => {
    if (resetMutation.isPending) return;
    const label = serverName ? `server "${serverName}"` : 'toàn bộ server monitor';
    if (
      !window.confirm(
        `Xác nhận xóa trạng thái ${label} (/la-reset)? Lần check kế tiếp sẽ tạo baseline mới và không bắn @here.`,
      )
    ) {
      return;
    }
    try {
      const res = await resetMutation.mutateAsync(serverName);
      const count = res?.data?.deletedCount ?? 0;
      toast.success(`Đã reset ${count} bản ghi monitor.`);
    } catch (err) {
      toast.error(err?.message || 'Không thể reset trạng thái monitor.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-48 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-64 rounded-2xl bg-zinc-900" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-100">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <div className="space-y-3">
            <div>
              <h2 className="font-semibold text-white">Không tải được LoaLogs System Health</h2>
              <p className="mt-1 text-xs text-red-200/90">
                {error?.message || 'Đã xảy ra lỗi khi đọc trạng thái hệ thống từ MongoDB.'}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="gap-1.5 border-red-400/40 bg-red-500/10 text-xs text-red-100 hover:bg-red-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử lại</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            LoaLogs System Health
          </h1>
          <p className="text-xs text-zinc-400">
            Theo dõi Residential Worker (<code className="font-mono text-[11px]">loa-worker.js</code>),
            hàng đợi Scrape Job, trạng thái Server Monitor và kho ảnh bằng chứng.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-300 hover:bg-zinc-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Residential Worker</p>
            <Cpu className={`h-4 w-4 ${worker?.online ? 'text-emerald-400' : 'text-red-400'}`} />
          </div>
          <p
            className={`mt-1 text-xl font-semibold ${
              worker?.online ? 'text-emerald-300' : 'text-red-300'
            }`}
          >
            {worker?.online ? 'Online' : worker?.status === 'stale' ? 'Stale / Offline' : 'Missing'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
            {worker?.primaryWorker
              ? `Last seen: ${formatDuration(worker.primaryWorker.ageMs)} ago`
              : 'Chưa có heartbeat'}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Server Monitor</p>
            <Server className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {serverMonitors.filter((s) => s.lastStatus === 'online').length} /{' '}
            {serverMonitors.length} online
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {serverMonitors.some((s) => s.recoveryPending)
              ? 'Đang chờ recovery alert'
              : 'Hoạt động bình thường'}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Scrape Queue (1h)</p>
            <Database className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {scrapeQueue?.successRatePct !== null ? `${scrapeQueue.successRatePct}%` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
            {scrapeQueue?.total ?? 0} jobs · {scrapeQueue?.cfBlockedCount ?? 0} CF block
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Evidence Archive</p>
            <ImageIcon className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {evidence?.permanentPct ?? 100}%
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
            {evidence?.legacyUrlOnlyCount ?? 0} legacy URL · {formatBytes(evidence?.storedImagesBytes)}
          </p>
        </div>
      </div>

      {/* Section 1: Server Monitor + Reset */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">
              Server Monitor States (<code className="font-mono text-xs text-zinc-400">server_monitor_states</code>)
            </h2>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={resetMutation.isPending || serverMonitors.length === 0}
            onClick={() => handleResetMonitor('')}
            className="h-8 gap-1.5 border-amber-500/40 bg-amber-500/10 text-xs text-amber-200 hover:bg-amber-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset tất cả (/la-reset)</span>
          </Button>
        </div>

        {serverMonitors.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
            Chưa có bản ghi server monitor nào trong DB.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {serverMonitors.map((srv) => (
              <div
                key={srv.serverName}
                className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{srv.serverName}</span>
                      {serverStatusBadge(srv.lastStatus)}
                      {srv.recoveryPending && (
                        <Badge className="border-sky-500/35 bg-sky-500/15 text-[10px] text-sky-200">
                          Recovery pending
                        </Badge>
                      )}
                      {srv.outageNotice && (
                        <Badge className="border-zinc-700 bg-zinc-800 text-[10px] text-zinc-300">
                          outage: {srv.outageNotice}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-zinc-400">
                      Check cuối: {formatTime(srv.lastCheckTime)}{' '}
                      {srv.lastCheckAgeMs !== null ? `(${formatDuration(srv.lastCheckAgeMs)} trước)` : ''}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-500">
                      Alert online cuối: {formatTime(srv.lastAlertTime)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={resetMutation.isPending}
                    onClick={() => handleResetMonitor(srv.serverName)}
                    className="h-7 gap-1 px-2 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-amber-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Worker Heartbeats + Scrape Queue */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Residential Worker &amp; Scrape Queue</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span>Avg: {formatDuration(scrapeQueue?.avgDurationMs)}</span>
            <span>·</span>
            <span className="text-emerald-300">done {scrapeQueue?.counts?.done ?? 0}</span>
            <span className="text-red-300">failed {scrapeQueue?.counts?.failed ?? 0}</span>
            <span className="text-amber-300">pending {scrapeQueue?.counts?.pending ?? 0}</span>
          </div>
        </div>

        {/* Workers strip */}
        {(worker?.workers || []).length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {worker.workers.map((w) => (
              <div
                key={w.workerId}
                className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-white">{w.workerId}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      w.online ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        w.online ? 'bg-emerald-400' : 'bg-red-400'
                      }`}
                    />
                    {w.online ? 'Online' : 'Offline'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-zinc-400">
                  Age: {formatDuration(w.ageMs)} · PID: {w.pid ?? '—'}
                </p>
                <p className="font-mono text-[11px] text-zinc-500">
                  {w.online ? `Uptime: ${formatDuration(w.uptimeMs)}` : `Last seen: ${formatTime(w.lastSeenAt)}`}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-zinc-800 px-4 py-3 text-xs text-zinc-500">
            Chưa phát hiện heartbeat từ <code className="font-mono">loa-worker.js</code>.
          </p>
        )}

        {/* Scrape Jobs Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Tất cả (${scrapeQueue?.total ?? 0})` },
            { id: 'done', label: `Done (${scrapeQueue?.counts?.done ?? 0})` },
            { id: 'failed', label: `Failed (${scrapeQueue?.counts?.failed ?? 0})` },
            { id: 'pending', label: `Pending (${scrapeQueue?.counts?.pending ?? 0})` },
            { id: 'cf', label: `CF 403/503 (${scrapeQueue?.cfBlockedCount ?? 0})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setJobFilter(opt.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                jobFilter === opt.id
                  ? 'border-violet-500/50 bg-violet-500/20 text-violet-100'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Scrape Jobs Table */}
        <div className="overflow-x-auto rounded-xl border border-zinc-800/80">
          {filteredJobs.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Không có scrape job nào trong 1 giờ qua khớp bộ lọc.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 bg-zinc-950/80 text-[11px] text-zinc-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Trạng thái</th>
                  <th className="px-3 py-2 font-medium">HTTP</th>
                  <th className="px-3 py-2 font-medium">Thời lượng</th>
                  <th className="px-3 py-2 font-medium">Endpoint / Lỗi</th>
                  <th className="px-3 py-2 font-medium">Thời điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 bg-[#111114]">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-zinc-900/40">
                    <td className="whitespace-nowrap px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        {jobStatusBadge(job.status)}
                        {job.cfBlocked && (
                          <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
                            CF
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-zinc-300">
                      {job.httpStatus ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-zinc-400">
                      {formatDuration(job.durationMs)}
                    </td>
                    <td className="max-w-md px-3 py-2">
                      <p className="truncate font-mono text-[11px] text-zinc-200" title={job.url}>
                        {job.targetPath || job.url || '—'}
                      </p>
                      {job.error && (
                        <p className="mt-0.5 truncate text-[11px] text-red-300" title={job.error}>
                          {job.error}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-zinc-500">
                      {formatTime(job.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Section 3: Evidence Archive + Pending Approvals */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-violet-400" />
              <h2 className="text-sm font-semibold text-white">Evidence Archive Audit</h2>
            </div>
            {(evidence?.legacyUrlOnlyCount ?? 0) > 0 && (
              <Link
                to="/admin/list-manager?evidence=legacy"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <span>Xem {evidence.legacyUrlOnlyCount} mục legacy</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {(evidence?.byList || []).map((row) => (
              <div
                key={row.listType}
                className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs"
              >
                <p className="font-semibold text-white">
                  {LIST_LABELS[row.listType] || row.listType}
                </p>
                <div className="mt-1.5 space-y-0.5 font-mono text-[11px]">
                  <p className="text-emerald-300">Lưu vĩnh viễn: {row.permanent}</p>
                  <p className="text-amber-300">Legacy URL (24h): {row.legacyOnly}</p>
                  <p className="text-zinc-500">Không ảnh: {row.none}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-400">
            <span>Kho DB: {evidence?.storedImagesCount ?? 0} ảnh</span>
            <span>·</span>
            <span>Dung lượng: {formatBytes(evidence?.storedImagesBytes)}</span>
            <span>·</span>
            <span>Ảnh pending sweep: {evidence?.pendingImagesCount ?? 0}</span>
          </div>

          {(evidence?.legacySamples || []).length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-zinc-800/70 pt-3">
              <p className="text-[11px] font-medium text-amber-200">
                Mẫu entry chỉ có Discord CDN URL cũ (dễ lỗi hết hạn):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {evidence.legacySamples.map((s) => (
                  <Link
                    key={`${s.listType}:${s.id}`}
                    to={`/admin/list-manager?type=${s.listType}&q=${encodeURIComponent(s.name)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2 py-1 text-[11px] text-zinc-300 hover:border-amber-500/40 hover:text-white"
                  >
                    <ShieldAlert className="h-3 w-3 text-amber-400" />
                    <span>{s.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Inbox className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Pending Approvals</h2>
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-white">
            {pendingApprovals?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Đơn đang chờ duyệt (TTL 24h)</p>
          <div className="mt-3 space-y-1.5">
            {Object.entries(pendingApprovals?.bySource || {}).length === 0 ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Hàng đợi trống</span>
              </div>
            ) : (
              Object.entries(pendingApprovals.bySource).map(([source, count]) => (
                <div
                  key={source}
                  className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-mono text-[11px] text-zinc-300">
                    {source || 'manual'}
                  </span>
                  <span className="font-mono font-semibold text-white">{count}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
