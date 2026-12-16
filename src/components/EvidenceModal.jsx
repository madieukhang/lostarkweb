import { AlertCircle, ExternalLink, LoaderCircle, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STATUS_META } from '../lib/classes';
import { lockBodyScroll } from '../lib/scrollLock';

export default function EvidenceModal({ evidence, onClose }) {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const url = evidence?.url || '';

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    setZoomed(false);
  }, [url]);

  useEffect(() => {
    if (!evidence) return undefined;

    const unlockScroll = lockBodyScroll();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unlockScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [evidence, onClose]);

  if (!evidence) return null;

  const meta = STATUS_META[evidence.status] || STATUS_META.black;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh bằng chứng của ${evidence.name}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#0d0d10] shadow-2xl">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
              <span>{meta.label}</span>
            </span>
            <span className="truncate font-semibold text-white">{evidence.name}</span>
            {evidence.raid && (
              <code className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-xs text-zinc-200">
                {evidence.raid}
              </code>
            )}
            {evidence.reason && (
              <span className="line-clamp-1 text-xs italic text-zinc-400">· {evidence.reason}</span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!failed && (
              <button
                type="button"
                onClick={() => setZoomed((value) => !value)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                title={zoomed ? 'Thu nhỏ vừa khung' : 'Phóng to kích thước gốc'}
              >
                {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{zoomed ? 'Thu nhỏ' : 'Phóng to'}</span>
              </button>
            )}
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              title="Mở ảnh ở tab mới"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mở tab mới</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              title="Đóng (Esc)"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Esc</span>
            </button>
          </div>
        </div>

        {/* Image viewport */}
        <div
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          className={`relative flex min-h-[240px] flex-1 items-center justify-center bg-zinc-950 p-3 sm:p-4 ${
            zoomed ? 'max-h-[82vh] max-w-[94vw] items-start justify-start overflow-auto' : 'overflow-hidden'
          }`}
        >
          {loading && !failed && (
            <div className="flex flex-col items-center gap-2 py-12 text-xs text-zinc-400">
              <LoaderCircle className="h-6 w-6 animate-spin text-violet-400" />
              <span>Đang tải ảnh bằng chứng...</span>
            </div>
          )}

          {failed ? (
            <div className="flex flex-col items-center gap-2 py-12 text-sm text-red-300">
              <AlertCircle className="h-6 w-6" />
              <span>Không thể tải ảnh bằng chứng lúc này.</span>
            </div>
          ) : (
            <img
              src={url}
              alt={`Bằng chứng của ${evidence.name}`}
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setFailed(true);
              }}
              onClick={() => setZoomed((value) => !value)}
              className={`${loading ? 'hidden' : 'block'} select-none rounded-lg ${
                zoomed
                  ? 'max-h-none max-w-none cursor-zoom-out'
                  : 'max-h-[78vh] max-w-[90vw] cursor-zoom-in object-contain'
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
