import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarClock,
  ExternalLink,
  Hash,
  Languages,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import GameGuideBlockRenderer from '@/components/gameGuide/GameGuideBlockRenderer';
import GameGuideLightbox, {
  type GameGuideLightboxMode,
} from '@/components/gameGuide/GameGuideLightbox';
import GameGuideSidebar from '@/components/gameGuide/GameGuideSidebar';
import {
  GAME_GUIDE_CATEGORIES,
  GAME_GUIDE_PAGES_META,
  GAME_GUIDE_SOURCE_URL,
  loadGameGuideCategory,
  loadGameGuideOverlays,
  resolveGameGuideLocation,
} from '@/data/gameGuideManifest';
import type {
  GameGuideCategoryData,
  GameGuideCategoryId,
  GameGuideOverlayMap,
  GameGuidePage,
} from '@/data/gameGuideTypes';

const EMPTY_OVERLAYS: GameGuideOverlayMap = {};

const FEATURED_SHORTCUTS: { label: string; catId: GameGuideCategoryId; slug: string }[] = [
  { label: 'Tóm tắt Part 2', catId: 'part2', slug: 'changes-summary' },
  { label: 'Hệ thống mới', catId: 'part2', slug: 'new-systems' },
  { label: 'Refining (연마)', catId: 'progression', slug: 'refining' },
  { label: 'Trang bị 16 slot', catId: 'progression', slug: 'equipment' },
  { label: 'Magick Infusion', catId: 'progression', slug: 'magick-infusion' },
  { label: 'Ark Grid', catId: 'progression', slug: 'ark-grid' },
  { label: 'Companion', catId: 'progression', slug: 'companions' },
  { label: 'Ark Booster', catId: 'basics', slug: 'ark-booster' },
];

function setMetaAttr(selector: string, attr: string, value: string): () => void {
  const el = document.querySelector(selector);
  if (!el) return () => {};
  const prev = el.getAttribute(attr);
  el.setAttribute(attr, value);
  return () => {
    if (prev === null) el.removeAttribute(attr);
    else el.setAttribute(attr, prev);
  };
}

export default function GameGuide() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { catId: activeCatId, pageSlug: activePageSlug } = resolveGameGuideLocation(
    searchParams.get('cat'),
    searchParams.get('page'),
  );

  const [query, setQuery] = useState('');
  const [showBackTop, setShowBackTop] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxMode, setLightboxMode] = useState<GameGuideLightboxMode>('en');
  const [showOverlaysDefault, setShowOverlaysDefault] = useState(true);
  const [catCache, setCatCache] = useState<Partial<Record<GameGuideCategoryId, GameGuideCategoryData>>>({});
  const [overlayCache, setOverlayCache] = useState<
    Partial<Record<GameGuideCategoryId, GameGuideOverlayMap>>
  >({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const activeCategoryMeta = useMemo(
    () => GAME_GUIDE_CATEGORIES.find((c) => c.id === activeCatId) ?? GAME_GUIDE_CATEGORIES[0],
    [activeCatId],
  );

  const activePageMeta = useMemo(
    () => GAME_GUIDE_PAGES_META.find((p) => p.slug === activePageSlug) ?? GAME_GUIDE_PAGES_META[0],
    [activePageSlug],
  );

  // Lazy-load the active category's JSON chunk & EN overlays on demand
  useEffect(() => {
    const needCat = !catCache[activeCatId];
    const needOv = !overlayCache[activeCatId];
    if (!needCat && !needOv) {
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoadError(null);

    if (needCat) {
      loadGameGuideCategory(activeCatId)
        .then((data) => {
          if (!cancelled) {
            setCatCache((prev) => ({ ...prev, [activeCatId]: data }));
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setLoadError(err?.message || 'Không thể tải dữ liệu trang hướng dẫn.');
          }
        });
    }

    if (needOv) {
      loadGameGuideOverlays(activeCatId)
        .then((ovData) => {
          if (!cancelled) {
            setOverlayCache((prev) => ({ ...prev, [activeCatId]: ovData }));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setOverlayCache((prev) => ({ ...prev, [activeCatId]: EMPTY_OVERLAYS }));
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [activeCatId, catCache, overlayCache]);

  const activeOverlays = overlayCache[activeCatId] ?? EMPTY_OVERLAYS;

  const activePage: GameGuidePage | null = useMemo(() => {
    const catData = catCache[activeCatId];
    if (!catData) return null;
    return catData.pages.find((p) => p.slug === activePageSlug) ?? catData.pages[0] ?? null;
  }, [catCache, activeCatId, activePageSlug]);

  // Extract all images and TOC headings for the currently viewed page
  const { pageImages, imageIndexMap, tocHeadings, overlayCountOnPage } = useMemo(() => {
    const imgs: string[] = [];
    const idxMap = new Map<string, number>();
    const headings: { id: string; text: string; level: number }[] = [];
    let overlayCount = 0;

    if (activePage) {
      activePage.blocks.forEach((b, bIdx) => {
        if (b.type === 'image' && !idxMap.has(b.src)) {
          idxMap.set(b.src, imgs.length);
          imgs.push(b.src);
          const ov = activeOverlays[b.src];
          if (ov && ov.boxes.length > 0) overlayCount++;
        } else if (b.type === 'heading') {
          headings.push({ id: b.id || `sec-${bIdx}`, text: b.text, level: b.level });
        }
      });
    }
    return {
      pageImages: imgs,
      imageIndexMap: idxMap,
      tocHeadings: headings,
      overlayCountOnPage: overlayCount,
    };
  }, [activePage, activeOverlays]);

  // Dynamic Vietnamese SEO & OpenGraph metadata
  useEffect(() => {
    const prevTitle = document.title;
    const title = `${activePageMeta.title} (${activePageMeta.krTitle}) — Lost Ark Part 2 Game Guide`;
    const desc =
      activePageMeta.snippet ||
      'Hướng dẫn chính thức Lost Ark Part 2 (Smilegate KR GameGuide) dịch đầy đủ 71 trang tiếng Việt thuộc 9 danh mục.';
    const ogImg = `${window.location.origin}/patch-notes/hero.webp`;

    document.title = title;
    const cleanups = [
      setMetaAttr('meta[name="description"]', 'content', desc),
      setMetaAttr('meta[property="og:title"]', 'content', title),
      setMetaAttr('meta[property="og:description"]', 'content', desc),
      setMetaAttr('meta[property="og:image"]', 'content', ogImg),
      setMetaAttr('meta[name="twitter:title"]', 'content', title),
      setMetaAttr('meta[name="twitter:description"]', 'content', desc),
      setMetaAttr('meta[name="twitter:image"]', 'content', ogImg),
    ];

    return () => {
      document.title = prevTitle;
      cleanups.forEach((fn) => fn());
    };
  }, [activePageMeta]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 560);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectPage = useCallback(
    (nextCatId: GameGuideCategoryId, nextPageSlug: string) => {
      const nextParams = new URLSearchParams(searchParams);
      if (nextCatId === 'part2' && nextPageSlug === 'changes-summary') {
        nextParams.delete('cat');
        nextParams.delete('page');
      } else {
        nextParams.set('cat', nextCatId);
        nextParams.set('page', nextPageSlug);
      }
      setLightboxIndex(null);
      setSearchParams(nextParams, { replace: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [searchParams, setSearchParams],
  );

  // Global Prev / Next across all 71 pages
  const globalIndex = GAME_GUIDE_PAGES_META.findIndex((p) => p.slug === activePageSlug);
  const prevPageMeta = globalIndex > 0 ? GAME_GUIDE_PAGES_META[globalIndex - 1] : null;
  const nextPageMeta =
    globalIndex >= 0 && globalIndex < GAME_GUIDE_PAGES_META.length - 1
      ? GAME_GUIDE_PAGES_META[globalIndex + 1]
      : null;

  const isHomeLanding = activeCatId === 'part2' && activePageSlug === 'changes-summary';

  return (
    <div className="part2-root pt-16">
      <div className="mx-auto max-w-7xl px-0 pb-20 sm:px-4 lg:px-6 lg:pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-7">
          <GameGuideSidebar
            activeCatId={activeCatId}
            activePageSlug={activePageSlug}
            query={query}
            onQueryChange={setQuery}
            onSelectPage={handleSelectPage}
          />

          <main className="min-w-0 flex-1 space-y-6 px-3 pt-4 sm:px-0 lg:pt-0">
            {/* Hero banner on landing page, compact breadcrumb on other pages */}
            {isHomeLanding ? (
              <section className="part2-card relative overflow-hidden rounded-3xl border-indigo-400/25 bg-gradient-to-br from-[#131829] via-[#101522] to-[#0c101a] p-5 sm:p-7">
                <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

                <div className="relative space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/45 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-200">
                      <BookOpen className="h-3 w-3" />
                      Smilegate KR Official GameGuide
                    </span>
                    <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                      9 danh mục • Đủ 71 trang Việt hóa
                    </span>
                  </div>

                  <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                    Lost Ark <span className="part2-gold-text">Part 2</span> Game Guide
                  </h1>

                  <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
                    Bản dịch tiếng Việt toàn bộ <strong>71 trang Game Guide chính thức</strong> của Smilegate KR cập nhật cho kỷ nguyên Part 2 — đầy đủ ảnh minh họa CDN gốc, bảng quy đổi và tìm kiếm nhanh theo cả tiếng Việt, tiếng Anh lẫn tiếng Hàn.
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {FEATURED_SHORTCUTS.map((sc) => (
                      <button
                        key={sc.slug}
                        type="button"
                        onClick={() => handleSelectPage(sc.catId, sc.slug)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          sc.slug === activePageSlug
                            ? 'border-indigo-400/60 bg-indigo-500/25 text-indigo-100'
                            : 'border-white/15 bg-black/30 text-slate-200 hover:border-indigo-400/50 hover:text-indigo-200'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to="/patch-notes"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                    >
                      <ScrollText className="h-3.5 w-3.5" />
                      <span>Full Patch Notes KR (23/12)</span>
                    </Link>
                    <Link
                      to="/part2"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Gear Converter &amp; LOA ON Hub</span>
                    </Link>
                  </div>
                </div>
              </section>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/20 bg-[#121722]/75 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                  <span className="font-semibold text-indigo-300">
                    {activeCategoryMeta.title}
                  </span>
                  <span className="text-slate-600">/</span>
                  <span className="font-semibold text-white">{activePageMeta.title}</span>
                  <span className="text-[11px] text-slate-400">({activePageMeta.krTitle})</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {globalIndex + 1} / {GAME_GUIDE_PAGES_META.length}
                </span>
              </div>
            )}

            {/* Main Page Content Card */}
            <article className="part2-card rounded-2xl border-indigo-500/15 p-5 sm:p-7">
              <header className="mb-5 border-b border-white/10 pb-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
                      {activeCategoryMeta.title}
                    </span>
                    {activePageMeta.isNew && (
                      <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                        Part 2 Updated
                      </span>
                    )}
                  </div>

                  <a
                    href={activePageMeta.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-300 transition hover:text-indigo-200"
                  >
                    <span>Xem bản KR gốc</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <h2 className="text-2xl font-extrabold leading-snug text-white sm:text-3xl">
                  {activePageMeta.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>Tiếng Hàn: {activePageMeta.krTitle}</span>
                    {activePageMeta.updatedAt && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
                        Cập nhật KR: {activePageMeta.updatedAt}
                      </span>
                    )}
                  </div>

                  {overlayCountOnPage > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowOverlaysDefault((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        showOverlaysDefault
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200'
                      }`}
                    >
                      <Languages className="h-3.5 w-3.5" />
                      <span>
                        Dịch ảnh EN ({overlayCountOnPage}/{pageImages.length}):{' '}
                        {showOverlaysDefault ? 'Đang bật' : 'Đang tắt'}
                      </span>
                    </button>
                  )}
                </div>

                {/* In-page Table of Contents */}
                {tocHeadings.length > 1 && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-[#0d111a]/80 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Hash className="h-3 w-3 text-indigo-400" />
                      <span>Mục lục trong trang</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tocHeadings.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            const el = document.getElementById(h.id);
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="rounded-lg border border-white/10 bg-[#141a28] px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-indigo-400/45 hover:text-indigo-200"
                        >
                          {h.text}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </header>

              {loadError ? (
                <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
                  {loadError}
                </div>
              ) : !activePage ? (
                <div className="space-y-3 py-8">
                  <div className="h-5 w-1/3 animate-pulse rounded bg-white/10" />
                  <div className="h-4 w-full animate-pulse rounded bg-white/5" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-white/5" />
                  <div className="h-44 w-full animate-pulse rounded-xl bg-white/5" />
                </div>
              ) : (
                <GameGuideBlockRenderer
                  key={`${activePage.slug}-${showOverlaysDefault}`}
                  blocks={activePage.blocks}
                  pageTitle={activePage.title}
                  imageIndexMap={imageIndexMap}
                  overlays={activeOverlays}
                  showOverlaysDefault={showOverlaysDefault}
                  onOpenImage={(idx, mode = 'en') => {
                    setLightboxMode(mode);
                    setLightboxIndex(idx);
                  }}
                />
              )}
            </article>

            {/* Prev / Next Page Pagination across all 71 pages */}
            <nav
              aria-label="Chuyển trang trước hoặc tiếp theo"
              className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-[1fr_auto_1fr] sm:items-center"
            >
              {prevPageMeta ? (
                <button
                  type="button"
                  onClick={() => handleSelectPage(prevPageMeta.catId, prevPageMeta.slug)}
                  className="part2-card part2-card-hover flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-indigo-400" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Trang trước
                    </p>
                    <p className="truncate text-xs font-bold text-indigo-100 sm:text-sm">
                      {prevPageMeta.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="order-first text-center font-mono text-xs font-semibold text-slate-400 sm:order-none sm:px-3">
                Trang <span className="text-indigo-300">{globalIndex + 1}</span> /{' '}
                {GAME_GUIDE_PAGES_META.length}
              </div>

              {nextPageMeta ? (
                <button
                  type="button"
                  onClick={() => handleSelectPage(nextPageMeta.catId, nextPageMeta.slug)}
                  className="part2-card part2-card-hover flex items-center justify-end gap-3 rounded-2xl px-4 py-3 text-right"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Trang tiếp theo
                    </p>
                    <p className="truncate text-xs font-bold text-indigo-100 sm:text-sm">
                      {nextPageMeta.title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-indigo-400" />
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}
            </nav>

            {/* Footer Attribution */}
            <footer className="part2-card flex flex-col items-start justify-between gap-4 rounded-2xl border-indigo-500/20 p-5 text-xs text-slate-400 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-semibold text-indigo-200">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                  Lost Ark Part 2 Official Game Guide (Smilegate KR)
                </p>
                <p>
                  Bản dịch tiếng Việt đầy đủ 71 trang thuộc 9 danh mục từ hệ thống GameGuide chính thức của Smilegate RPG. Ảnh minh họa tải trực tiếp từ CDN chính thức.
                </p>
              </div>
              <a
                href={GAME_GUIDE_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/12 px-3.5 py-2 font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
              >
                <span>Smilegate GameGuide KR</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </footer>
          </main>
        </div>
      </div>

      {/* Back to top */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Lên đầu trang"
          className="fixed bottom-5 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-indigo-400/45 bg-[#181f2e]/95 text-indigo-300 shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-indigo-500 hover:text-white"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {/* Lightbox */}
      <GameGuideLightbox
        images={pageImages}
        activeIndex={lightboxIndex}
        initialMode={lightboxMode}
        overlays={activeOverlays}
        pageTitle={activePageMeta.title}
        onChangeIndex={(nextIdx) => setLightboxIndex(nextIdx)}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
