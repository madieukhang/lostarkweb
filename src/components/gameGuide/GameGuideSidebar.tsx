import { ArrowUpRight, BookOpen, ChevronDown, List, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  GAME_GUIDE_CATEGORIES,
  GAME_GUIDE_PAGES_META,
} from '@/data/gameGuideManifest';
import type { GameGuideCategoryId, GameGuidePageMeta } from '@/data/gameGuideTypes';

interface GameGuideSidebarProps {
  activeCatId: GameGuideCategoryId;
  activePageSlug: string;
  query: string;
  onQueryChange: (val: string) => void;
  onSelectPage: (catId: GameGuideCategoryId, pageSlug: string) => void;
}

const SUGGESTED_KEYWORDS = [
  'Refining',
  '연마',
  'Magick Infusion',
  'Ark Grid',
  'Companion',
  'Golden Compass',
  'Guardian Frontier',
  'Ark Booster',
];

export default function GameGuideSidebar({
  activeCatId,
  activePageSlug,
  query,
  onQueryChange,
  onSelectPage,
}: GameGuideSidebarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [expandedCat, setExpandedCat] = useState<GameGuideCategoryId | null>(activeCatId);

  // Keep expanded category synced when navigating externally (Hero shortcuts, Prev/Next, browser history)
  useEffect(() => {
    setExpandedCat(activeCatId);
  }, [activeCatId]);

  const currentExpanded = expandedCat;

  const pagesByCategory = useMemo(() => {
    const map = new Map<GameGuideCategoryId, GameGuidePageMeta[]>();
    for (const cat of GAME_GUIDE_CATEGORIES) map.set(cat.id, []);
    for (const pg of GAME_GUIDE_PAGES_META) {
      map.get(pg.catId)?.push(pg);
    }
    return map;
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const matches = useMemo<GameGuidePageMeta[]>(() => {
    if (!normalizedQuery) return [];
    const titleMatches: GameGuidePageMeta[] = [];
    const rest: GameGuidePageMeta[] = [];

    for (const pg of GAME_GUIDE_PAGES_META) {
      const hay = `${pg.title} ${pg.krTitle} ${pg.slug} ${pg.keywords} ${pg.snippet}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) continue;
      if (
        pg.title.toLowerCase().includes(normalizedQuery) ||
        pg.krTitle.toLowerCase().includes(normalizedQuery)
      ) {
        titleMatches.push(pg);
      } else {
        rest.push(pg);
      }
      if (titleMatches.length + rest.length >= 24) break;
    }

    return [...titleMatches, ...rest].slice(0, 12);
  }, [normalizedQuery]);

  const catTitleMap = useMemo(
    () => new Map(GAME_GUIDE_CATEGORIES.map((c) => [c.id, c.shortLabel])),
    [],
  );

  const handleSelect = (catId: GameGuideCategoryId, slug: string) => {
    setExpandedCat(catId);
    onSelectPage(catId, slug);
    setDrawerOpen(false);
    setMobileSearchOpen(false);
  };

  const handleSelectCategory = (catId: GameGuideCategoryId) => {
    const cat = GAME_GUIDE_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    if (catId === activeCatId) {
      setExpandedCat((prev) => (prev === catId ? null : catId));
      return;
    }
    setExpandedCat(catId);
    onSelectPage(catId, cat.defaultPageSlug);
  };

  return (
    <>
      {/* Mobile sticky bar */}
      <div className="sticky top-16 z-10 border-b border-indigo-500/20 bg-[#0b0e14]/92 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Mở danh mục Game Guide"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-500/30 bg-[#181f2e] text-indigo-300"
          >
            <List className="h-4 w-4" />
          </button>

          <div
            role="tablist"
            aria-label="Chuyển danh mục Game Guide"
            className="part2-no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto"
          >
            {GAME_GUIDE_CATEGORIES.map((cat) => {
              const active = cat.id === activeCatId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                      : 'border-white/10 bg-[#181f2e]/70 text-slate-300 hover:border-indigo-500/30 hover:text-white'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Tìm trong 71 trang Game Guide"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
              mobileSearchOpen || query
                ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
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
                placeholder="Tìm trong 71 trang (VI / EN / tiếng Hàn)..."
                className="w-full rounded-xl border border-indigo-500/25 bg-[#121722] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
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
                    className="rounded-md border border-white/10 bg-[#181f2e] px-2 py-0.5 text-[10px] text-slate-300 hover:border-indigo-400/40 hover:text-indigo-200"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto">
                {matches.length === 0 ? (
                  <p className="rounded-lg bg-[#121722] px-3 py-2 text-xs text-slate-400">
                    Không tìm thấy trang khớp với &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  matches.map((pg) => (
                    <button
                      key={pg.slug}
                      type="button"
                      onClick={() => handleSelect(pg.catId, pg.slug)}
                      className="flex w-full items-start justify-between gap-2 rounded-lg border border-indigo-500/15 bg-[#121722] px-3 py-2 text-left transition hover:border-indigo-400/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-indigo-200">
                          {pg.title}{' '}
                          <span className="font-normal text-slate-400">({pg.krTitle})</span>
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          <span className="text-amber-300">{catTitleMap.get(pg.catId)}</span> •{' '}
                          {pg.snippet}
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
          aria-label="Mục lục Game Guide"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-indigo-500/20 bg-[#0d111a] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-400" />
                <span className="text-sm font-semibold text-indigo-200">
                  9 danh mục • 71 trang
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
              {GAME_GUIDE_CATEGORIES.map((cat) => {
                const isActiveCat = cat.id === activeCatId;
                const isOpen = cat.id === currentExpanded;
                const catPages = pagesByCategory.get(cat.id) ?? [];

                return (
                  <div key={cat.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        isActiveCat
                          ? 'border-indigo-400/45 bg-indigo-500/15 text-indigo-100'
                          : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{cat.title}</span>
                        <span className="block text-[10px] text-slate-400">
                          {cat.krTitle} • {cat.pageCount} trang
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-indigo-300' : 'text-slate-500'
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <ul className="ml-3 mt-1 space-y-0.5 border-l border-indigo-500/25 pl-2.5">
                        {catPages.map((pg) => {
                          const isCurrent = pg.slug === activePageSlug;
                          return (
                            <li key={pg.slug}>
                              <button
                                type="button"
                                onClick={() => handleSelect(cat.id, pg.slug)}
                                className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11px] transition ${
                                  isCurrent
                                    ? 'bg-indigo-500/20 font-semibold text-indigo-100'
                                    : 'text-slate-300 hover:bg-white/5 hover:text-indigo-200'
                                }`}
                              >
                                <span className="truncate">{pg.title}</span>
                                {pg.isNew && (
                                  <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.2 text-[8px] font-bold text-amber-300">
                                    NEW
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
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
        <div className="part2-card shrink-0 rounded-2xl border-indigo-500/20 p-3.5">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
            <Search className="h-3.5 w-3.5" />
            <span>Tìm 71 trang Guide</span>
          </div>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Refining, 연마, Ark Grid, Companion..."
              className="w-full rounded-xl border border-indigo-500/20 bg-[#0d111a] py-2 pl-3 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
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
                  className="rounded-md border border-white/10 bg-[#121722] px-2 py-0.5 text-[10px] text-slate-300 transition hover:border-indigo-400/40 hover:text-indigo-200"
                >
                  {kw}
                </button>
              ))}
            </div>
          ) : (
            <div className="part2-scrollbar mt-2.5 max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
              {matches.length === 0 ? (
                <p className="rounded-lg bg-[#0d111a] px-2.5 py-2 text-[11px] text-slate-400">
                  Không tìm thấy &ldquo;{query}&rdquo;.
                </p>
              ) : (
                matches.map((pg) => (
                  <button
                    key={pg.slug}
                    type="button"
                    onClick={() => handleSelect(pg.catId, pg.slug)}
                    className="flex w-full items-start justify-between gap-2 rounded-lg border border-indigo-500/15 bg-[#0d111a] px-2.5 py-2 text-left transition hover:border-indigo-400/45 hover:bg-indigo-500/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-indigo-200">
                        {pg.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                        <span className="text-amber-300">{catTitleMap.get(pg.catId)}</span> •{' '}
                        {pg.krTitle}
                      </p>
                    </div>
                    <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-indigo-400/70" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* 9-Category Tree Navigation */}
        <nav
          aria-label="Mục lục Game Guide"
          className="part2-card part2-scrollbar min-h-0 flex-1 overflow-y-auto rounded-2xl border-indigo-500/20 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
              <span>9 danh mục</span>
            </span>
            <span className="font-mono text-[10px] text-indigo-300/80">71 trang</span>
          </div>

          <ul className="space-y-1">
            {GAME_GUIDE_CATEGORIES.map((cat) => {
              const isActiveCat = cat.id === activeCatId;
              const isOpen = cat.id === currentExpanded || isActiveCat;
              const catPages = pagesByCategory.get(cat.id) ?? [];

              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      isActiveCat
                        ? 'border-indigo-400/45 bg-gradient-to-r from-indigo-500/20 to-indigo-500/5 text-indigo-100 shadow-sm shadow-indigo-500/10'
                        : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-xs ${isActiveCat ? 'font-bold' : 'font-medium'}`}
                        >
                          {cat.title}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 truncate text-[10px] ${
                          isActiveCat ? 'text-indigo-200/75' : 'text-slate-400'
                        }`}
                      >
                        {cat.krTitle} · {cat.pageCount} trang
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-300' : 'text-slate-500'
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <ul className="ml-3 mt-1 space-y-0.5 border-l border-indigo-500/25 pl-2.5">
                      {catPages.map((pg) => {
                        const isCurrent = pg.slug === activePageSlug;
                        return (
                          <li key={pg.slug}>
                            <button
                              type="button"
                              aria-current={isCurrent ? 'page' : undefined}
                              onClick={() => handleSelect(cat.id, pg.slug)}
                              className={`flex w-full items-center justify-between gap-1.5 rounded-md px-2 py-1 text-left text-[11px] leading-snug transition ${
                                isCurrent
                                  ? 'bg-indigo-500/20 font-semibold text-indigo-100'
                                  : 'text-slate-300 hover:bg-indigo-500/10 hover:text-indigo-200'
                              }`}
                            >
                              <span className="truncate">{pg.title}</span>
                              {pg.isNew && (
                                <span className="shrink-0 rounded bg-amber-500/15 px-1 text-[8px] font-bold text-amber-300">
                                  NEW
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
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
