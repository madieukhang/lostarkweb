import { AlertCircle, Clock, FileText, Image as ImageIcon, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchRecentEntries } from '../lib/api';
import { STATUS_META, formatItemLevel, formatShortDate } from '../lib/classes';
import ClassIcon from './ClassIcon';

const FEED_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'black', label: 'Blacklist', dotClass: 'bg-red-500' },
  { key: 'watch', label: 'Watchlist', dotClass: 'bg-amber-400' },
  { key: 'white', label: 'Whitelist', dotClass: 'bg-emerald-500' },
];

const FEED_LIMIT = 6;

export default function RecentEntries({ selectedId = null, onSelect }) {
  const [activeTab, setActiveTab] = useState('all');
  const [cache, setCache] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [previousItems, setPreviousItems] = useState([]);
  const [minHeight, setMinHeight] = useState(0);
  const containerRef = useRef(null);

  useEffect(() => {
    if (cache[activeTab]) {
      setLoading(false);
      setError('');
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchRecentEntries({ type: activeTab, limit: FEED_LIMIT }, controller.signal)
      .then((payload) => {
        if (!controller.signal.aborted) {
          setCache((prev) => ({ ...prev, [activeTab]: payload.results }));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && !controller.signal.aborted) {
          setError(err.message || 'Không thể tải danh sách mới cập nhật.');
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeTab, cache, reloadTick]);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    const currentHeight = containerRef.current?.offsetHeight || 0;
    if (currentHeight > 0) {
      setMinHeight((prev) => Math.max(prev, currentHeight));
    }
    if (Object.prototype.hasOwnProperty.call(cache, activeTab)) {
      setPreviousItems(cache[activeTab]);
    }
    setActiveTab(nextTab);
  };

  const handleTabKeyDown = (event) => {
    const idx = FEED_TABS.findIndex((t) => t.key === activeTab);
    if (idx < 0) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      handleTabChange(FEED_TABS[(idx + 1) % FEED_TABS.length].key);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      handleTabChange(FEED_TABS[(idx - 1 + FEED_TABS.length) % FEED_TABS.length].key);
    }
  };

  const hasTabData = Object.prototype.hasOwnProperty.call(cache, activeTab);
  const isFetching = loading || (!hasTabData && !error);
  const visibleItems = hasTabData ? cache[activeTab] : previousItems;
  const showInitialSkeleton = isFetching && visibleItems.length === 0;
  const showUpdatingState = isFetching && visibleItems.length > 0;

  return (
    <section className="mt-10 w-full text-left" aria-label="Mới cập nhật gần đây">
      {/* Header row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
          <Clock className="h-4 w-4 text-violet-400" />
          <span>Mới cập nhật gần đây</span>
          {showUpdatingState && (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-violet-400" />
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Lọc danh sách mới cập nhật"
          className="inline-flex flex-wrap items-center gap-0.5 rounded-full border border-white/10 bg-zinc-900/90 p-0.5"
        >
          {FEED_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => handleTabChange(tab.key)}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.dotClass && <span className={`h-2 w-2 rounded-full ${tab.dotClass}`} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Container */}
      <div
        ref={containerRef}
        style={{
          minHeight: minHeight ? `${minHeight}px` : undefined,
          overflowAnchor: 'none',
        }}
      >
        {showInitialSkeleton && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {Array.from({ length: FEED_LIMIT }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse space-y-2 rounded-xl border border-zinc-800 bg-[#111114] p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-36 rounded bg-zinc-800" />
                  <div className="h-3 w-14 rounded bg-zinc-800" />
                </div>
                <div className="h-3 w-5/6 rounded bg-zinc-800/70" />
              </div>
            ))}
          </div>
        )}

        {!isFetching && error && (
          <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="underline hover:text-red-200"
            >
              Thử lại
            </button>
          </div>
        )}

        {!isFetching && !error && visibleItems.length === 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 text-center text-sm text-zinc-400">
            Chưa có dữ liệu gần đây.
          </div>
        )}

        {visibleItems.length > 0 && (hasTabData || showUpdatingState) && (
          <div
            className={`grid gap-2.5 sm:grid-cols-2 transition-opacity ${
              showUpdatingState ? 'pointer-events-none opacity-55' : ''
            }`}
          >
            {visibleItems.map((item) => {
              const meta = STATUS_META[item.status] || STATUS_META.clean;
              const ilvlText = formatItemLevel(item.itemLevel);
              const altCount = Array.isArray(item.alts) ? item.alts.length : 0;
              const isSelected = selectedId && selectedId === item.id;
              const latestAt = item.updatedAt || item.addedAt;
              const hasMultipleNotes = (item.noteCount || 0) > 1;
              const isUpdated = Boolean(
                item.addedAt && item.updatedAt && item.updatedAt !== item.addedAt,
              );

              return (
                <button
                  key={`${item.status}:${item.id}`}
                  type="button"
                  onClick={() => onSelect(item)}
                  className={`flex flex-col justify-between gap-1.5 rounded-xl border border-zinc-800/90 border-l-2 ${meta.borderClass} p-3 text-left transition ${
                    isSelected
                      ? 'bg-zinc-800/90 ring-1 ring-violet-500/40'
                      : 'bg-[#111114] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                        title={meta.label}
                      />
                      <ClassIcon classId={item.classId} size="sm" />
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {item.name}
                      </span>
                      {ilvlText && (
                        <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-400">
                          {ilvlText}
                        </span>
                      )}
                    </div>

                    {latestAt && (
                      <span
                        className="shrink-0 font-mono text-[11px] text-zinc-500"
                        title={
                          isUpdated
                            ? `Cập nhật gần nhất (thêm lần đầu ${formatShortDate(item.addedAt)})`
                            : undefined
                        }
                      >
                        {formatShortDate(latestAt)}
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-1 text-xs text-zinc-400">
                    {item.reason || 'Chưa cập nhật lý do'}
                  </p>

                  {(item.raid || hasMultipleNotes || item.hasEvidence || altCount > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                      {item.raid && (
                        <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-zinc-300">
                          {item.raid}
                        </code>
                      )}
                      {hasMultipleNotes && (
                        <span
                          className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-300"
                          title={`Có ${item.noteCount} ghi chú lịch sử`}
                        >
                          <FileText className="h-3 w-3" />
                          <span>{item.noteCount}</span>
                        </span>
                      )}
                      {item.hasEvidence && (
                        <span
                          className="inline-flex items-center rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-300"
                          title="Có ảnh bằng chứng"
                        >
                          <ImageIcon className="h-3 w-3" />
                        </span>
                      )}
                      {altCount > 0 && (
                        <span className="ml-auto font-mono text-zinc-500">+{altCount} alts</span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
