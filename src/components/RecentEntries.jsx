import { AlertCircle, Clock, FileText, Image as ImageIcon, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchRecentEntries } from '../lib/api';
import { STATUS_META, formatItemLevel, formatShortDate } from '../lib/classes';
import ClassIcon from './ClassIcon';

const FEED_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'black', label: '⛔ Blacklist' },
  { key: 'watch', label: '⚠️ Watchlist' },
  { key: 'white', label: '✅ Whitelist' },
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

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1">
          {FEED_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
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
        className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/75 shadow-lg shadow-black/20"
      >
        {showInitialSkeleton && (
          <div className="divide-y divide-zinc-800/70">
            {Array.from({ length: FEED_LIMIT }).map((_, idx) => (
              <div key={idx} className="animate-pulse px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-48 rounded bg-zinc-800" />
                  <div className="h-3 w-20 rounded bg-zinc-800" />
                </div>
                <div className="mt-2 h-3 w-3/4 rounded bg-zinc-800/70" />
              </div>
            ))}
          </div>
        )}

        {!isFetching && error && (
          <div className="flex items-center gap-2 p-4 text-sm text-red-300">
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
          <div className="p-4 text-center text-sm text-zinc-400">Chưa có dữ liệu gần đây.</div>
        )}

        {visibleItems.length > 0 && (hasTabData || showUpdatingState) && (
          <div
            className={`divide-y divide-zinc-800/70 transition-opacity ${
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
                  className={`w-full border-l-2 ${meta.borderClass} px-4 py-3 text-left transition ${
                    isSelected ? 'bg-zinc-800/90' : 'hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        <span>{meta.icon}</span>
                        <span className="hidden sm:inline">{meta.label}</span>
                      </span>
                      <ClassIcon classId={item.classId} size="sm" />
                      <span className="truncate text-sm font-medium text-zinc-100">{item.name}</span>
                      {ilvlText && (
                        <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                          {ilvlText}
                        </code>
                      )}
                      {item.raid && (
                        <code className="rounded bg-zinc-950/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                          {item.raid}
                        </code>
                      )}
                      {hasMultipleNotes && (
                        <span
                          className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300"
                          title={`Có ${item.noteCount} ghi chú lịch sử`}
                        >
                          <FileText className="h-3 w-3" />
                          <span>{item.noteCount}</span>
                        </span>
                      )}
                      {item.hasEvidence && (
                        <span
                          className="inline-flex items-center rounded bg-violet-500/15 px-1.5 py-0.5 text-[11px] text-violet-300"
                          title="Có ảnh bằng chứng"
                        >
                          <ImageIcon className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    {latestAt && (
                      <span
                        className="shrink-0 text-xs text-zinc-500"
                        title={isUpdated ? `Cập nhật gần nhất (thêm lần đầu ${formatShortDate(item.addedAt)})` : undefined}
                      >
                        {formatShortDate(latestAt)}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2 pl-1">
                    <p className="line-clamp-1 text-xs text-zinc-400">
                      {item.reason || 'Chưa cập nhật lý do'}
                    </p>
                    {altCount > 0 && (
                      <span className="shrink-0 rounded bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-400">
                        +{altCount} alts
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
