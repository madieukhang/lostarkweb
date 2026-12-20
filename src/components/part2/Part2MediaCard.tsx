import { ExternalLink, ImageOff, Play, X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Part2Media } from '@/data/part2Data';

interface Part2MediaCardProps {
  media: Part2Media;
  className?: string;
  aspectClass?: string;
}

export default function Part2MediaCard({
  media,
  className = '',
  aspectClass = 'aspect-video',
}: Part2MediaCardProps) {
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!zoomed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomed]);

  if (failed) {
    return (
      <div
        className={`part2-card flex items-center gap-3 rounded-2xl p-4 text-xs text-slate-400 ${className}`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
          <ImageOff className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-slate-200">{media.alt}</p>
          <p className="mt-0.5 text-slate-400">{media.caption}</p>
        </div>
        {media.href && (
          <a
            href={media.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
          >
            <span>Nguồn</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    );
  }

  return (
    <>
      <figure className={`part2-card group overflow-hidden rounded-2xl ${className}`}>
        <div className={`relative w-full overflow-hidden bg-[#0b0e14] ${aspectClass}`}>
          <img
            src={media.url}
            alt={media.alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0e14]/75 via-transparent to-transparent" />

          {media.isVideo && media.href ? (
            <a
              href={media.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Xem video ${media.alt}`}
              className="absolute inset-0 flex items-center justify-center"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/60 bg-black/65 text-amber-300 shadow-2xl backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-slate-950">
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label={`Phóng to ảnh ${media.alt}`}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-slate-200 opacity-90 backdrop-blur-sm transition hover:border-amber-400/50 hover:text-amber-300 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              <span>Phóng to</span>
            </button>
          )}

          {media.isVideo && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-600/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              <Play className="h-2.5 w-2.5 fill-current" />
              YouTube Trailer
            </span>
          )}
        </div>

        <figcaption className="flex items-start justify-between gap-3 border-t border-amber-500/15 px-3.5 py-2.5 text-xs text-slate-300">
          <span className="leading-relaxed">{media.caption}</span>
          {media.href && (
            <a
              href={media.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-amber-300 transition hover:text-amber-200"
            >
              <span>{media.isVideo ? 'Xem' : 'Maxroll'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </figcaption>
      </figure>

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={media.alt}
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Đóng ảnh"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-slate-200 transition hover:border-amber-400/60 hover:text-amber-300"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-6xl overflow-hidden rounded-2xl border border-amber-500/25 bg-[#0b0e14] shadow-2xl"
          >
            <img
              src={media.url}
              alt={media.alt}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto max-w-full object-contain"
            />
            <div className="border-t border-amber-500/15 px-4 py-2.5 text-center text-xs text-slate-300">
              {media.caption}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
