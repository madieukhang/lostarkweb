import { AlertTriangle, Check, Crown, Swords, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

function formatEncounterTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function participantStatusChip(p) {
  if (p.status === 'new') {
    return (
      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
        {p.isPartialUpgrade ? 'Nâng gate' : 'Mới'}
      </span>
    );
  }
  if (p.status === 'conflict') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
        <AlertTriangle className="h-2.5 w-2.5" />
        Lệch ({p.existingModeLabel})
      </span>
    );
  }
  if (p.status === 'synced') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
        <Check className="h-2.5 w-2.5 text-emerald-400" />
        Đã ghi
      </span>
    );
  }
  if (p.status === 'ineligible') {
    return (
      <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-300">
        Thiếu iLvl
      </span>
    );
  }
  return (
    <span className="rounded bg-zinc-900/80 px-1.5 py-0.5 text-[10px] text-zinc-500">
      PUG
    </span>
  );
}

export default function EncounterTimelineList({
  encounters,
  itemsByKey,
  selectedKeys,
  onToggleKey,
}) {
  if (encounters.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-300">
          Không có trận clear nào khớp bộ lọc hiện tại.
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Thử tắt &ldquo;Chỉ đi cùng member khác&rdquo; hoặc chuyển bộ lọc sang &ldquo;Tất cả&rdquo;.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {encounters.map((enc) => (
        <div
          key={enc.id}
          className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
                <Swords className="h-3.5 w-3.5" />
              </span>
              <span className="text-sm font-semibold text-white">
                {enc.raidLabel} {enc.modeLabel}
              </span>
              <Badge className="border-zinc-700 bg-zinc-900/80 font-mono text-[10px] text-zinc-200 hover:bg-zinc-900/80">
                {enc.gate}
              </Badge>
              <span className="font-mono text-[11px] text-zinc-400">
                {formatEncounterTime(enc.clearedAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {enc.localCharName && (
                <span className="rounded bg-zinc-900/80 px-2 py-0.5 text-zinc-400">
                  Log từ: <strong className="text-zinc-200">{enc.localCharName}</strong>
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-medium text-sky-300">
                <Users className="h-3 w-3" />
                {enc.managedCount}/{enc.totalParticipants} member
              </span>
              {enc.newCount > 0 && (
                <span className="font-semibold text-emerald-400">+{enc.newCount} mới</span>
              )}
              {enc.conflictCount > 0 && (
                <span className="font-semibold text-amber-400">{enc.conflictCount} lệch</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 bg-zinc-950/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
            {enc.participants.map((p) => {
              const aggItem = p.clientKey ? itemsByKey.get(p.clientKey) : null;
              const selectable =
                p.managed && (p.status === 'new' || p.status === 'conflict') && Boolean(aggItem);
              const checked = p.clientKey ? selectedKeys.has(p.clientKey) : false;

              if (!p.managed) {
                return (
                  <div
                    key={`${enc.id}:${p.charName}`}
                    className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 px-2.5 py-2 opacity-55"
                  >
                    {p.iconUrl ? (
                      <img
                        src={p.iconUrl}
                        alt={p.className}
                        title={p.className}
                        className="h-6 w-6 shrink-0 rounded object-contain"
                      />
                    ) : (
                      <span className="h-6 w-6 shrink-0 rounded bg-zinc-800" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-zinc-300">{p.charName}</p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {p.isLocalPlayer && (
                          <span className="text-[10px] text-zinc-400">Chủ log</span>
                        )}
                        {participantStatusChip(p)}
                      </div>
                    </div>
                  </div>
                );
              }

              const cardTone =
                p.status === 'conflict'
                  ? checked
                    ? 'border-amber-500/60 bg-amber-500/10'
                    : 'border-amber-500/35 bg-zinc-900/80'
                  : p.status === 'new'
                    ? checked
                      ? 'border-emerald-500/55 bg-emerald-500/10'
                      : 'border-zinc-700/90 bg-zinc-900/80'
                    : 'border-zinc-800 bg-zinc-900/80';

              return (
                <label
                  key={`${enc.id}:${p.charName}`}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition ${cardTone} ${
                    selectable ? 'cursor-pointer hover:border-violet-400/50' : ''
                  }`}
                >
                  {selectable && (
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleKey(aggItem)}
                      className={`h-3.5 w-3.5 shrink-0 rounded border-zinc-700 bg-zinc-900 ${
                        p.status === 'conflict' ? 'accent-amber-500' : 'accent-violet-500'
                      }`}
                    />
                  )}
                  {p.iconUrl ? (
                    <img
                      src={p.iconUrl}
                      alt={p.className}
                      title={p.className}
                      className="h-6 w-6 shrink-0 rounded object-contain"
                    />
                  ) : (
                    <span className="h-6 w-6 shrink-0 rounded bg-zinc-800" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      {p.memberIsManager && (
                        <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate text-xs font-semibold text-white">
                        {p.charName}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-zinc-400">
                      {p.memberDisplayName}
                      {p.itemLevel > 0 ? ` · ${p.itemLevel.toFixed(0)}` : ''}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {participantStatusChip(p)}
                      {p.isLocalPlayer && (
                        <span className="rounded bg-violet-500/15 px-1 py-0.5 text-[10px] text-violet-300">
                          Log
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
