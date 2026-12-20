import { ArrowUp, ExternalLink, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import AdventuresClassCombatSection from '@/components/part2/AdventuresClassCombatSection';
import ConversionTabsSection from '@/components/part2/ConversionTabsSection';
import HeroRoadmapSection from '@/components/part2/HeroRoadmapSection';
import Part2Sidebar from '@/components/part2/Part2Sidebar';
import RaidsEcosystemProgressionSection from '@/components/part2/RaidsEcosystemProgressionSection';
import RosterChecklistQolSection from '@/components/part2/RosterChecklistQolSection';
import { MAXROLL_SOURCE_URL, PART2_NAV_SECTIONS, PART2_OG_IMAGE } from '@/data/part2Data';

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
  const [activeSectionId, setActiveSectionId] = useState<string>(PART2_NAV_SECTIONS[0].id);
  const [query, setQuery] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);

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

  // ScrollSpy via IntersectionObserver
  useEffect(() => {
    const sectionEls = PART2_NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sectionEls.length === 0) return;

    const visibleMap = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleMap.set(entry.target.id, entry.intersectionRatio);
          } else {
            visibleMap.delete(entry.target.id);
          }
        }

        if (visibleMap.size > 0) {
          let bestId = '';
          let bestTop = Number.POSITIVE_INFINITY;
          for (const id of visibleMap.keys()) {
            const el = document.getElementById(id);
            if (!el) continue;
            const dist = Math.abs(el.getBoundingClientRect().top - 120);
            if (dist < bestTop) {
              bestTop = dist;
              bestId = id;
            }
          }
          if (bestId) setActiveSectionId(bestId);
        }
      },
      {
        rootMargin: '-18% 0px -55% 0px',
        threshold: [0, 0.15, 0.4],
      },
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 560);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleJumpToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    setActiveSectionId(sectionId);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="part2-root pt-16">
      <div className="mx-auto max-w-7xl px-0 pb-20 sm:px-4 lg:px-6 lg:pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-7">
          <Part2Sidebar
            activeSectionId={activeSectionId}
            query={query}
            onQueryChange={setQuery}
            onJumpToSection={handleJumpToSection}
          />

          <main className="min-w-0 flex-1 space-y-14 px-3 pt-4 sm:px-0 lg:space-y-16 lg:pt-0">
            <HeroRoadmapSection onJumpToSection={handleJumpToSection} />
            <AdventuresClassCombatSection />
            <RaidsEcosystemProgressionSection />
            <ConversionTabsSection />
            <RosterChecklistQolSection />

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
