import { Check, CheckSquare, ExternalLink, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TRANSITION_CHECKLIST_ITEMS } from '@/data/transitionData';

const STORAGE_KEY = 'la-general:transition-checklist:v1';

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

export default function TransitionChecklistWidget() {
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

  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);
  const totalCount = TRANSITION_CHECKLIST_ITEMS.length;
  const completedCount = TRANSITION_CHECKLIST_ITEMS.filter((i) => checkedSet.has(i.id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div id="transition-checklist" className="part2-card part2-section rounded-2xl border-emerald-500/25 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-300">
            <CheckSquare className="h-5 w-5 text-emerald-400" />
            <span>Checklist chính thức trước chuyển giao (7 bước)</span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Trạng thái tự động lưu trong trình duyệt (<code className="text-sky-300">localStorage</code>) — hoàn tất trước bảo trì 17/01 PT / 18/01 UTC.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCheckedIds([])}
          disabled={completedCount === 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121722] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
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
            bước
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
            {percent}%
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-400 to-amber-400 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        {completedCount === totalCount && (
          <p className="mt-2 text-xs font-medium text-emerald-300">
            Hoàn tất 7/7 bước! Tài khoản của bạn đã sẵn sàng chuyển sang Smilegate &amp; Part 2.
          </p>
        )}
      </div>

      {/* Items */}
      <div className="mt-4 space-y-2">
        {TRANSITION_CHECKLIST_ITEMS.map((item) => {
          const checked = checkedSet.has(item.id);
          return (
            <div
              key={item.id}
              className={`flex flex-col gap-2 rounded-xl border p-3 transition sm:flex-row sm:items-center sm:justify-between ${
                checked
                  ? 'border-emerald-500/40 bg-emerald-500/12'
                  : 'border-white/10 bg-[#0b0e14]/70 hover:border-sky-400/35'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-pressed={checked}
                className="flex flex-1 items-start gap-2.5 text-left text-xs sm:text-[13px]"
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
                  className={`leading-relaxed ${
                    checked ? 'text-slate-400 line-through decoration-emerald-400/70' : 'text-slate-200'
                  }`}
                >
                  <strong className="mr-1.5 font-mono text-sky-300">#{item.num}</strong>
                  {item.text}
                </span>
              </button>

              {item.linkTo && (
                <Link
                  to={item.linkTo}
                  className="inline-flex shrink-0 items-center gap-1 self-end rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20 sm:self-center"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{item.linkLabel}</span>
                </Link>
              )}

              {item.externalUrl && (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 self-end rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20 sm:self-center"
                >
                  <span>{item.linkLabel}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
