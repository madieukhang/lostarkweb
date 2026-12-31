import {
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useClearAutoCooldownMutation } from '../queries';

const LIST_FILTER_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'whitelist', label: 'Whitelist' },
  { id: 'blacklist', label: 'Blacklist' },
];

const STATUS_FILTER_OPTIONS = [
  { id: 'all', label: 'Mọi trạng thái' },
  { id: 'cooldown', label: 'Cooldown' },
  { id: 'unanswered', label: 'Chờ Resend' },
  { id: 'gates', label: 'Có Gate' },
];

function resolveSupportClassId(className) {
  const key = String(className || '').trim().toLowerCase();
  if (key === 'bard') return 'bard';
  if (key === 'paladin' || key === 'holyknight') return 'holyknight';
  if (key === 'artist' || key === 'yinyangshi') return 'yinyangshi';
  if (key === 'valkyrie' || key === 'holyknight_female') return 'holyknight_female';
  return '';
}

function getClassThresholdsForItem(item, whitelistConfig, blacklistConfig) {
  const isWhitelist = item.listKind === 'whitelist';
  const fallback = isWhitelist
    ? { brand: 90, buffAtk: 90, identity: 60, identityZ2: 60 }
    : { brand: 90, buffAtk: 90, identity: 50, identityZ2: 50 };
  const map = (isWhitelist ? whitelistConfig : blacklistConfig)?.thresholds || {};
  const targetKey = String(item.className || '').trim().toLowerCase();
  const matchedKey = Object.keys(map).find((k) => k.toLowerCase() === targetKey);
  return matchedKey ? { ...fallback, ...map[matchedKey] } : fallback;
}

function getStatColorClass(value, threshold) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'text-zinc-400';
  if (value >= threshold) return 'text-emerald-300';
  if (value >= threshold - 5) return 'text-amber-300';
  return 'text-red-300';
}

function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}

function isSafeExternalUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AutoStatesPanel({
  states,
  budgets,
  todayKey,
  summary,
  whitelistConfig,
  blacklistConfig,
}) {
  const [listFilter, setListFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const listPillRefs = useRef([]);
  const statusPillRefs = useRef([]);
  const clearMutation = useClearAutoCooldownMutation();

  const mergedStates = useMemo(() => {
    const white = Array.isArray(states?.whitelist) ? states.whitelist : [];
    const black = Array.isArray(states?.blacklist) ? states.blacklist : [];
    return [...white, ...black].sort((a, b) => {
      const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
      const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
      return tb - ta;
    });
  }, [states]);

  const counts = useMemo(() => {
    const out = {
      all: mergedStates.length,
      whitelist: 0,
      blacklist: 0,
      cooldown: 0,
      unanswered: 0,
      gates: 0,
    };
    for (const item of mergedStates) {
      if (item.listKind === 'whitelist') out.whitelist += 1;
      else if (item.listKind === 'blacklist') out.blacklist += 1;
      if (item.rejectedActive || item.nearMissRejectedActive) out.cooldown += 1;
      if (item.unanswered) out.unanswered += 1;
      if (item.gateProgress && item.gateProgress.length > 0) out.gates += 1;
    }
    return out;
  }, [mergedStates]);

  const handleRadioKeyDown = (e, options, currentIdx, setter, refs) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (currentIdx + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (currentIdx - 1 + options.length) % options.length;
    }
    if (nextIdx >= 0) {
      setter(options[nextIdx].id);
      refs.current[nextIdx]?.focus();
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedStates.filter((item) => {
      if (listFilter !== 'all' && item.listKind !== listFilter) return false;
      if (statusFilter === 'cooldown' && !item.rejectedActive && !item.nearMissRejectedActive) {
        return false;
      }
      if (statusFilter === 'unanswered' && !item.unanswered) return false;
      if (statusFilter === 'gates' && (!item.gateProgress || item.gateProgress.length === 0)) {
        return false;
      }
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.className.toLowerCase().includes(q) ||
          item.nameKey.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [mergedStates, listFilter, statusFilter, query]);

  const handleClear = async (item, scope, label) => {
    if (clearMutation.isPending) return;
    if (!window.confirm(`Xác nhận ${label} cho "${item.name}"?`)) return;
    try {
      await clearMutation.mutateAsync({
        listKind: item.listKind,
        nameKey: item.nameKey,
        scope,
      });
      toast.success(`Đã ${label} cho ${item.name}.`);
    } catch (err) {
      toast.error(err?.message || 'Không thể gỡ cooldown.');
    }
  };

  const nearMissBudget = budgets?.whitelistNearMiss || { todayUsed: 0, dailyCap: 5 };
  const blackBudget = budgets?.blacklist || { todayUsed: 0, dailyCap: 5 };
  const nearMissPct = nearMissBudget.dailyCap > 0
    ? Math.min(100, Math.round((nearMissBudget.todayUsed / nearMissBudget.dailyCap) * 100))
    : 0;
  const blackPct = blackBudget.dailyCap > 0
    ? Math.min(100, Math.round((blackBudget.todayUsed / blackBudget.dailyCap) * 100))
    : 0;

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Near-Miss hôm nay ({todayKey})
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-300">
            {nearMissBudget.todayUsed} / {nearMissBudget.dailyCap}
          </p>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[3px] bg-zinc-800/80"
          >
            <div
              className="h-full bg-amber-400 transition-[width] duration-200"
              style={{ width: `${nearMissPct}%` }}
            />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Auto-Blacklist hôm nay ({todayKey})
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-300">
            {blackBudget.todayUsed} / {blackBudget.dailyCap}
          </p>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[3px] bg-zinc-800/80"
          >
            <div
              className="h-full bg-red-400 transition-[width] duration-200"
              style={{ width: `${blackPct}%` }}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Đang Cooldown</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-violet-300">
            {summary?.activeCooldowns ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Đề xuất chờ trả lời (Resend)
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-sky-300">
            {summary?.unansweredCount ?? 0}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-[#111114] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="radiogroup"
            aria-label="Lọc theo danh sách"
            className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/75 p-0.5"
          >
            {LIST_FILTER_OPTIONS.map((opt, idx) => {
              const active = listFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  ref={(el) => {
                    listPillRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) =>
                    handleRadioKeyDown(e, LIST_FILTER_OPTIONS, idx, setListFilter, listPillRefs)
                  }
                  onClick={() => setListFilter(opt.id)}
                  className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition ${
                    active
                      ? 'bg-zinc-800 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {counts[opt.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div aria-hidden="true" className="hidden h-5 border-l border-white/10 sm:block" />

          <div
            role="radiogroup"
            aria-label="Lọc theo trạng thái"
            className="inline-flex min-h-9 flex-wrap items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/75 p-0.5"
          >
            {STATUS_FILTER_OPTIONS.map((opt, idx) => {
              const active = statusFilter === opt.id;
              const pillCount = opt.id === 'all' ? counts.all : counts[opt.id];
              return (
                <button
                  key={opt.id}
                  ref={(el) => {
                    statusPillRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) =>
                    handleRadioKeyDown(e, STATUS_FILTER_OPTIONS, idx, setStatusFilter, statusPillRefs)
                  }
                  onClick={() => setStatusFilter(opt.id)}
                  className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition ${
                    active
                      ? 'bg-violet-500/15 text-violet-100 ring-1 ring-violet-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {pillCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative min-w-[200px] flex-1 sm:max-w-[260px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên support hoặc class..."
            className="h-9 w-full rounded-lg border border-white/10 bg-zinc-950/75 pl-8 pr-7 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* State list */}
      <div className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-zinc-500">
            Không có trạng thái support nào khớp bộ lọc.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {filtered.map((item) => {
              const rowKey = `${item.listKind}:${item.nameKey}`;
              const expanded = expandedId === rowKey;
              const classId = resolveSupportClassId(item.className);
              const thresholds = getClassThresholdsForItem(item, whitelistConfig, blacklistConfig);
              return (
                <div key={rowKey} className="transition hover:bg-zinc-900/40">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setExpandedId(expanded ? null : rowKey)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {expanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                      )}
                      {classId && <ClassIcon classId={classId} size="sm" />}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-white">
                            {item.name || item.nameKey}
                          </span>
                          {item.className && (
                            <Badge className="border-zinc-700 bg-zinc-800 text-[10px] text-zinc-300">
                              {item.className}
                            </Badge>
                          )}
                          <Badge
                            className={
                              item.listKind === 'whitelist'
                                ? 'border-emerald-500/35 bg-emerald-500/15 text-[10px] text-emerald-200'
                                : 'border-red-500/35 bg-red-500/15 text-[10px] text-red-200'
                            }
                          >
                            {item.listKind === 'whitelist' ? 'Whitelist' : 'Blacklist'}
                          </Badge>
                          {item.rejectedActive && (
                            <Badge className="border-violet-500/35 bg-violet-500/15 text-[10px] text-violet-200">
                              <Clock className="mr-1 h-2.5 w-2.5" />
                              Cooldown từ chối
                            </Badge>
                          )}
                          {item.nearMissRejectedActive && (
                            <Badge className="border-amber-500/30 bg-amber-500/15 text-[10px] text-amber-200">
                              Skip near-miss
                            </Badge>
                          )}
                          {item.unanswered && (
                            <Badge className="border-sky-500/35 bg-sky-500/15 text-[10px] text-sky-200">
                              <Bell className="mr-1 h-2.5 w-2.5" />
                              Chờ resend (#{item.unanswered.sentCount})
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {item.gateProgress.length} gate đang tích lũy · Cập nhật:{' '}
                          {formatTime(item.updatedAt)}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {item.rejectedActive && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={clearMutation.isPending}
                          onClick={() => handleClear(item, 'rejected', 'gỡ cooldown từ chối')}
                          className="h-7 gap-1 border-violet-500/40 bg-violet-500/10 px-2 text-[11px] text-violet-200 hover:bg-violet-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Gỡ cooldown</span>
                        </Button>
                      )}
                      {item.nearMissRejectedActive && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={clearMutation.isPending}
                          onClick={() => handleClear(item, 'nearMiss', 'gỡ skip near-miss')}
                          className="h-7 gap-1 border-amber-500/40 bg-amber-500/10 px-2 text-[11px] text-amber-200 hover:bg-amber-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Gỡ skip</span>
                        </Button>
                      )}
                      {item.unanswered && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={clearMutation.isPending}
                          onClick={() => handleClear(item, 'unanswered', 'hủy lịch resend')}
                          className="h-7 gap-1 border-sky-500/40 bg-sky-500/10 px-2 text-[11px] text-sky-200 hover:bg-sky-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Hủy resend</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="space-y-3 border-t border-zinc-800/70 bg-zinc-950/60 px-4 py-3 text-xs">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                            Từ chối đến
                          </p>
                          <p className="font-mono text-zinc-200">
                            {formatTime(item.rejectedUntil)}
                          </p>
                        </div>
                        {item.listKind === 'whitelist' && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                              Skip near-miss đến
                            </p>
                            <p className="font-mono text-zinc-200">
                              {formatTime(item.nearMissRejectedUntil)}
                            </p>
                          </div>
                        )}
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                            Đề xuất gần nhất
                          </p>
                          <p className="font-mono text-zinc-200">
                            {formatTime(item.lastProposalAt)}
                          </p>
                        </div>
                      </div>

                      {item.unanswered && (
                        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
                          <p className="text-xs font-medium text-sky-200">
                            Proposal chờ duyệt: {item.unanswered.raid} ({item.unanswered.tier}) ·
                            Lần gửi #{item.unanswered.sentCount}
                          </p>
                          <p className="mt-0.5 text-[11px] text-sky-200/80">
                            Gửi lần đầu: {formatTime(item.unanswered.firstSentAt)} · Lần resend tiếp:{' '}
                            {formatTime(item.unanswered.nextSendAt)}
                          </p>
                        </div>
                      )}

                      {item.gateProgress.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-zinc-800 text-zinc-500">
                                <th className="py-1.5 pr-3 font-medium">Raid / Gate</th>
                                <th className="py-1.5 pr-3 font-medium">Tuần</th>
                                <th className="py-1.5 pr-3 font-medium">Brand</th>
                                <th className="py-1.5 pr-3 font-medium">Atk</th>
                                <th className="py-1.5 pr-3 font-medium">Identity</th>
                                <th className="py-1.5 pr-3 font-medium">Ghi chú</th>
                                <th className="py-1.5 font-medium">Log</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/50 font-mono">
                              {item.gateProgress.map((g, idx) => (
                                <tr key={`${g.raid}-${g.gate}-${idx}`} className="text-zinc-300">
                                  <td className="whitespace-nowrap py-1.5 pr-3 font-sans">
                                    {g.raid} · {g.gate}
                                  </td>
                                  <td className="whitespace-nowrap py-1.5 pr-3 text-zinc-400">
                                    {g.weekKey || '—'}
                                  </td>
                                  <td
                                    className={`whitespace-nowrap py-1.5 pr-3 tabular-nums ${getStatColorClass(g.brandPct, thresholds.brand)}`}
                                  >
                                    {g.brandPct ?? '—'}%
                                  </td>
                                  <td
                                    className={`whitespace-nowrap py-1.5 pr-3 tabular-nums ${getStatColorClass(g.buffAtkPct, thresholds.buffAtk)}`}
                                  >
                                    {g.buffAtkPct ?? '—'}%
                                  </td>
                                  <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">
                                    <span className={getStatColorClass(g.identityPct, thresholds.identity)}>
                                      {g.identityPct ?? '—'}%
                                    </span>
                                    {typeof g.identityZ2Pct === 'number' && (
                                      <span className="text-zinc-500">
                                        {' / Z2 '}
                                        <span className={getStatColorClass(g.identityZ2Pct, thresholds.identityZ2)}>
                                          {g.identityZ2Pct}%
                                        </span>
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-1.5 pr-3 font-sans text-zinc-400">
                                    {g.tier || g.branch || ''}
                                    {g.shortfallPct != null ? ` (-${g.shortfallPct}pt)` : ''}
                                    {g.deaths != null ? ` · ${g.deaths} death` : ''}
                                  </td>
                                  <td className="py-1.5">
                                    {g.logsUrl && isSafeExternalUrl(g.logsUrl) ? (
                                      <a
                                        href={g.logsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Mở log ${g.raid} ${g.gate}`}
                                        className="inline-flex items-center gap-1 text-violet-300 hover:underline"
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
