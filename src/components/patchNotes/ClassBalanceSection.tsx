import { Info, RotateCcw, Search, Shield, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { BalanceChangeTag, PatchNotesClassEntry } from '@/data/patchNotesTypes';

interface ClassBalanceSectionProps {
  classes: PatchNotesClassEntry[];
  externalFilterRequest?: { query?: string; classIndex?: number; seq: number } | null;
}

const SUPPORT_CLASS_NAMES = new Set(['Paladin', 'Valkyrie', 'Artist', 'Bard']);

type ChangeKindFilter = '' | 'Skills' | 'Ark Passive' | 'Ark Grid';

const TAG_META: Record<BalanceChangeTag, { label: string; className: string; border: string }> = {
  buff: {
    label: '↑ BUFF',
    className: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    border: 'border-l-emerald-400/80',
  },
  nerf: {
    label: '↓ NERF',
    className: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
    border: 'border-l-rose-400/80',
  },
  adjustment: {
    label: '↔ ADJUSTMENT',
    className: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    border: 'border-l-amber-400/80',
  },
};

function normalizeSearch(input: string): string {
  return input.toLowerCase().trim().replace(/’/g, "'");
}

export default function ClassBalanceSection({
  classes,
  externalFilterRequest,
}: ClassBalanceSectionProps) {
  const [filterText, setFilterText] = useState('');
  const [kindFilter, setKindFilter] = useState<ChangeKindFilter>('');
  const [supportsOnly, setSupportsOnly] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);

  const totalRowsAll = useMemo(
    () => classes.reduce((sum, c) => sum + c.rows.length, 0),
    [classes],
  );

  // React to jump/filter requests from Sidebar Quick Search or URL ?class=
  useEffect(() => {
    if (!externalFilterRequest) return;
    if (typeof externalFilterRequest.classIndex === 'number') {
      setSupportsOnly(false);
      setKindFilter('');
      setFilterText('');
      setSelectedClass(String(externalFilterRequest.classIndex));
      setPendingScrollId(`job-${externalFilterRequest.classIndex}`);
    } else if (typeof externalFilterRequest.query === 'string') {
      setSupportsOnly(false);
      setFilterText(externalFilterRequest.query);
      setSelectedClass('');
    }
  }, [externalFilterRequest]);

  useEffect(() => {
    if (!pendingScrollId) return;
    const raf = window.requestAnimationFrame(() => {
      const target = document.getElementById(pendingScrollId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollId(null);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pendingScrollId, filterText, kindFilter, supportsOnly]);

  const filteredClasses = useMemo(() => {
    const q = normalizeSearch(filterText);

    return classes
      .filter((cls) => (!supportsOnly ? true : SUPPORT_CLASS_NAMES.has(cls.name)))
      .map((cls) => {
        const baseHay = normalizeSearch(
          [cls.name, cls.group, ...cls.specs.slice(0, 2)].join(' '),
        );
        let matched = q
          ? cls.rows.filter((row) => {
              if (baseHay.includes(q)) return true;
              const rowHay = normalizeSearch(row.slice(1).join(' '));
              return rowHay.includes(q);
            })
          : cls.rows;

        if (q && matched.length === 0 && normalizeSearch(cls.summary).includes(q)) {
          matched = cls.rows;
        }

        if (kindFilter) {
          matched = matched.filter((row) =>
            kindFilter === 'Skills' ? !row[3].startsWith('Ark ') : row[3] === kindFilter,
          );
        }

        return { cls, rows: matched };
      })
      .filter((item) => item.rows.length > 0);
  }, [classes, filterText, kindFilter, supportsOnly]);

  const matchedRowsCount = useMemo(
    () => filteredClasses.reduce((sum, item) => sum + item.rows.length, 0),
    [filteredClasses],
  );

  const handleJumpClass = (val: string) => {
    setSelectedClass(val);
    if (val === '') return;
    setSupportsOnly(false);
    setFilterText('');
    setKindFilter('');
    setPendingScrollId(`job-${val}`);
  };

  const handleReset = () => {
    setFilterText('');
    setKindFilter('');
    setSupportsOnly(false);
    setSelectedClass('');
  };

  return (
    <section id="balance" className="scroll-mt-24 space-y-5">
      {/* Language info callout */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-400/25 bg-sky-500/10 px-4 py-3 text-xs leading-relaxed text-sky-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
        <p>
          Bảng chi tiết cân bằng của <strong>{classes.length} class ({totalRowsAll} dòng thay đổi)</strong> giữ nguyên tiếng Anh để bảo toàn chính xác tên Skill, Tripod, Ark Passive và Ark Grid khi tra cứu theo bản Global.
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="part2-card sticky top-[7.5rem] z-10 rounded-2xl border-emerald-500/25 bg-[#101520]/95 p-3.5 backdrop-blur-md sm:p-4 lg:top-20">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[190px_160px_1fr_auto_auto]">
          <select
            value={selectedClass}
            onChange={(e) => handleJumpClass(e.target.value)}
            aria-label="Chuyển nhanh đến class"
            className="rounded-xl border border-white/15 bg-[#0d111a] px-3 py-2 text-xs text-slate-100 focus:border-emerald-400/60 focus:outline-none"
          >
            <option value="">Chuyển nhanh class…</option>
            {classes.map((cls) => (
              <option key={cls.index} value={String(cls.index)}>
                {cls.name} ({cls.rows.length})
              </option>
            ))}
          </select>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as ChangeKindFilter)}
            aria-label="Lọc loại thay đổi"
            className="rounded-xl border border-white/15 bg-[#0d111a] px-3 py-2 text-xs text-slate-100 focus:border-emerald-400/60 focus:outline-none"
          >
            <option value="">Tất cả loại thay đổi</option>
            <option value="Skills">Skills</option>
            <option value="Ark Passive">Ark Passive</option>
            <option value="Ark Grid">Ark Grid</option>
          </select>

          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
                setSelectedClass('');
              }}
              placeholder="Lọc class, spec, skill, passive (EN)…"
              aria-label="Lọc thay đổi class"
              className="w-full rounded-xl border border-white/15 bg-[#0d111a] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                aria-label="Xóa từ khóa lọc"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSupportsOnly((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              supportsOnly
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-[#0d111a] text-slate-300 hover:border-emerald-400/40 hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>{supportsOnly ? 'Tất cả class' : 'Chỉ Support'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0d111a] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-white/30 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đặt lại</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            Hiển thị <strong className="text-emerald-300">{filteredClasses.length}</strong>/{classes.length} class ·{' '}
            <strong className="text-emerald-300">{matchedRowsCount}</strong>/{totalRowsAll} thay đổi
          </span>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-emerald-300">↑ Buff</span>
            <span className="text-rose-300">↓ Nerf</span>
            <span className="text-amber-300">↔ Adjustment</span>
          </div>
        </div>
      </div>

      {/* Class cards */}
      {filteredClasses.length === 0 ? (
        <div className="part2-card rounded-2xl p-8 text-center text-sm text-slate-400">
          Không tìm thấy thay đổi phù hợp. Hãy thử tên class, spec hoặc kỹ năng khác.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredClasses.map(({ cls, rows }) => (
            <section
              key={cls.index}
              id={`job-${cls.index}`}
              className="part2-card scroll-mt-44 overflow-hidden rounded-2xl border-emerald-500/15 lg:scroll-mt-40"
            >
              {/* Class header banner */}
              <div
                className="relative overflow-hidden border-b border-white/10 bg-[#121722] px-5 py-5 sm:px-6"
                style={
                  cls.art
                    ? {
                        backgroundImage: `linear-gradient(90deg, rgba(8,12,18,0.92) 15%, rgba(8,12,18,0.68) 58%, rgba(8,12,18,0.45) 100%), url(${cls.art})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center 25%',
                      }
                    : undefined
                }
              >
                <div className="relative flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                        {cls.group}
                      </span>
                      {SUPPORT_CLASS_NAMES.has(cls.name) && (
                        <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                          Support
                        </span>
                      )}
                    </div>
                    <h3 className="text-2xl font-extrabold tracking-tight text-white">
                      {cls.name}
                    </h3>
                    {cls.specs.length > 0 && (
                      <p className="mt-0.5 text-xs font-medium text-slate-300">
                        {cls.specs.slice(0, 2).join('  /  ')}
                      </p>
                    )}
                  </div>
                  <span className="rounded-full border border-emerald-400/35 bg-black/55 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
                    {rows.length} changes
                  </span>
                </div>
              </div>

              {/* Class summary */}
              <p className="border-b border-white/10 bg-[#101520]/80 px-5 py-3.5 text-xs leading-relaxed text-slate-300 sm:px-6 sm:text-[13px]">
                {cls.summary}
              </p>

              {/* Change rows */}
              <div className="divide-y divide-white/5">
                {rows.map((row, rIdx) => {
                  const [iconIdx, title, detail, category, tag, label] = row;
                  const meta = TAG_META[tag] ?? TAG_META.adjustment;

                  return (
                    <div
                      key={rIdx}
                      className={`grid grid-cols-1 gap-3 border-l-2 bg-[#0d111a]/40 px-4 py-3.5 transition hover:bg-white/[0.025] sm:px-6 md:grid-cols-[240px_1fr] md:gap-5 ${meta.border}`}
                    >
                      <div className="flex items-start gap-3">
                        {iconIdx > 0 && (
                          <img
                            src={`/patch-notes/img-${iconIdx}.webp`}
                            alt=""
                            width={40}
                            height={40}
                            loading="lazy"
                            className="h-10 w-10 shrink-0 rounded-lg border border-white/10 bg-black/40 object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {category}
                          </span>
                          <span className="block text-[13px] font-bold leading-snug text-white">
                            {title}
                          </span>
                          {label && (
                            <span className="mt-0.5 block text-[11px] text-amber-200/80">
                              {label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                        <p className="text-xs leading-relaxed text-slate-200/95 sm:text-[13px]">
                          {detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
