import { Activity, AlertCircle, RefreshCw, Sliders } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import AutoStatesPanel from './components/AutoStatesPanel';
import ConfigEditorPanel from './components/ConfigEditorPanel';
import { useAutoListOverview } from './queries';

export default function AutoListPage() {
  const [tab, setTab] = useState('config');
  const { data: response, isLoading, isFetching, isError, error, refetch } = useAutoListOverview();
  const payload = response?.data;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-64 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-40 rounded-2xl bg-zinc-900" />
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
              <h2 className="font-semibold text-white">Không tải được cấu hình Auto-List</h2>
              <p className="mt-1 text-xs text-red-200/90">
                {error?.message || 'Đã xảy ra lỗi khi đọc dữ liệu LoaLogs từ MongoDB.'}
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            Support Auto-List (<code className="font-mono text-sm text-violet-300">/la-autolist</code>)
          </h1>
          <p className="text-xs text-zinc-400">
            Cấu hình ngưỡng tự động đề xuất Whitelist / Blacklist cho Support và giám sát cooldown, budget ngày.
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

      {/* Main Tabs */}
      <div
        role="tablist"
        aria-label="Phân khu Support Auto-List"
        className="flex items-center gap-1 border-b border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'config'}
          onClick={() => setTab('config')}
          className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2 text-xs font-medium transition ${
            tab === 'config'
              ? 'border-violet-500 text-white'
              : 'border-transparent text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-violet-400" />
          <span>Cấu hình ngưỡng</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'states'}
          onClick={() => setTab('states')}
          className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2 text-xs font-medium transition ${
            tab === 'states'
              ? 'border-violet-500 text-white'
              : 'border-transparent text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <Activity className="h-3.5 w-3.5 text-violet-400" />
          <span>Trạng thái &amp; Cooldown</span>
          {payload?.summary?.activeCooldowns > 0 && (
            <span className="rounded-full bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-violet-200">
              {payload.summary.activeCooldowns}
            </span>
          )}
        </button>
      </div>

      {tab === 'config' ? (
        <ConfigEditorPanel
          whitelistConfig={payload?.whitelistConfig}
          blacklistConfig={payload?.blacklistConfig}
        />
      ) : (
        <AutoStatesPanel
          states={payload?.states}
          budgets={payload?.budgets}
          todayKey={payload?.todayKey}
          summary={payload?.summary}
          whitelistConfig={payload?.whitelistConfig}
          blacklistConfig={payload?.blacklistConfig}
        />
      )}
    </div>
  );
}
