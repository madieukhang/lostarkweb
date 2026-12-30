import { AlertTriangle, CheckCircle2, Sparkles, Swords } from 'lucide-react';

export default function LocalSyncKpiBar({ summary }) {
  const safe = summary || {
    newCount: 0,
    coRaidNewCount: 0,
    conflictCount: 0,
    syncedCount: 0,
    matchedMemberCount: 0,
    encounterCount: 0,
    coRaidEncounterCount: 0,
  };

  const cards = [
    {
      label: 'Clear mới chưa ghi',
      value: safe.newCount,
      sub: `${safe.coRaidNewCount} lượt đi cùng member`,
      Icon: Sparkles,
      tone: safe.newCount > 0 ? 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10' : 'text-zinc-400 border-zinc-800 bg-zinc-900/60',
    },
    {
      label: 'Lệch độ khó',
      value: safe.conflictCount,
      sub: safe.conflictCount > 0 ? 'Mặc định bỏ tick an toàn' : 'Không có xung đột',
      Icon: AlertTriangle,
      tone: safe.conflictCount > 0 ? 'text-amber-400 border-amber-500/30 bg-amber-500/10' : 'text-zinc-400 border-zinc-800 bg-zinc-900/60',
    },
    {
      label: 'Đã đồng bộ tuần này',
      value: safe.syncedCount,
      sub: `${safe.matchedMemberCount} member xuất hiện`,
      Icon: CheckCircle2,
      tone: 'text-violet-300 border-violet-500/25 bg-violet-500/10',
    },
    {
      label: 'Trận clear tuần này',
      value: safe.encounterCount,
      sub: `${safe.coRaidEncounterCount} trận có member đi cùng`,
      Icon: Swords,
      tone: 'text-sky-300 border-sky-500/25 bg-sky-500/10',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, value, sub, Icon, tone }) => (
        <div
          key={label}
          className="rounded-xl border border-zinc-800 bg-[#111114] p-3.5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-zinc-400">{label}</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
                {value}
              </p>
            </div>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${tone}`}>
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">{sub}</p>
        </div>
      ))}
    </div>
  );
}
