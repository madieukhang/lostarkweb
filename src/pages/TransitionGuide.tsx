import { ArrowLeft, ArrowRight, ArrowUp, ExternalLink, ArrowLeftRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import TransitionSidebar, {
  type SelectTransitionViewOptions,
} from '@/components/transition/TransitionSidebar';
import {
  TransitionBeforeView,
  TransitionFaqView,
  TransitionMatrixView,
  TransitionOptOutPlatformView,
  TransitionOverviewView,
} from '@/components/transition/TransitionViews';
import {
  TRANSITION_HERO_IMAGE,
  TRANSITION_NAV_VIEWS,
  TRANSITION_SOURCE_URL,
  resolveTransitionViewId,
  type TransitionViewId,
} from '@/data/transitionData';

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

export default function TransitionGuide() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeViewId: TransitionViewId = resolveTransitionViewId(searchParams.get('tab'));

  const [query, setQuery] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);
  const [pendingAnchor, setPendingAnchor] = useState<{ id: string; seq: number } | null>(null);

  // Dynamic Vietnamese SEO & OpenGraph metadata (restored cleanly on unmount)
  useEffect(() => {
    const prevTitle = document.title;
    const title = 'Lost Ark Transition: Key Dates & What to Expect — Amazon Games → Smilegate';
    const desc =
      'Bản dịch & hướng dẫn tiếng Việt đầy đủ về chuyển giao Lost Ark từ Amazon Games sang Smilegate: mốc 30/12, 11/01, 13/01, 17/01–20/01/2027, Royal Crystals, Product Inventory, Opt-Out, STOVE & 34 câu FAQ.';

    document.title = title;
    const cleanups = [
      setMetaAttr('meta[name="description"]', 'content', desc),
      setMetaAttr('meta[property="og:title"]', 'content', title),
      setMetaAttr('meta[property="og:description"]', 'content', desc),
      setMetaAttr('meta[property="og:image"]', 'content', TRANSITION_HERO_IMAGE),
      setMetaAttr('meta[name="twitter:title"]', 'content', title),
      setMetaAttr('meta[name="twitter:description"]', 'content', desc),
      setMetaAttr('meta[name="twitter:image"]', 'content', TRANSITION_HERO_IMAGE),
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
    (nextViewId: TransitionViewId, options?: SelectTransitionViewOptions) => {
      if (nextViewId !== activeViewId) {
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

  const currentIndex = TRANSITION_NAV_VIEWS.findIndex((v) => v.id === activeViewId);
  const currentMeta = TRANSITION_NAV_VIEWS[currentIndex] ?? TRANSITION_NAV_VIEWS[0];
  const prevView = currentIndex > 0 ? TRANSITION_NAV_VIEWS[currentIndex - 1] : null;
  const nextView =
    currentIndex < TRANSITION_NAV_VIEWS.length - 1 ? TRANSITION_NAV_VIEWS[currentIndex + 1] : null;

  return (
    <div className="part2-root pt-16">
      <div className="mx-auto max-w-7xl px-0 pb-20 sm:px-4 lg:px-6 lg:pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-7">
          <TransitionSidebar
            activeViewId={activeViewId}
            query={query}
            onQueryChange={setQuery}
            onSelectView={handleSelectView}
          />

          <main className="min-w-0 flex-1 space-y-8 px-3 pt-4 sm:px-0 lg:pt-0">
            {activeViewId !== 'overview' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-500/20 bg-[#121722]/75 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <span className="font-mono font-bold text-sky-300">
                    {currentIndex + 1}/{TRANSITION_NAV_VIEWS.length}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="font-semibold text-white">{currentMeta.title}</span>
                </div>
                <span className="text-[11px] text-slate-400">{currentMeta.subtitle}</span>
              </div>
            )}

            <div key={activeViewId}>
              {activeViewId === 'overview' && (
                <TransitionOverviewView onSelectView={(v) => handleSelectView(v)} />
              )}
              {activeViewId === 'before-transition' && <TransitionBeforeView />}
              {activeViewId === 'transfer-matrix' && <TransitionMatrixView />}
              {activeViewId === 'optout-platform' && <TransitionOptOutPlatformView />}
              {activeViewId === 'faq' && <TransitionFaqView />}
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
                  <ArrowLeft className="h-4 w-4 shrink-0 text-sky-400" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Mục trước
                    </p>
                    <p className="truncate text-xs font-bold text-sky-100 sm:text-sm">
                      {prevView.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="order-first text-center font-mono text-xs font-semibold text-slate-400 sm:order-none sm:px-3">
                Trang <span className="text-sky-300">{currentIndex + 1}</span> /{' '}
                {TRANSITION_NAV_VIEWS.length}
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
                    <p className="truncate text-xs font-bold text-sky-100 sm:text-sm">
                      {nextView.title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-sky-400" />
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}
            </nav>

            {/* Footer Attribution */}
            <footer className="part2-card flex flex-col items-start justify-between gap-4 rounded-2xl border-sky-500/20 p-5 text-xs text-slate-400 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-semibold text-sky-200">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-sky-400" />
                  Lost Ark Transition: Key Dates &amp; What to Expect
                </p>
                <p>
                  Dịch từ thông báo chính thức của Amazon Games &amp; Smilegate. Giờ Việt Nam quy đổi theo PST (UTC-8) → GMT+7 (+15 tiếng).
                </p>
              </div>
              <a
                href={TRANSITION_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/12 px-3.5 py-2 font-semibold text-sky-200 transition hover:bg-sky-500/20"
              >
                <span>Bài gốc PlayLostArk.com</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </footer>
          </main>
        </div>
      </div>

      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Lên đầu trang"
          className="fixed bottom-5 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-sky-400/45 bg-[#181f2e]/95 text-sky-300 shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-sky-500 hover:text-slate-950"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
