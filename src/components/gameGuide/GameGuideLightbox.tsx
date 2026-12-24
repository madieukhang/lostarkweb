import { ChevronLeft, ChevronRight, ExternalLink, X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lockBodyScroll } from '@/lib/scrollLock';

interface GameGuideLightboxProps {
  images: string[];
  activeIndex: number | null;
  pageTitle: string;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

const ZOOM_LABELS = ['Zoom +', 'Zoom ++', 'Vừa khung'] as const;

export default function GameGuideLightbox({
  images,
  activeIndex,
  pageTitle,
  onChangeIndex,
  onClose,
}: GameGuideLightboxProps) {
  const [zoomStep, setZoomStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setZoomStep(0);
  }, [activeIndex]);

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
  const canNavigate = images.length > 1;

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
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-indigo-400/30 bg-[#0d111a] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121722] px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white sm:text-sm">{pageTitle}</p>
            {canNavigate && (
              <p className="font-mono text-[10px] text-slate-400">
                Ảnh {activeIndex + 1} / {images.length}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
            >
              <span>Mở ảnh gốc</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <button
              type="button"
              onClick={() => setZoomStep((prev) => (((prev + 1) % 3) as 0 | 1 | 2))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              <span>{ZOOM_LABELS[zoomStep]}</span>
            </button>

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

        <div
          className="part2-scrollbar relative flex flex-1 items-center justify-center overflow-auto bg-[#070a10] p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <img
            src={src}
            alt={`${pageTitle} — hình ${activeIndex + 1}`}
            referrerPolicy="no-referrer"
            className={`rounded-lg border border-white/10 transition-all ${
              zoomStep === 0
                ? 'max-h-[75vh] max-w-full object-contain'
                : zoomStep === 1
                  ? 'w-[140%] max-w-none'
                  : 'w-[210%] max-w-none'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121722] px-3.5 py-2 sm:px-4">
          <p className="text-[11px] text-slate-400">
            Ảnh minh họa từ Smilegate KR GameGuide (CDN chính thức)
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
