import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flag,
  HelpCircle,
  LayoutGrid,
  LayoutList,
  Link2,
  Plus,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import CharacterCard from '../components/CharacterCard';
import ClassIcon from '../components/ClassIcon';
import RecentEntries from '../components/RecentEntries';
import SearchBox from '../components/SearchBox';
import { checkNames, extractNamesFromImage, parseNameList } from '../lib/api';
import {
  STATUS_META,
  formatCombatScore,
  formatItemLevel,
  getClassName,
  getRosterUrl,
  isSupportClass,
} from '../lib/classes';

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
  const [alertsCopied, setAlertsCopied] = useState(false);
  const [lastCheckedNames, setLastCheckedNames] = useState([]);
  const [syncedBatch, setSyncedBatch] = useState({ key: 0, text: '' });
  const [lobbyStatusFilter, setLobbyStatusFilter] = useState('all');
  const [lobbyViewMode, setLobbyViewMode] = useState('compact');
  const [expandedLobbyKeys, setExpandedLobbyKeys] = useState(() => new Set());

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
    setLobbyStatusFilter('all');
    setExpandedLobbyKeys(new Set());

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
      setLobbyStatusFilter('all');
      setExpandedLobbyKeys(new Set());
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

  const visibleBatchCards =
    lobbyStatusFilter === 'all'
      ? batchCards
      : batchCards.filter((item) => item.status === lobbyStatusFilter);
  const showUnlistedSection =
    (lobbyStatusFilter === 'all' || lobbyStatusFilter === 'clean') && unlistedNoSnap.length > 0;

  const toggleLobbyExpanded = (key) => {
    setExpandedLobbyKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const verdictChips = [
    { key: 'all', label: `Tất cả ${batchItems.length}`, dotClass: null, count: batchItems.length },
    { key: 'black', label: `Blacklist ${counts.black}`, dotClass: STATUS_META.black.dotClass, count: counts.black },
    { key: 'watch', label: `Watchlist ${counts.watch}`, dotClass: STATUS_META.watch.dotClass, count: counts.watch },
    { key: 'white', label: `Whitelist ${counts.white}`, dotClass: STATUS_META.white.dotClass, count: counts.white },
    { key: 'trusted', label: `Trusted ${counts.trusted}`, dotClass: STATUS_META.trusted.dotClass, count: counts.trusted },
    { key: 'clean', label: `Chưa có ${counts.clean}`, dotClass: STATUS_META.clean.dotClass, count: counts.clean },
  ].filter((chip) => chip.key === 'all' || chip.count > 0);

  const flaggedBatchItems = batchItems.filter(
    (item) => item.status === 'black' || item.status === 'watch',
  );

  const handleCopyLobbyAlerts = async () => {
    if (flaggedBatchItems.length === 0) return;
    const lines = flaggedBatchItems.map((item) => {
      const label = item.status === 'black' ? 'Blacklist' : 'Watchlist';
      const ilvl = formatItemLevel(item.itemLevel);
      const primary = Array.isArray(item.lists) ? item.lists[0] : null;
      const raid = primary?.raid || item.raid || '';
      const reason = primary?.reason || item.reason || '';
      return `[${label}] ${item.name}${ilvl ? ` (${ilvl})` : ''}${raid ? ` · ${raid}` : ''}${reason ? ` — ${reason}` : ''}`;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setAlertsCopied(true);
      window.setTimeout(() => setAlertsCopied(false), 1500);
    } catch {
      // clipboard permission may be unavailable
    }
  };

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
    <main className="public-hero-spotlight min-h-screen px-4 pb-20 pt-24 sm:pt-28">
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
          <div
            aria-busy="true"
            aria-label="Đang tải hồ sơ nhân vật"
            className="mt-8 w-full animate-pulse rounded-2xl border border-zinc-800 border-l-4 border-l-zinc-700 bg-[#111114] p-5 text-left"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-6 w-6 rounded-md bg-zinc-800" />
                <div className="h-5 w-36 rounded bg-zinc-800" />
                <div className="h-5 w-20 rounded-full bg-zinc-800" />
              </div>
              <div className="flex gap-1.5">
                <div className="h-7 w-16 rounded-lg bg-zinc-800" />
                <div className="h-7 w-16 rounded-lg bg-zinc-800" />
              </div>
            </div>
            <div className="mt-3 h-3.5 w-52 rounded bg-zinc-800/80" />
            <div className="mt-4 h-12 w-full rounded-xl bg-zinc-900/90" />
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

        {mode === 'batch' && (batchLoading || ocrLoading) && !batchResult && (
          <div aria-busy="true" aria-label="Đang kiểm tra danh sách Lobby" className="mt-8 w-full space-y-4">
            <div className="h-12 animate-pulse rounded-2xl border border-zinc-800 bg-[#111114]" />
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse space-y-2.5 rounded-2xl border border-zinc-800 border-l-4 border-l-zinc-700 bg-[#111114] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-md bg-zinc-800" />
                      <div className="h-4 w-28 rounded bg-zinc-800" />
                    </div>
                    <div className="h-6 w-16 rounded-lg bg-zinc-800" />
                  </div>
                  <div className="h-7 w-full rounded-lg bg-zinc-900/90" />
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'batch' && batchResult && (
          <div className="mt-8 w-full space-y-4 text-left">
            {/* Interactive Verdict Filter Bar + View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/95 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Lọc kết quả Lobby">
                {verdictChips.map((chip) => {
                  const active = lobbyStatusFilter === chip.key;
                  const meta = STATUS_META[chip.key];
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        setLobbyStatusFilter((prev) =>
                          prev === chip.key && chip.key !== 'all' ? 'all' : chip.key,
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        chip.key === 'all'
                          ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                          : meta.badgeClass
                      } ${active ? 'ring-2 ring-violet-500/70' : 'opacity-80 hover:opacity-100'}`}
                    >
                      {chip.dotClass && <span className={`h-2 w-2 rounded-full ${chip.dotClass}`} />}
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {batchCards.length > 0 && (
                  <div
                    role="radiogroup"
                    aria-label="Kiểu hiển thị kết quả Lobby"
                    className="inline-flex rounded-full border border-zinc-800 bg-zinc-950 p-0.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={lobbyViewMode === 'compact'}
                      onClick={() => setLobbyViewMode('compact')}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        lobbyViewMode === 'compact'
                          ? 'bg-violet-600 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <LayoutGrid className="h-3 w-3" />
                      <span>Compact</span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={lobbyViewMode === 'full'}
                      onClick={() => setLobbyViewMode('full')}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        lobbyViewMode === 'full'
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <LayoutList className="h-3 w-3" />
                      <span>Đầy đủ</span>
                    </button>
                  </div>
                )}

                {flaggedBatchItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyLobbyAlerts}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
                    title="Copy tóm tắt thành viên Blacklist/Watchlist để dán Discord"
                  >
                    {alertsCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {alertsCopied ? 'Đã chép' : `Copy cảnh báo (${flaggedBatchItems.length})`}
                    </span>
                  </button>
                )}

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
                  <span className="font-mono text-xs tabular-nums text-zinc-400">
                    {(batchResult.elapsedMs / 1000).toFixed(2)}s
                  </span>
                )}
              </div>
            </div>

            {visibleBatchCards.length > 0 &&
              (lobbyViewMode === 'compact' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {visibleBatchCards.map((item) => {
                    const cardKey = `${item.name}:${item.id}`;
                    const expanded = expandedLobbyKeys.has(cardKey);
                    if (expanded) {
                      return (
                        <div key={cardKey} className="space-y-2 sm:col-span-2">
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => toggleLobbyExpanded(cardKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:text-white"
                            >
                              <span>Thu gọn thẻ</span>
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <CharacterCard item={item} onReport={onReportCharacter} />
                        </div>
                      );
                    }

                    const meta = STATUS_META[item.status] || STATUS_META.clean;
                    const ilvlText = formatItemLevel(item.itemLevel);
                    const cpText = formatCombatScore(item.combatScore);
                    const support = isSupportClass(item.classId);
                    const primaryList = Array.isArray(item.lists) ? item.lists[0] : null;
                    const primaryReason =
                      primaryList?.reason ||
                      (item.status === 'clean'
                        ? 'Chưa có ghi nhận trong danh sách cộng đồng.'
                        : 'Chưa cập nhật lý do');

                    return (
                      <article
                        key={cardKey}
                        className={`flex flex-col justify-between gap-2.5 rounded-2xl border border-zinc-800 border-l-4 ${meta.borderClass} bg-[#111114] p-3.5 shadow-sm transition hover:border-zinc-700`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ClassIcon classId={item.classId} size="md" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <a
                                  href={getRosterUrl(item.name)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 truncate text-sm font-semibold text-sky-400 hover:underline"
                                  title={getClassName(item.classId) || item.name}
                                >
                                  <span className="truncate">{item.name}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                                </a>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                                  <span>{item.status === 'clean' ? 'Sạch' : meta.label}</span>
                                </span>
                              </div>

                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] tabular-nums text-zinc-400">
                                {ilvlText && <span className="text-zinc-200">{ilvlText}</span>}
                                {cpText && (
                                  <>
                                    {ilvlText && <span className="text-zinc-700">·</span>}
                                    <span>{cpText}</span>
                                  </>
                                )}
                                {support && (
                                  <>
                                    <span className="text-zinc-700">·</span>
                                    <span className="font-semibold text-emerald-300">SUP</span>
                                  </>
                                )}
                                {item.world && (
                                  <>
                                    <span className="text-zinc-700">·</span>
                                    <span>{item.world}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleLobbyExpanded(cardKey)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                          >
                            <span>Chi tiết</span>
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>

                        <p
                          className={`line-clamp-1 rounded-lg border px-2.5 py-1.5 text-xs text-zinc-200 ${meta.reasonBoxClass}`}
                        >
                          {primaryReason}
                        </p>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleBatchCards.map((item) => (
                    <CharacterCard
                      key={`${item.name}:${item.id}`}
                      item={item}
                      onReport={onReportCharacter}
                    />
                  ))}
                </div>
              ))}

            {showUnlistedSection && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                    <HelpCircle className="h-3.5 w-3.5 text-zinc-500" />
                    <span>Chưa có trong danh sách &amp; chưa có snapshot ({unlistedNoSnap.length})</span>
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
