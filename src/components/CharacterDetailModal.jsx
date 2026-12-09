import { AlertCircle, ExternalLink, LoaderCircle, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import CharacterCard from './CharacterCard';

export default function CharacterDetailModal({
  target,
  profile,
  elapsedMs = null,
  loading = false,
  error = '',
  onRetry,
  onClose,
  onReport = null,
}) {
  useEffect(() => {
    if (!target) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (document.querySelectorAll('[role="dialog"]').length > 1) return;
      event.preventDefault();
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [target, onClose]);

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hồ sơ chi tiết của ${target.name}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-white sm:text-base">
              Hồ sơ chi tiết · <span className="text-sky-400">{target.name}</span>
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to={`/?q=${encodeURIComponent(target.name)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              title="Mở ở trang tra cứu chính"
            >
              <span>Mở trang tra cứu</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng popup hồ sơ"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5">
          {loading && (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-900/80 px-4 py-12 text-sm text-zinc-300">
              <LoaderCircle className="h-5 w-5 animate-spin text-violet-400" />
              <span>Đang tải hồ sơ đầy đủ...</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-lg border border-red-400/40 bg-red-500/20 px-3 py-1 text-xs font-medium text-red-100 hover:bg-red-500/30"
                >
                  Thử lại
                </button>
              )}
            </div>
          )}

          {!loading && !error && profile && (
            <CharacterCard
              key={profile.id}
              item={profile}
              elapsedMs={elapsedMs}
              onReport={onReport}
              defaultNotesOpen
            />
          )}
        </div>
      </div>
    </div>
  );
}
