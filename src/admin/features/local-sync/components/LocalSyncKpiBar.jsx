import { AlertTriangle, CheckCircle2, Sparkles, Swords } from 'lucide-react';

export default function LocalSyncKpiBar({
  summary,
  activeTab = 'member',
  statusFilter = 'actionable',
  onSelectKpi,
}) {
  const safe = summary || {
    newCount: 0,
    coRaidNewCount: 0,
    conflictCount: 0,
    syncedCount: 0,
    matchedMemberCount: 0,
    encounterCount: 0,
    coRaidEncounterCount: 0,
  };

  const totalTracked = safe.syncedCount + safe.newCount + safe.conflictCount;
  const syncPct = totalTracked > 0 ? Math.round((safe.syncedCount / totalTracked) * 100) : 0;

  const cards = [
    {
      id: 'new',
      label: 'Clear mới chưa ghi',
      value: safe.newCount,
      sub: `${safe.coRaidNewCount} lượt đi cùng member`,
      Icon: Sparkles,
      active: activeTab === 'member' && statusFilter === 'new',
      activeRing: 'border-emerald-500/55 bg-emerald-500/10 ring-1 ring-emerald-500/35',
      hoverBorder: 'hover:border-emerald-500/40',
      tone:
        safe.newCount > 0
          ? 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10'
          : 'text-zinc-400 border-zinc-800 bg-zinc-900/60',
      onClick: () => onSelectKpi?.({ tab: 'member', status: 'new' }),
    },
    {
      id: 'conflict',
      label: 'Lệch độ khó',
      value: safe.conflictCount,
      sub: safe.conflictCount > 0 ? 'Mặc định bỏ tick an toàn' : 'Không có xung đột',
      Icon: AlertTriangle,
      active: activeTab === 'member' && statusFilter === 'conflict',
      activeRing: 'border-amber-500/55 bg-amber-500/10 ring-1 ring-amber-500/35',
      hoverBorder: 'hover:border-amber-500/40',
      tone:
        safe.conflictCount > 0
          ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
          : 'text-zinc-400 border-zinc-800 bg-zinc-900/60',
      onClick: () => onSelectKpi?.({ tab: 'member', status: 'conflict' }),
    },
    {
      id: 'synced',
      label: 'Đã đồng bộ tuần này',
      value: safe.syncedCount,
      sub: `${safe.matchedMemberCount} member xuất hiện`,
      Icon: CheckCircle2,
      active: activeTab === 'member' && statusFilter === 'all',
      activeRing: 'border-violet-500/55 bg-violet-500/10 ring-1 ring-violet-500/35',
      hoverBorder: 'hover:border-violet-500/40',
      tone: 'text-violet-300 border-violet-500/25 bg-violet-500/10',
      progress: totalTracked > 0 ? syncPct : null,
      onClick: () => onSelectKpi?.({ tab: 'member', status: 'all' }),
    },
    {
      id: 'encounter',
      label: 'Trận clear tuần này',
      value: safe.encounterCount,
      sub: `${safe.coRaidEncounterCount} trận có member đi cùng`,
      Icon: Swords,
      active: activeTab === 'encounter',
      activeRing: 'border-sky-500/55 bg-sky-500/10 ring-1 ring-sky-500/35',
      hoverBorder: 'hover:border-sky-500/40',
      tone: 'text-sky-300 border-sky-500/25 bg-sky-500/10',
      onClick: () => onSelectKpi?.({ tab: 'encounter', status: 'all' }),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ id, label, value, sub, Icon, tone, active, activeRing, hoverBorder, progress, onClick }) => (
        <button
          key={id}
          type="button"
          onClick={onClick}
          aria-pressed={active}
          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
            active
              ? activeRing
              : `border-zinc-800/90 bg-[#111114] ${hoverBorder} hover:bg-zinc-900/60`
          }`}
        >
          <div className="flex w-full items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-zinc-400">{label}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums tracking-tight text-white">
                {value}
              </p>
            </div>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${tone}`}>
              <Icon className="h-4 w-4" />
            </span>
          </div>

          {progress !== undefined && progress !== null ? (
            <div className="mt-2.5 w-full space-y-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800/90">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>{sub}</span>
                <span className="font-mono tabular-nums text-emerald-400">{progress}%</span>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-zinc-500">{sub}</p>
          )}
        </button>
      ))}
    </div>
  );
}
