import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  Languages,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import PatchNotesOverlaySvg from '@/components/patchNotes/PatchNotesOverlaySvg';
import type { GameGuideOverlayMap } from '@/data/gameGuideTypes';
import { lockBodyScroll } from '@/lib/scrollLock';

export type GameGuideLightboxMode = 'en' | 'kr' | 'compare';

interface GameGuideLightboxProps {
  images: string[];
  activeIndex: number | null;
  initialMode: GameGuideLightboxMode;
  overlays: GameGuideOverlayMap;
  pageTitle: string;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

const ZOOM_LABELS = ['Zoom +', 'Zoom ++', 'Vừa khung'] as const;

export default function GameGuideLightbox({
  images,
  activeIndex,
  initialMode,
  overlays,
  pageTitle,
  onChangeIndex,
  onClose,
}: GameGuideLightboxProps) {
  const [zoomStep, setZoomStep] = useState<0 | 1 | 2>(0);
  const [viewMode, setViewMode] = useState<GameGuideLightboxMode>(initialMode);

  useEffect(() => {
    setZoomStep(0);
    setViewMode(initialMode);
  }, [activeIndex, initialMode]);

  useEffect(() => {
    if (activeIndex === null) return;
    return lockBodyScroll();
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex((activeIndex + 1) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, images.length, onChangeIndex, onClose]);

  if (activeIndex === null || !images[activeIndex]) return null;

  const src = images[activeIndex];
  const overlay = overlays[src];
  const hasOverlay = Boolean(overlay && overlay.boxes.length > 0);
  const effectiveMode: GameGuideLightboxMode = hasOverlay ? viewMode : 'kr';
  const canNavigate = images.length > 1;

  const singleWidthStyle =
    zoomStep === 0
      ? overlay
        ? {
            width: `min(100%, ${Math.round((73 * overlay.dims[0]) / Math.max(1, overlay.dims[1]))}vh, ${overlay.dims[0] * 1.25}px)`,
          }
        : undefined
      : overlay
        ? { width: `${Math.round(overlay.dims[0] * (zoomStep === 1 ? 1.5 : 2.3))}px` }
        : { width: zoomStep === 1 ? '140%' : '210%' };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh minh họa — ${pageTitle}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-indigo-400/30 bg-[#0d111a] shadow-2xl">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121722] px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white sm:text-sm">{pageTitle}</p>
            {canNavigate && (
              <p className="font-mono text-[10px] text-slate-400">
                Ảnh {activeIndex + 1} / {images.length}
                {overlay ? ` • ${overlay.dims[0]}×${overlay.dims[1]}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasOverlay && (
              <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#0a0e16] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode('en')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                    effectiveMode === 'en'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Languages className="h-3 w-3" />
                  <span>EN</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('kr')}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    effectiveMode === 'kr'
                      ? 'bg-slate-600/40 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  KR gốc
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('compare');
                    setZoomStep(0);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                    effectiveMode === 'compare'
                      ? 'bg-indigo-500/25 text-indigo-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Columns2 className="h-3 w-3" />
                  <span>So sánh</span>
                </button>
              </div>
            )}

            {effectiveMode !== 'compare' && (
              <button
                type="button"
                onClick={() => setZoomStep((prev) => (((prev + 1) % 3) as 0 | 1 | 2))}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>{ZOOM_LABELS[zoomStep]}</span>
              </button>
            )}

            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 sm:inline-flex"
            >
              <span>Ảnh gốc</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng ảnh phóng to"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition hover:bg-red-500/20 hover:text-red-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Viewport */}
        <div
          className="part2-scrollbar relative flex flex-1 items-center justify-center overflow-auto bg-[#070a10] p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {effectiveMode === 'compare' && overlay ? (
            <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Ảnh KR gốc
                </p>
                <div className="relative overflow-hidden rounded-lg border border-white/10">
                  <img
                    src={src}
                    alt={`${pageTitle} — KR gốc`}
                    width={overlay.dims[0]}
                    height={overlay.dims[1]}
                    referrerPolicy="no-referrer"
                    className="block h-auto w-full"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Bản dịch EN Overlay ({overlay.boxes.length} nhãn)
                </p>
                <div className="relative overflow-hidden rounded-lg border border-emerald-400/35">
                  <img
                    src={src}
                    alt={`${pageTitle} — EN Overlay`}
                    width={overlay.dims[0]}
                    height={overlay.dims[1]}
                    referrerPolicy="no-referrer"
                    className="block h-auto w-full"
                  />
                  <PatchNotesOverlaySvg dims={overlay.dims} boxes={overlay.boxes} />
                </div>
              </div>
            </div>
          ) : (
            <div className="relative mx-auto shrink-0" style={singleWidthStyle}>
              <img
                src={src}
                alt={`${pageTitle} — hình ${activeIndex + 1}`}
                width={overlay?.dims[0]}
                height={overlay?.dims[1]}
                referrerPolicy="no-referrer"
                className={`block rounded-lg border border-white/10 ${
                  overlay ? 'h-auto w-full' : 'max-h-[75vh] max-w-full object-contain'
                }`}
              />
              {effectiveMode === 'en' && overlay && (
                <PatchNotesOverlaySvg dims={overlay.dims} boxes={overlay.boxes} />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121722] px-3.5 py-2 sm:px-4">
          <p className="text-[11px] text-slate-400">
            {!hasOverlay
              ? 'Ảnh minh họa từ Smilegate KR GameGuide (CDN chính thức)'
              : effectiveMode === 'kr'
                ? 'Đang xem ảnh KR gốc — chọn EN hoặc So sánh để đối chiếu'
                : effectiveMode === 'compare'
                  ? 'Chế độ so sánh song song: Ảnh KR gốc (trái) vs EN Overlay (phải)'
                  : 'Lớp dịch EN Overlay • Chọn "KR gốc" hoặc "So sánh" để đối chiếu chữ Hàn gốc'}
          </p>
          {canNavigate && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-indigo-400/45 hover:text-indigo-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-indigo-400/45 hover:text-indigo-200"
              >
                <span>Sau</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
