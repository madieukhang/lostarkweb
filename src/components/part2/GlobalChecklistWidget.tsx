import { Check, CheckSquare, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CHECKLIST_GROUPS } from '@/data/part2Data';

const STORAGE_KEY = 'la-general:part2-global-checklist:v1';

function readStoredIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function GlobalChecklistWidget() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() =>
    typeof window === 'undefined' ? [] : readStoredIds(),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore quota / private browsing errors
    }
  }, [checkedIds]);

  const allItems = useMemo(() => CHECKLIST_GROUPS.flatMap((g) => g.items), []);
  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);
  const completedCount = allItems.filter((item) => checkedSet.has(item.id)).length;
  const totalCount = allItems.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const resetAll = () => {
    setCheckedIds([]);
  };

  const groupAccent = (tone: 'gold' | 'cyan' | 'crimson') => {
    if (tone === 'crimson') return 'border-red-500/30 bg-red-500/10 text-red-300';
    if (tone === 'cyan') return 'border-sky-500/30 bg-sky-500/10 text-sky-300';
    return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  };

  return (
    <div className="part2-card rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-300">
            <CheckSquare className="h-5 w-5 text-emerald-400" />
            <span>Checklist chuẩn bị trước bảo trì Global (10 mục)</span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Trạng thái được tự động lưu vào trình duyệt (<code className="text-sky-300">localStorage</code>) — tick dần trước ngày bảo trì.
          </p>
        </div>

        <button
          type="button"
          onClick={resetAll}
          disabled={completedCount === 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121722] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Checklist</span>
        </button>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 rounded-xl border border-emerald-500/25 bg-[#0d111a]/80 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">
            Tiến độ hoàn thành:{' '}
            <strong className="font-mono text-emerald-300">
              {completedCount}/{totalCount}
            </strong>{' '}
            đầu việc
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
            {percent}%
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        {completedCount === totalCount && (
          <p className="mt-2 text-xs font-medium text-emerald-300">
            Hoàn tất 10/10! Roster của bạn đã sẵn sàng bước vào Part 2: The Gods Collide.
          </p>
        )}
      </div>

      {/* 3 Groups */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {CHECKLIST_GROUPS.map((group) => {
          const groupDone = group.items.filter((i) => checkedSet.has(i.id)).length;
          return (
            <div
              key={group.id}
              className="flex flex-col rounded-2xl border border-white/10 bg-[#121722]/70 p-3.5"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${groupAccent(group.tone)}`}
                >
                  {group.title}
                </span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-400">
                  {groupDone}/{group.items.length}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((item) => {
                  const checked = checkedSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      aria-pressed={checked}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition ${
                        checked
                          ? 'border-emerald-500/40 bg-emerald-500/12 text-slate-300'
                          : 'border-white/10 bg-[#0b0e14]/70 text-slate-200 hover:border-amber-400/35'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                            : 'border-slate-500 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                      <span
                        className={`leading-relaxed ${checked ? 'text-slate-400 line-through decoration-emerald-400/70' : ''}`}
                      >
                        <strong className="mr-1 font-mono text-amber-300">#{item.num}</strong>
                        {item.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
