import { Check, Flag, Link2, LoaderCircle, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import CharacterCard from '../components/CharacterCard';
import RecentEntries from '../components/RecentEntries';
import SearchBox from '../components/SearchBox';
import { checkNames, extractNamesFromImage, parseNameList } from '../lib/api';
import { getRosterUrl } from '../lib/classes';

const RECENT_KEY = 'lostark-recent-searches';

export default function Home({ onReportCharacter = null }) {
  const navigate = useNavigate();
  const { name: routeCharName } = useParams();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState('single');
  const [selected, setSelected] = useState(null);
  const [selectedElapsedMs, setSelectedElapsedMs] = useState(null);
  const [singleUrlLoading, setSingleUrlLoading] = useState(false);
  const [singleUrlError, setSingleUrlError] = useState('');
  const [recent, setRecent] = useState([]);

  const [batchResult, setBatchResult] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [ocrNotice, setOcrNotice] = useState('');
  const [lobbyLinkCopied, setLobbyLinkCopied] = useState(false);
  const [lastCheckedNames, setLastCheckedNames] = useState([]);
  const [syncedBatch, setSyncedBatch] = useState({ key: 0, text: '' });

  const batchController = useRef(null);
  const singleUrlController = useRef(null);
  const lastSyncedParamRef = useRef('');

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'));
    } catch {
      setRecent([]);
    }
  }, []);

  useEffect(() => {
    return () => singleUrlController.current?.abort();
  }, []);

  const syncQueryParam = (nextParams) => {
    if (nextParams.lobby) {
      lastSyncedParamRef.current = `lobby:${nextParams.lobby}`;
      navigate(`/?lobby=${encodeURIComponent(nextParams.lobby)}`, { replace: true });
    } else if (nextParams.q) {
      lastSyncedParamRef.current = `q:${nextParams.q}`;
      navigate(`/c/${encodeURIComponent(nextParams.q)}`, { replace: true });
    } else {
      lastSyncedParamRef.current = '';
      navigate('/', { replace: true });
    }
  };

  const select = (item, elapsedMs = null) => {
    singleUrlController.current?.abort();
    setSingleUrlLoading(false);
    setSingleUrlError('');
    setSelected(item);
    setSelectedElapsedMs(elapsedMs);
    syncQueryParam({ q: item.name });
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
    singleUrlController.current?.abort();
    setSingleUrlLoading(false);
    setSingleUrlError('');
    setMode('single');
    setSelected(item);
    setSelectedElapsedMs(null);
    syncQueryParam({ q: item.name });
    if (window.scrollY > 200) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const runBatchCheck = (names, { syncUrl = true } = {}) => {
    if (!names.length) return;
    batchController.current?.abort();
    const controller = new AbortController();
    batchController.current = controller;

    setOcrLoading(false);
    setBatchLoading(true);
    setBatchError('');
    setOcrNotice('');
    setLastCheckedNames(names);

    if (syncUrl) {
      syncQueryParam({ lobby: names.join(',') });
    }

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
      setLastCheckedNames(ocr.names);
      syncQueryParam({ lobby: ocr.names.join(',') });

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

  useEffect(() => {
    const routeName = String(routeCharName || '').trim();
    const qParam = routeName || (searchParams.get('q') || '').trim();
    const lobbyParam = (searchParams.get('lobby') || '').trim();
    const paramKey = lobbyParam ? `lobby:${lobbyParam}` : qParam ? `q:${qParam}` : '';

    if (paramKey === lastSyncedParamRef.current) return;
    lastSyncedParamRef.current = paramKey;

    if (lobbyParam) {
      const names = parseNameList(lobbyParam);
      if (names.length > 0) {
        setMode('batch');
        setSyncedBatch((prev) => ({ key: prev.key + 1, text: names.join('\n') }));
        runBatchCheck(names, { syncUrl: false });
      }
      return;
    }

    if (qParam) {
      setMode('single');
      singleUrlController.current?.abort();
      const controller = new AbortController();
      singleUrlController.current = controller;
      setSingleUrlLoading(true);
      setSingleUrlError('');

      checkNames([qParam], controller.signal)
        .then((payload) => {
          if (controller.signal.aborted) return;
          const card = payload.results?.[0] || null;
          setSelected(card);
          setSelectedElapsedMs(payload.elapsedMs);
        })
        .catch((error) => {
          if (error.name !== 'AbortError' && !controller.signal.aborted) {
            setSingleUrlError(error.message || 'Không thể tải thông tin nhân vật từ liên kết.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSingleUrlLoading(false);
          }
        });
      return;
    }

    singleUrlController.current?.abort();
    setSelected(null);
    setSelectedElapsedMs(null);
    setSingleUrlLoading(false);
    setSingleUrlError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, routeCharName]);

  const batchItems = batchResult?.results || [];
  const batchCards = batchItems.filter(
    (item) => item.status !== 'clean' || item.itemLevel > 0 || item.classId,
  );
  const unlistedNoSnap = batchItems.filter(
    (item) => item.status === 'clean' && !item.itemLevel && !item.classId,
  );
  const counts = batchResult?.counts || { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 };

  const handleCopyLobbyLink = async () => {
    const namesToShare = lastCheckedNames.length > 0
      ? lastCheckedNames
      : batchItems.map((entry) => entry.name).filter(Boolean);
    if (namesToShare.length === 0) return;

    try {
      const url = new URL(window.location.href);
      url.pathname = '/';
      url.search = '';
      url.searchParams.set('lobby', namesToShare.join(','));
      await navigator.clipboard.writeText(url.toString());
      setLobbyLinkCopied(true);
      window.setTimeout(() => setLobbyLinkCopied(false), 1500);
    } catch {
      // clipboard permission may be unavailable
    }
  };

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
          onBatchCheck={(names) => runBatchCheck(names, { syncUrl: true })}
          onImageCheck={runImageLobbyCheck}
          batchLoading={batchLoading}
          ocrLoading={ocrLoading}
          batchError={batchError}
          ocrNotice={ocrNotice}
          onClearBatchError={() => {
            setBatchError('');
            setOcrNotice('');
          }}
          syncedBatchText={syncedBatch.text}
          syncedBatchKey={syncedBatch.key}
          recentItems={recent}
          onClearRecent={clearRecent}
        />

        {mode === 'single' && singleUrlLoading && (
          <div className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-6 text-sm text-zinc-300">
            <LoaderCircle className="h-4 w-4 animate-spin text-violet-400" />
            <span>Đang tải hồ sơ từ liên kết...</span>
          </div>
        )}

        {mode === 'single' && !singleUrlLoading && singleUrlError && (
          <div className="mt-8 w-full rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-4 text-sm text-red-300">
            {singleUrlError}
          </div>
        )}

        {mode === 'single' && !singleUrlLoading && selected && (
          <div className="mt-8 w-full">
            <CharacterCard
              key={selected.id}
              item={selected}
              elapsedMs={selectedElapsedMs}
              onReport={onReportCharacter}
            />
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
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyLobbyLink}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                  title="Sao chép liên kết kết quả Lobby"
                >
                  {lobbyLinkCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{lobbyLinkCopied ? 'Đã chép' : 'Chia sẻ'}</span>
                </button>
                {batchResult.elapsedMs != null && (
                  <span className="font-mono text-xs text-zinc-400">
                    ⏱ {(batchResult.elapsedMs / 1000).toFixed(2)}s
                  </span>
                )}
              </div>
            </div>

            {batchCards.map((item) => (
              <CharacterCard
                key={`${item.name}:${item.id}`}
                item={item}
                onReport={onReportCharacter}
              />
            ))}

            {unlistedNoSnap.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-400">
                    ❓ Chưa có trong danh sách &amp; chưa có snapshot ({unlistedNoSnap.length})
                  </p>
                  {onReportCharacter && unlistedNoSnap.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        onReportCharacter(
                          unlistedNoSnap.map((entry) => entry.name).join(', '),
                          'black',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-300 transition hover:border-violet-400/50 hover:bg-violet-500/20"
                      title="Báo cáo tất cả tên chưa có trong danh sách"
                    >
                      <Flag className="h-3 w-3" />
                      <span>Report nhóm ({unlistedNoSnap.length})</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {unlistedNoSnap.map((entry) => (
                    <div
                      key={entry.name}
                      className="inline-flex items-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/70 text-xs"
                    >
                      <a
                        href={getRosterUrl(entry.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 text-sky-400 hover:bg-zinc-900 hover:underline"
                      >
                        {entry.name}
                      </a>
                      {onReportCharacter && (
                        <button
                          type="button"
                          onClick={() => onReportCharacter(entry.name, 'black')}
                          aria-label={`Báo cáo ${entry.name}`}
                          title={`Báo cáo ${entry.name}`}
                          className="border-l border-zinc-800 px-1.5 py-1 text-zinc-400 transition hover:bg-violet-500/20 hover:text-violet-300"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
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
