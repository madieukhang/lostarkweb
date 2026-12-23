import { ChevronLeft, ChevronRight, Languages, X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PATCH_NOTES_CAPS_VI } from '@/data/patchNotesData';
import type { PatchNotesBalanceData } from '@/data/patchNotesTypes';
import { lockBodyScroll } from '@/lib/scrollLock';
import PatchNotesOverlaySvg from './PatchNotesOverlaySvg';

interface PatchNotesLightboxProps {
  activeIndex: number | null;
  visibleIndices: number[];
  balanceData: PatchNotesBalanceData;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

const ZOOM_SCALES = [1, 1.5, 2.5] as const;
const ZOOM_LABELS = ['Zoom +', 'Zoom ++', 'Vừa khung'] as const;

export default function PatchNotesLightbox({
  activeIndex,
  visibleIndices,
  balanceData,
  onChangeIndex,
  onClose,
}: PatchNotesLightboxProps) {
  const [zoomStep, setZoomStep] = useState<0 | 1 | 2>(0);
  const [showOriginal, setShowOriginal] = useState(false);

  // Reset zoom and language mode whenever opened or navigated to a new image
  useEffect(() => {
    setZoomStep(0);
    setShowOriginal(false);
  }, [activeIndex]);

  // Lock body scroll while lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;
    return lockBodyScroll();
  }, [activeIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && visibleIndices.length > 1) {
        const pos = visibleIndices.indexOf(activeIndex);
        const next = visibleIndices[(pos + 1 + visibleIndices.length) % visibleIndices.length];
        onChangeIndex(next);
      } else if (e.key === 'ArrowLeft' && visibleIndices.length > 1) {
        const pos = visibleIndices.indexOf(activeIndex);
        const prev = visibleIndices[(pos - 1 + visibleIndices.length) % visibleIndices.length];
        onChangeIndex(prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, visibleIndices, onChangeIndex, onClose]);

  if (activeIndex === null) return null;

  const dims = balanceData.dims[activeIndex] ?? [800, 450];
  const [imgW, imgH] = dims;
  const boxes = balanceData.ov[activeIndex] ?? [];
  const bannerUrl = balanceData.banners[String(activeIndex)];
  const rawUrl = `/patch-notes/img-${activeIndex}.webp`;
  const hasTranslation = boxes.length > 0 || Boolean(bannerUrl);
  const displaySrc = !showOriginal && bannerUrl ? bannerUrl : rawUrl;
  const caption =
    PATCH_NOTES_CAPS_VI[activeIndex] ||
    balanceData.capsEn[activeIndex] ||
    `Ảnh minh họa #${activeIndex}`;

  const pos = visibleIndices.indexOf(activeIndex);
  const canNavigate = visibleIndices.length > 1;

  const stepImage = (delta: number) => {
    if (!canNavigate) return;
    const basePos = pos === -1 ? 0 : pos;
    const nextIdx =
      visibleIndices[(basePos + delta + visibleIndices.length) % visibleIndices.length];
    onChangeIndex(nextIdx);
  };

  const hintText =
    showOriginal || !hasTranslation
      ? 'Ảnh KR gốc'
      : bannerUrl
        ? 'Banner tiếng Anh dựng lại • Bấm nút đổi để đối chiếu ảnh KR gốc.'
        : 'Lớp dịch tiếng Anh (overlay) • Chữ nhỏ và một số tên riêng vẫn giữ tiếng Hàn.';

  const scale = ZOOM_SCALES[zoomStep];
  const frameStyle =
    zoomStep === 0
      ? {
          width: `min(100%, ${Math.round((72 * imgW) / Math.max(1, imgH))}vh, ${imgW * 1.4}px)`,
        }
      : {
          width: `${Math.round(imgW * scale)}px`,
        };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-emerald-500/25 bg-[#0d111a] shadow-2xl">
        {/* Header toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121722] px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white sm:text-sm">{caption}</p>
            {canNavigate && pos !== -1 && (
              <p className="font-mono text-[10px] text-slate-400">
                {pos + 1} / {visibleIndices.length} • {imgW}×{imgH}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasTranslation && (
              <button
                type="button"
                onClick={() => setShowOriginal((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{showOriginal ? 'Xem bản dịch EN' : 'Xem ảnh KR gốc'}</span>
              </button>
            )}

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

        {/* Image viewport */}
        <div
          className="part2-scrollbar relative flex flex-1 items-center justify-center overflow-auto bg-[#070a10] p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="relative mx-auto shrink-0" style={frameStyle}>
            <img
              src={displaySrc}
              alt={caption}
              width={imgW}
              height={imgH}
              className="block h-auto w-full rounded-lg border border-white/10"
            />
            {!showOriginal && boxes.length > 0 && (
              <PatchNotesOverlaySvg dims={dims} boxes={boxes} />
            )}
          </div>
        </div>

        {/* Footer nav + hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121722] px-3.5 py-2 sm:px-4">
          <p className="text-[11px] text-slate-400">{hintText}</p>
          {canNavigate && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepImage(-1)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400/45 hover:text-emerald-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                onClick={() => stepImage(1)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400/45 hover:text-emerald-200"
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
