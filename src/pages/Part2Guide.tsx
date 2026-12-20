import { ArrowLeft, ArrowRight, ArrowUp, ExternalLink, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AdventuresClassesView,
  CombatView,
} from '@/components/part2/AdventuresClassCombatSection';
import ConversionTabsSection from '@/components/part2/ConversionTabsSection';
import HeroRoadmapSection from '@/components/part2/HeroRoadmapSection';
import Part2Sidebar, { type SelectViewOptions } from '@/components/part2/Part2Sidebar';
import {
  ProgressionSection,
  RaidsEcosystemView,
} from '@/components/part2/RaidsEcosystemProgressionSection';
import {
  ChecklistQolView,
  RosterSection,
} from '@/components/part2/RosterChecklistQolSection';
import {
  MAXROLL_SOURCE_URL,
  PART2_NAV_SECTIONS,
  PART2_OG_IMAGE,
  resolvePart2ViewId,
  type Part2ViewId,
  type TransitionSubTabId,
} from '@/data/part2Data';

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

export default function Part2Guide() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeViewId: Part2ViewId = resolvePart2ViewId(searchParams.get('tab'));

  const [query, setQuery] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);
  const [pendingAnchor, setPendingAnchor] = useState<{ id: string; seq: number } | null>(null);
  const [requestedSubTab, setRequestedSubTab] = useState<{
    tab: TransitionSubTabId;
    seq: number;
  } | null>(null);

  // Dynamic Vietnamese SEO & OpenGraph metadata (restored cleanly on unmount)
  useEffect(() => {
    const prevTitle = document.title;
    const title = 'Lost Ark Part 2: The Gods Collide — Tổng hợp LOA ON Winter 2026 & Gear Converter';
    const desc =
      'Cẩm nang tương tác tiếng Việt cho Lost Ark Part 2 (The Gods Collide): Gear Converter 16 slot, Checklist Global 10 mục, lộ trình 2026–2027, Tracer (Sagitta), Shadow Raid Charnier, AI Companion & bảng quy đổi đầy đủ.';

    document.title = title;
    const cleanups = [
      setMetaAttr('meta[name="description"]', 'content', desc),
      setMetaAttr('meta[property="og:title"]', 'content', title),
      setMetaAttr('meta[property="og:description"]', 'content', desc),
      setMetaAttr('meta[property="og:image"]', 'content', PART2_OG_IMAGE),
      setMetaAttr('meta[name="twitter:title"]', 'content', title),
      setMetaAttr('meta[name="twitter:description"]', 'content', desc),
      setMetaAttr('meta[name="twitter:image"]', 'content', PART2_OG_IMAGE),
    ];

    return () => {
      document.title = prevTitle;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 560);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Scroll to requested anchor after the switched view mounts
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
    (nextViewId: Part2ViewId, options?: SelectViewOptions) => {
      const isChangingView = nextViewId !== activeViewId;

      if (options?.transitionSubTab) {
        setRequestedSubTab({ tab: options.transitionSubTab, seq: Date.now() });
      }

      if (isChangingView) {
        const nextParams = new URLSearchParams(searchParams);
        if (nextViewId === 'overview') nextParams.delete('tab');
        else nextParams.set('tab', nextViewId);
        setSearchParams(nextParams, { replace: false });
      }

      if (options?.anchorId) {
        setPendingAnchor({ id: options.anchorId, seq: Date.now() });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeViewId, searchParams, setSearchParams],
  );

  const handleJumpFromSection = useCallback(
    (sectionId: string) => {
      handleSelectView(resolvePart2ViewId(sectionId), {
        anchorId:
          sectionId === 'transition' || sectionId === 'checklist-qol' ? undefined : sectionId,
      });
    },
    [handleSelectView],
  );

  const currentIndex = PART2_NAV_SECTIONS.findIndex((s) => s.id === activeViewId);
  const currentMeta = PART2_NAV_SECTIONS[currentIndex] ?? PART2_NAV_SECTIONS[0];
  const prevView = currentIndex > 0 ? PART2_NAV_SECTIONS[currentIndex - 1] : null;
  const nextView =
    currentIndex < PART2_NAV_SECTIONS.length - 1 ? PART2_NAV_SECTIONS[currentIndex + 1] : null;

  return (
    <div className="part2-root pt-16">
      <div className="mx-auto max-w-7xl px-0 pb-20 sm:px-4 lg:px-6 lg:pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-7">
          <Part2Sidebar
            activeViewId={activeViewId}
            query={query}
            onQueryChange={setQuery}
            onSelectView={handleSelectView}
          />

          <main className="min-w-0 flex-1 space-y-8 px-3 pt-4 sm:px-0 lg:pt-0">
            {/* Compact Active View Breadcrumb Bar (skip redundant banner on overview Hero) */}
            {activeViewId !== 'overview' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/20 bg-[#121722]/75 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <span className="font-mono font-bold text-amber-300">
                    {currentIndex + 1}/{PART2_NAV_SECTIONS.length}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="font-semibold text-white">{currentMeta.title}</span>
                </div>
                <span className="text-[11px] text-slate-400">{currentMeta.subtitle}</span>
              </div>
            )}

            {/* Active View Content */}
            <div key={activeViewId} className="space-y-12">
              {activeViewId === 'overview' && (
                <HeroRoadmapSection onJumpToSection={handleJumpFromSection} />
              )}
              {activeViewId === 'adventures-classes' && <AdventuresClassesView />}
              {activeViewId === 'combat' && <CombatView />}
              {activeViewId === 'raids-ecosystem' && <RaidsEcosystemView />}
              {activeViewId === 'progression-roster' && (
                <>
                  <ProgressionSection />
                  <RosterSection />
                </>
              )}
              {activeViewId === 'transition' && (
                <ConversionTabsSection requestedSubTab={requestedSubTab} />
              )}
              {activeViewId === 'checklist-qol' && <ChecklistQolView />}
            </div>

            {/* Prev / Next View Pagination */}
            <nav
              aria-label="Chuyển mục trước hoặc tiếp theo"
              className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center"
            >
              {prevView ? (
                <button
                  type="button"
                  onClick={() => handleSelectView(prevView.id)}
                  className="part2-card part2-card-hover flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-amber-400" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Mục trước
                    </p>
                    <p className="truncate text-xs font-bold text-amber-100 sm:text-sm">
                      {prevView.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="order-first text-center font-mono text-xs font-semibold text-slate-400 sm:order-none sm:px-3">
                Trang <span className="text-amber-300">{currentIndex + 1}</span> /{' '}
                {PART2_NAV_SECTIONS.length}
              </div>

              {nextView ? (
                <button
                  type="button"
                  onClick={() => handleSelectView(nextView.id)}
                  className="part2-card part2-card-hover flex items-center justify-end gap-3 rounded-2xl px-4 py-3 text-right"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Mục tiếp theo
                    </p>
                    <p className="truncate text-xs font-bold text-amber-100 sm:text-sm">
                      {nextView.title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-amber-400" />
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}
            </nav>

            {/* Footer Attribution */}
            <footer className="part2-card flex flex-col items-start justify-between gap-4 rounded-2xl p-5 text-xs text-slate-400 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-semibold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Lost Ark Part 2: &ldquo;The Gods Collide&rdquo; Interactive Guide
                </p>
                <p>
                  Dữ liệu tổng hợp từ LOA ON Winter 2026 &amp; Global Transition notes. Số liệu chính thức có thể cập nhật khi Amazon Games phát hành patch notes.
                </p>
              </div>
              <a
                href={MAXROLL_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3.5 py-2 font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <span>Bài gốc Maxroll.gg</span>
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
          className="fixed bottom-5 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/45 bg-[#181f2e]/95 text-amber-300 shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-amber-500 hover:text-slate-950"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
