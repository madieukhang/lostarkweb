import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ExternalLink,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ClassBalanceSection from '@/components/patchNotes/ClassBalanceSection';
import PatchNotesArticleCard from '@/components/patchNotes/PatchNotesArticleCard';
import PatchNotesLightbox from '@/components/patchNotes/PatchNotesLightbox';
import PatchNotesSidebar, {
  type SelectPatchNotesViewOptions,
} from '@/components/patchNotes/PatchNotesSidebar';
import rawBalanceData from '@/data/patchNotesBalance.json';
import {
  KR_NOTICE_LIST_URL,
  KR_STOVE_PATCH_URL,
  NA_EU_PROGRESSION_URL,
  PATCH_NOTES_HERO_IMAGE,
  PATCH_NOTES_NAV_VIEWS,
  PATCH_NOTES_SOURCE_URL,
  findGroupByViewId,
  resolvePatchNotesViewId,
} from '@/data/patchNotesData';
import type { PatchNotesBalanceData, PatchNotesViewId } from '@/data/patchNotesTypes';

const BALANCE_DATA = rawBalanceData as unknown as PatchNotesBalanceData;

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

export default function PatchNotesGuide() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeViewId: PatchNotesViewId = resolvePatchNotesViewId(searchParams.get('tab'));

  const [query, setQuery] = useState('');
  const [showBackTop, setShowBackTop] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<{ id: string; seq: number } | null>(null);
  const [externalBalanceReq, setExternalBalanceReq] = useState<{
    query?: string;
    classIndex?: number;
    seq: number;
  } | null>(null);

  const activeGroup = useMemo(() => findGroupByViewId(activeViewId), [activeViewId]);

  // All visible screenshot indices inside the active group (for Lightbox prev/next)
  const visibleImageIndices = useMemo(() => {
    const seen = new Set<number>();
    const list: number[] = [];
    for (const art of activeGroup.articles) {
      const sets = BALANCE_DATA.places[String(art.id)] ?? [art.pics];
      for (const group of sets) {
        for (const idx of group) {
          if (!seen.has(idx)) {
            seen.add(idx);
            list.push(idx);
          }
        }
      }
    }
    return list;
  }, [activeGroup]);

  // Dynamic Vietnamese SEO & OpenGraph metadata
  useEffect(() => {
    const prevTitle = document.title;
    const title =
      'Lost Ark Part 2 Full Patch Notes (KR 23/12/2026) — 45 mục Việt hóa & 30 Class Balance';
    const desc =
      'Bản dịch tiếng Việt đầy đủ 45 mục Patch Notes Lost Ark Part 2 (KR 23/12/2026): bảng Gold 2 Raid, trang bị 16 slot, Gem Lv.12, Ark Booster, 17 đảo Aldebaran & bảng lọc 30 Class Balance (745 dòng EN).';
    const heroAbsUrl = `${window.location.origin}${PATCH_NOTES_HERO_IMAGE}`;

    document.title = title;
    const cleanups = [
      setMetaAttr('meta[name="description"]', 'content', desc),
      setMetaAttr('meta[property="og:title"]', 'content', title),
      setMetaAttr('meta[property="og:description"]', 'content', desc),
      setMetaAttr('meta[property="og:image"]', 'content', heroAbsUrl),
      setMetaAttr('meta[name="twitter:title"]', 'content', title),
      setMetaAttr('meta[name="twitter:description"]', 'content', desc),
      setMetaAttr('meta[name="twitter:image"]', 'content', heroAbsUrl),
    ];

    return () => {
      document.title = prevTitle;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  // Support optional ?class=<name> deep-link on initial load
  useEffect(() => {
    const classParam = searchParams.get('class')?.trim().toLowerCase();
    if (!classParam || activeViewId !== 'balance') return;
    const found = BALANCE_DATA.classes.find((c) => c.name.toLowerCase() === classParam);
    if (found) {
      setExternalBalanceReq({ classIndex: found.index, seq: Date.now() });
    }
  }, [searchParams, activeViewId]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 560);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!pendingAnchor) return;
    const rafId = window.requestAnimationFrame(() => {
      const target = document.getElementById(pendingAnchor.id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingAnchor(null);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeViewId, pendingAnchor]);

  const handleSelectView = useCallback(
    (nextViewId: PatchNotesViewId, options?: SelectPatchNotesViewOptions) => {
      const isChanging = nextViewId !== activeViewId;
      if (isChanging) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('class');
        if (nextViewId === 'raids-gold') nextParams.delete('tab');
        else nextParams.set('tab', nextViewId);
        setSearchParams(nextParams, { replace: false });
      }

      if (typeof options?.classIndex === 'number') {
        setExternalBalanceReq({ classIndex: options.classIndex, seq: Date.now() });
        setPendingAnchor({ id: `job-${options.classIndex}`, seq: Date.now() });
      } else if (typeof options?.balanceQuery === 'string') {
        setExternalBalanceReq({ query: options.balanceQuery, seq: Date.now() });
        setPendingAnchor({ id: 'balance', seq: Date.now() });
      } else if (options?.anchorId) {
        setPendingAnchor({ id: options.anchorId, seq: Date.now() });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeViewId, searchParams, setSearchParams],
  );

  const currentIndex = PATCH_NOTES_NAV_VIEWS.findIndex((v) => v.id === activeViewId);
  const currentMeta = PATCH_NOTES_NAV_VIEWS[currentIndex] ?? PATCH_NOTES_NAV_VIEWS[0];
  const prevView = currentIndex > 0 ? PATCH_NOTES_NAV_VIEWS[currentIndex - 1] : null;
  const nextView =
    currentIndex < PATCH_NOTES_NAV_VIEWS.length - 1
      ? PATCH_NOTES_NAV_VIEWS[currentIndex + 1]
      : null;

  return (
    <div className="part2-root pt-16">
      <div className="mx-auto max-w-7xl px-0 pb-20 sm:px-4 lg:px-6 lg:pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-7">
          <PatchNotesSidebar
            activeViewId={activeViewId}
            query={query}
            balanceData={BALANCE_DATA}
            onQueryChange={setQuery}
            onSelectView={handleSelectView}
          />

          <main className="min-w-0 flex-1 space-y-6 px-3 pt-4 sm:px-0 lg:pt-0">
            {/* Hero banner on default tab, compact breadcrumb on other tabs */}
            {activeViewId === 'raids-gold' ? (
              <section
                className="part2-card relative overflow-hidden rounded-3xl border-emerald-400/25 p-5 sm:p-8"
                style={{
                  backgroundImage: `linear-gradient(95deg, rgba(8,12,18,0.95) 8%, rgba(11,16,26,0.82) 48%, rgba(8,12,18,0.45) 100%), linear-gradient(0deg, rgba(8,12,18,0.85), transparent 40%), url(${PATCH_NOTES_HERO_IMAGE})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                <div className="relative max-w-2xl space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                      <ScrollText className="h-3 w-3" />
                      KR Update • 23/12/2026
                    </span>
                    <span className="inline-flex items-center rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                      45 mục Việt hóa
                    </span>
                    <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                      30 Class Balance (EN)
                    </span>
                  </div>

                  <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                    Lost Ark <span className="part2-gold-text">Part 2</span>
                    <span className="mt-1 block text-xl font-bold text-emerald-200 sm:text-2xl">
                      Full Patch Notes (KR 23/12/2026)
                    </span>
                  </h1>

                  <p className="text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
                    Đối chiếu bảng thưởng 2 Raid mỗi tuần, kiểm tra quy đổi trang bị 16 slot, Gem Lv.12, Ark Booster và tra cứu trực tiếp toàn bộ 745 dòng cân bằng cho 30 class.
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSelectView('balance', { anchorId: 'balance' })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-600/20 transition hover:from-emerald-400 hover:to-emerald-500"
                    >
                      <span>Class Balance (30 class)</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectView('gems-builds', { anchorId: 's3398' })}
                      className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur-sm transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      Gem Lv.12
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectView('events-updates', { anchorId: 's5207' })}
                      className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur-sm transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      Ark Booster
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectView('raids-gold', { anchorId: 's3581' })}
                      className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur-sm transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      Bảng Gold 2 Raid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectView('story-activities', { anchorId: 's4509' })}
                      className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur-sm transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      Class mới Tracer
                    </button>
                    <Link
                      to="/part2"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 backdrop-blur-sm transition hover:bg-amber-500/25"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Cẩm nang Part 2 &amp; Gear Converter</span>
                    </Link>
                    <Link
                      to="/game-guide"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-200 backdrop-blur-sm transition hover:bg-indigo-500/25"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Game Guide (71 trang)</span>
                    </Link>
                  </div>
                </div>
              </section>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/20 bg-[#121722]/75 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <span className="font-mono font-bold text-emerald-300">
                    {currentIndex + 1}/{PATCH_NOTES_NAV_VIEWS.length}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="font-semibold text-white">{currentMeta.title}</span>
                </div>
                <span className="text-[11px] text-slate-400">{currentMeta.subtitle}</span>
              </div>
            )}

            {/* Active Group Articles */}
            <div key={activeViewId} className="space-y-6">
              {activeGroup.articles.map((article) => (
                <Fragment key={article.id}>
                  <PatchNotesArticleCard
                    article={article}
                    groupTitle={activeGroup.title}
                    balanceData={BALANCE_DATA}
                    onOpenImage={(idx) => setLightboxIndex(idx)}
                  />
                  {article.id === 453 && (
                    <ClassBalanceSection
                      classes={BALANCE_DATA.classes}
                      externalFilterRequest={externalBalanceReq}
                    />
                  )}
                </Fragment>
              ))}
            </div>

            {/* Prev / Next Pagination */}
            <nav
              aria-label="Chuyển nhóm trước hoặc tiếp theo"
              className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center"
            >
              {prevView ? (
                <button
                  type="button"
                  onClick={() => handleSelectView(prevView.id)}
                  className="part2-card part2-card-hover flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Nhóm trước
                    </p>
                    <p className="truncate text-xs font-bold text-emerald-100 sm:text-sm">
                      {prevView.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="order-first text-center font-mono text-xs font-semibold text-slate-400 sm:order-none sm:px-3">
                Trang <span className="text-emerald-300">{currentIndex + 1}</span> /{' '}
                {PATCH_NOTES_NAV_VIEWS.length}
              </div>

              {nextView ? (
                <button
                  type="button"
                  onClick={() => handleSelectView(nextView.id)}
                  className="part2-card part2-card-hover flex items-center justify-end gap-3 rounded-2xl px-4 py-3 text-right"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Nhóm tiếp theo
                    </p>
                    <p className="truncate text-xs font-bold text-emerald-100 sm:text-sm">
                      {nextView.title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400" />
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}
            </nav>

            {/* Footer Attribution */}
            <footer className="part2-card flex flex-col items-start justify-between gap-4 rounded-2xl border-emerald-500/20 p-5 text-xs text-slate-400 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-semibold text-emerald-200">
                  <ScrollText className="h-3.5 w-3.5 text-emerald-400" />
                  Lost Ark Part 2 Full Patch Notes (KR 23/12/2026)
                </p>
                <p>
                  Việt hóa phần tổng hợp 45 mục &amp; giữ nguyên tiếng Anh cho 30 class balance. Dữ liệu từ thông báo chính thức Smilegate KR &amp; bản tổng hợp ImDefild. Giờ hiển thị theo KST.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <a
                  href={KR_STOVE_PATCH_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                >
                  <span>Smilegate KR</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={PATCH_NOTES_SOURCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-slate-200 transition hover:border-emerald-400/40 hover:text-emerald-200"
                >
                  <span>ImDefild EN</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={NA_EU_PROGRESSION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-slate-200 transition hover:border-sky-400/40 hover:text-sky-200"
                >
                  <span>NA/EU Preview</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={KR_NOTICE_LIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-slate-200 transition hover:border-white/30"
                >
                  <span>Notice List</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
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
          className="fixed bottom-5 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/45 bg-[#181f2e]/95 text-emerald-300 shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-emerald-500 hover:text-slate-950"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {/* Lightbox */}
      <PatchNotesLightbox
        activeIndex={lightboxIndex}
        visibleIndices={visibleImageIndices}
        balanceData={BALANCE_DATA}
        onChangeIndex={(nextIdx) => setLightboxIndex(nextIdx)}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
