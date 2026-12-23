import { ArrowUpRight, Compass, List, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PATCH_NOTES_CAPS_VI,
  PATCH_NOTES_GROUPS,
  PATCH_NOTES_NAV_VIEWS,
} from '@/data/patchNotesData';
import type {
  PatchNotesBalanceData,
  PatchNotesSearchEntry,
  PatchNotesViewId,
} from '@/data/patchNotesTypes';

export interface SelectPatchNotesViewOptions {
  anchorId?: string;
  classIndex?: number;
  balanceQuery?: string;
}

interface PatchNotesSidebarProps {
  activeViewId: PatchNotesViewId;
  query: string;
  balanceData: PatchNotesBalanceData;
  onQueryChange: (val: string) => void;
  onSelectView: (viewId: PatchNotesViewId, options?: SelectPatchNotesViewOptions) => void;
}

const SUGGESTED_KEYWORDS = [
  'Raid Gold',
  'Gem Lv.12',
  'Ark Booster',
  'Tracer',
  'Sidereal',
  'Berserker',
  'Paladin',
  'Sharpshooter',
];

export default function PatchNotesSidebar({
  activeViewId,
  query,
  balanceData,
  onQueryChange,
  onSelectView,
}: PatchNotesSidebarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const searchIndex = useMemo<PatchNotesSearchEntry[]>(() => {
    const entries: PatchNotesSearchEntry[] = [];

    for (const group of PATCH_NOTES_GROUPS) {
      for (const art of group.articles) {
        const capText = art.pics
          .map((idx) => `${PATCH_NOTES_CAPS_VI[idx] ?? ''} ${balanceData.capsEn[idx] ?? ''}`)
          .join(' ');
        const firstParagraph =
          art.body.find((l) => l !== '.' && !l.startsWith('!'))?.replace(/\*\*/g, '') ?? '';

        entries.push({
          kind: 'article',
          id: `art-${art.id}`,
          viewId: group.id,
          articleId: art.id,
          groupLabel: group.title,
          title: art.title,
          snippet: firstParagraph.slice(0, 90),
          keywords: `${art.title} ${art.titleEn} ${group.title} ${group.titleEn} ${art.body.join(' ')} ${capText}`.toLowerCase(),
        });
      }
    }

    for (const cls of balanceData.classes) {
      const rowText = cls.rows.map((r) => `${r[1]} ${r[2]} ${r[3]} ${r[5]}`).join(' ');
      entries.push({
        kind: 'class',
        id: `cls-${cls.index}`,
        viewId: 'balance',
        classIndex: cls.index,
        groupLabel: `Class Balance · ${cls.group}`,
        title: cls.name,
        snippet: `${cls.specs.slice(0, 2).join(' / ')} • ${cls.rows.length} changes`,
        keywords: `${cls.name} ${cls.group} ${cls.specs.join(' ')} ${cls.summary} ${rowText}`.toLowerCase(),
      });
    }

    return entries;
  }, [balanceData]);

  const normalizedQuery = query.trim().toLowerCase();

  const matches = useMemo<PatchNotesSearchEntry[]>(() => {
    if (!normalizedQuery) return [];
    const exactTitle: PatchNotesSearchEntry[] = [];
    const rest: PatchNotesSearchEntry[] = [];

    for (const entry of searchIndex) {
      if (!entry.keywords.includes(normalizedQuery)) continue;
      if (entry.title.toLowerCase().includes(normalizedQuery)) exactTitle.push(entry);
      else rest.push(entry);
      if (exactTitle.length + rest.length >= 24) break;
    }

    return [...exactTitle, ...rest].slice(0, 10);
  }, [normalizedQuery, searchIndex]);

  const activeGroup = useMemo(
    () => PATCH_NOTES_GROUPS.find((g) => g.id === activeViewId) ?? PATCH_NOTES_GROUPS[0],
    [activeViewId],
  );

  const handleSelectView = (viewId: PatchNotesViewId, options?: SelectPatchNotesViewOptions) => {
    onSelectView(viewId, options);
    setDrawerOpen(false);
  };

  const handleSelectMatch = (match: PatchNotesSearchEntry) => {
    if (match.kind === 'article') {
      handleSelectView(match.viewId, { anchorId: `s${match.articleId}` });
    } else {
      handleSelectView('balance', { classIndex: match.classIndex });
    }
    setMobileSearchOpen(false);
  };

  const badgeTone = (badge: string) => {
    if (badge === '30 class') return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    return 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300';
  };

  return (
    <>
      {/* Mobile sticky bar */}
      <div className="sticky top-16 z-10 border-b border-emerald-500/20 bg-[#0b0e14]/92 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Mở danh sách mục Patch Notes"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-[#181f2e] text-emerald-300"
          >
            <List className="h-4 w-4" />
          </button>

          <div
            role="tablist"
            aria-label="Chuyển nhóm Patch Notes"
            className="part2-no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto"
          >
            {PATCH_NOTES_NAV_VIEWS.map((sec) => {
              const active = sec.id === activeViewId;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectView(sec.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-[#181f2e]/70 text-slate-300 hover:border-emerald-500/30 hover:text-white'
                  }`}
                >
                  {sec.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Tìm nhanh từ khóa"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
              mobileSearchOpen || query
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                : 'border-white/10 bg-[#181f2e] text-slate-300'
            }`}
          >
            {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>

        {(mobileSearchOpen || normalizedQuery) && (
          <div className="border-t border-white/10 px-3 pb-3 pt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Tìm mục, class, skill (VI/EN)..."
                className="w-full rounded-xl border border-emerald-500/25 bg-[#121722] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Xóa từ khóa"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {!normalizedQuery ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUGGESTED_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => onQueryChange(kw)}
                    className="rounded-md border border-white/10 bg-[#181f2e] px-2 py-0.5 text-[10px] text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto">
                {matches.length === 0 ? (
                  <p className="rounded-lg bg-[#121722] px-3 py-2 text-xs text-slate-400">
                    Không thấy mục hoặc class khớp với &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  matches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectMatch(m)}
                      className="flex w-full items-start justify-between gap-2 rounded-lg border border-emerald-500/15 bg-[#121722] px-3 py-2 text-left transition hover:border-emerald-400/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-emerald-200">{m.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          <span className={m.kind === 'class' ? 'text-amber-300' : 'text-sky-300'}>
                            {m.groupLabel}
                          </span>{' '}
                          • {m.snippet}
                        </p>
                      </div>
                      <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mục lục Patch Notes"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-emerald-500/20 bg-[#0d111a] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-semibold text-emerald-200">
                  7 nhóm • 45 mục
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng mục lục"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="part2-scrollbar mt-3 flex-1 space-y-1.5 overflow-y-auto">
              {PATCH_NOTES_NAV_VIEWS.map((sec) => {
                const active = sec.id === activeViewId;
                return (
                  <div key={sec.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectView(sec.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
                          : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold">{sec.title}</span>
                        {sec.badge && (
                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${badgeTone(sec.badge)}`}
                          >
                            {sec.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">{sec.subtitle}</p>
                    </button>
                    {active && activeGroup.articles.length > 0 && (
                      <ul className="mt-1 space-y-0.5 border-l border-emerald-500/25 pl-3 ml-3">
                        {activeGroup.articles.map((art) => (
                          <li key={art.id}>
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectView(sec.id, { anchorId: `s${art.id}` })
                              }
                              className="w-full rounded-md px-2 py-1 text-left text-[11px] text-slate-300 transition hover:bg-white/5 hover:text-emerald-200"
                            >
                              {art.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100vh-6rem)] lg:w-72 lg:shrink-0 lg:flex-col lg:gap-4 lg:self-start">
        {/* Quick Search Card */}
        <div className="part2-card shrink-0 rounded-2xl border-emerald-500/20 p-3.5">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <Search className="h-3.5 w-3.5" />
            <span>Quick Search</span>
          </div>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Tìm mục, class, skill (VI/EN)..."
              className="w-full rounded-xl border border-emerald-500/20 bg-[#0d111a] py-2 pl-3 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!normalizedQuery ? (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {SUGGESTED_KEYWORDS.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => onQueryChange(kw)}
                  className="rounded-md border border-white/10 bg-[#121722] px-2 py-0.5 text-[10px] text-slate-300 transition hover:border-emerald-400/40 hover:text-emerald-200"
                >
                  {kw}
                </button>
              ))}
            </div>
          ) : (
            <div className="part2-scrollbar mt-2.5 max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
              {matches.length === 0 ? (
                <p className="rounded-lg bg-[#0d111a] px-2.5 py-2 text-[11px] text-slate-400">
                  Không tìm thấy &ldquo;{query}&rdquo;.
                </p>
              ) : (
                matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMatch(m)}
                    className="flex w-full items-start justify-between gap-2 rounded-lg border border-emerald-500/15 bg-[#0d111a] px-2.5 py-2 text-left transition hover:border-emerald-400/45 hover:bg-emerald-500/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-emerald-200">
                        {m.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                        <span className={m.kind === 'class' ? 'text-amber-300' : 'text-sky-300'}>
                          {m.groupLabel}
                        </span>{' '}
                        • {m.snippet}
                      </p>
                    </div>
                    <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400/70" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* 7-Group Navigation + Nested Articles for Active Group */}
        <nav
          aria-label="Mục lục Patch Notes"
          className="part2-card part2-scrollbar min-h-0 flex-1 overflow-y-auto rounded-2xl border-emerald-500/20 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-emerald-400" />
              <span>Chuyên mục</span>
            </span>
            <span className="font-mono text-[10px] text-emerald-300/80">7 nhóm</span>
          </div>
          <ul role="tablist" aria-orientation="vertical" className="space-y-1">
            {PATCH_NOTES_NAV_VIEWS.map((sec) => {
              const active = sec.id === activeViewId;
              return (
                <li key={sec.id}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectView(sec.id)}
                    className={`w-full rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-emerald-400/45 bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 text-emerald-100 shadow-sm shadow-emerald-500/10'
                        : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${active ? 'font-bold' : 'font-medium'}`}>
                        {sec.title}
                      </span>
                      {sec.badge && (
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${badgeTone(sec.badge)}`}
                        >
                          {sec.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 truncate text-[10px] ${
                        active ? 'text-emerald-200/75' : 'text-slate-400'
                      }`}
                    >
                      {sec.subtitle}
                    </p>
                  </button>

                  {active && activeGroup.articles.length > 0 && (
                    <ul className="ml-3 mt-1 space-y-0.5 border-l border-emerald-500/25 pl-2.5">
                      {activeGroup.articles.map((art) => (
                        <li key={art.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectView(sec.id, { anchorId: `s${art.id}` })}
                            className="w-full rounded-md px-2 py-1 text-left text-[11px] leading-snug text-slate-300 transition hover:bg-emerald-500/10 hover:text-emerald-200"
                          >
                            {art.title}
                          </button>
                        </li>
                      ))}
                      {sec.id === 'balance' && (
                        <li>
                          <button
                            type="button"
                            onClick={() => handleSelectView('balance', { anchorId: 'balance' })}
                            className="w-full rounded-md px-2 py-1 text-left text-[11px] font-semibold leading-snug text-amber-200/90 transition hover:bg-amber-500/10 hover:text-amber-200"
                          >
                            ↳ Bảng lọc 30 class (EN)
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}
