import { useEffect, useRef, useState } from 'react';
import CharacterCard from '../components/CharacterCard';
import RecentEntries from '../components/RecentEntries';
import SearchBox from '../components/SearchBox';
import { checkNames, extractNamesFromImage } from '../lib/api';
import { getRosterUrl } from '../lib/classes';

const RECENT_KEY = 'lostark-recent-searches';

export default function Home() {
  const [mode, setMode] = useState('single');
  const [selected, setSelected] = useState(null);
  const [selectedElapsedMs, setSelectedElapsedMs] = useState(null);
  const [recent, setRecent] = useState([]);

  const [batchResult, setBatchResult] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [ocrNotice, setOcrNotice] = useState('');
  const batchController = useRef(null);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'));
    } catch {
      setRecent([]);
    }
  }, []);

  const select = (item, elapsedMs = null) => {
    setSelected(item);
    setSelectedElapsedMs(elapsedMs);
    setRecent((current) => {
      const next = [item, ...current.filter((entry) => entry.id !== item.id)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
      return next;
    });
  };

  const clearRecent = () => {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      /* storage may be unavailable */
    }
  };

  const selectFromFeed = (item) => {
    setMode('single');
    setSelected(item);
    setSelectedElapsedMs(null);
    if (window.scrollY > 200) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const runBatchCheck = (names) => {
    if (!names.length) return;
    batchController.current?.abort();
    const controller = new AbortController();
    batchController.current = controller;

    setOcrLoading(false);
    setBatchLoading(true);
    setBatchError('');
    setOcrNotice('');

    checkNames(names, controller.signal)
      .then((payload) => {
        if (!controller.signal.aborted) {
          setBatchResult(payload);
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError' && !controller.signal.aborted) {
          setBatchError(error.message || 'Không thể kiểm tra danh sách lúc này.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBatchLoading(false);
        }
      });
  };

  const runImageLobbyCheck = async (file, { onExtracted } = {}) => {
    if (!file) return;
    batchController.current?.abort();
    const controller = new AbortController();
    batchController.current = controller;

    setOcrLoading(true);
    setBatchLoading(false);
    setBatchError('');
    setOcrNotice('');

    try {
      const ocr = await extractNamesFromImage(file, controller.signal);
      if (controller.signal.aborted) return;

      if (!ocr.names.length) {
        setBatchError(
          'Không tìm thấy tên nhân vật nào trong ảnh. Hãy thử chụp rõ phần danh sách tổ đội hơn.',
        );
        return;
      }

      onExtracted?.(ocr.names);
      if (ocr.truncated) {
        setOcrNotice(
          `Phát hiện ${ocr.totalDetected} tên trong ảnh — đang kiểm tra ${ocr.names.length} tên đầu.`,
        );
      }

      setOcrLoading(false);
      setBatchLoading(true);

      const payload = await checkNames(ocr.names, controller.signal);
      if (!controller.signal.aborted) {
        setBatchResult(payload);
      }
    } catch (error) {
      if (error.name !== 'AbortError' && !controller.signal.aborted) {
        setBatchError(error.message || 'Không thể đọc ảnh lúc này.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setOcrLoading(false);
        setBatchLoading(false);
      }
    }
  };

  const batchItems = batchResult?.results || [];
  const batchCards = batchItems.filter(
    (item) => item.status !== 'clean' || item.itemLevel > 0 || item.classId,
  );
  const unlistedNoSnap = batchItems.filter(
    (item) => item.status === 'clean' && !item.itemLevel && !item.classId,
  );
  const counts = batchResult?.counts || { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 };

  return (
    <main className="min-h-screen px-4 pb-20 pt-24 sm:pt-28">
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <p className="mb-3 text-sm font-medium uppercase tracking-[0.25em] text-violet-400">
          LostArk Search
        </p>
        <h1 className="mb-3 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          Tìm kiếm & Kiểm tra Lobby
        </h1>
        <p className="mb-8 max-w-lg text-sm text-zinc-400 sm:text-base">
          Tra cứu Blacklist, Watchlist và Whitelist từ dữ liệu cộng đồng.
        </p>

        <SearchBox
          mode={mode}
          onModeChange={setMode}
          onSelect={select}
          onBatchCheck={runBatchCheck}
          onImageCheck={runImageLobbyCheck}
          batchLoading={batchLoading}
          ocrLoading={ocrLoading}
          batchError={batchError}
          ocrNotice={ocrNotice}
          onClearBatchError={() => {
            setBatchError('');
            setOcrNotice('');
          }}
          recentItems={recent}
          onClearRecent={clearRecent}
        />

        {mode === 'single' && selected && (
          <div className="mt-8 w-full">
            <CharacterCard key={selected.id} item={selected} elapsedMs={selectedElapsedMs} />
          </div>
        )}

        {mode === 'batch' && batchResult && (
          <div className="mt-8 w-full space-y-4 text-left">
            {/* Summary breakdown bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-zinc-200">
                  🔍 Đã kiểm tra {batchItems.length} tên
                </span>
                {counts.black > 0 && (
                  <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-300">
                    ⛔ {counts.black}
                  </span>
                )}
                {counts.watch > 0 && (
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                    ⚠️ {counts.watch}
                  </span>
                )}
                {counts.white > 0 && (
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                    ✅ {counts.white}
                  </span>
                )}
                {counts.trusted > 0 && (
                  <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-300">
                    🛡️ {counts.trusted}
                  </span>
                )}
                {counts.clean > 0 && (
                  <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-300">
                    ❓ {counts.clean} chưa có trong list
                  </span>
                )}
              </div>
              {batchResult.elapsedMs != null && (
                <span className="font-mono text-xs text-zinc-400">
                  ⏱ {(batchResult.elapsedMs / 1000).toFixed(2)}s
                </span>
              )}
            </div>

            {batchCards.map((item) => (
              <CharacterCard key={`${item.name}:${item.id}`} item={item} />
            ))}

            {unlistedNoSnap.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                <p className="mb-2.5 text-xs font-medium text-zinc-400">
                  ❓ Chưa có trong danh sách &amp; chưa có snapshot ({unlistedNoSnap.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {unlistedNoSnap.map((entry) => (
                    <a
                      key={entry.name}
                      href={getRosterUrl(entry.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-xs text-sky-400 hover:border-zinc-700 hover:underline"
                    >
                      {entry.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <RecentEntries
          selectedId={mode === 'single' ? selected?.id : null}
          onSelect={selectFromFeed}
        />
      </section>
    </main>
  );
}
