import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  FileText,
  Globe,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CharacterDetailModal from '../components/CharacterDetailModal';
import ClassIcon from '../components/ClassIcon';
import { checkNames, fetchCommunityStats } from '../lib/api';
import {
  STATUS_META,
  formatItemLevel,
  formatShortDate,
  getClassName,
  isSupportClass,
} from '../lib/classes';

const FILTER_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'black', label: '⛔' },
  { key: 'watch', label: '⚠️' },
  { key: 'white', label: '✅' },
];

const BAR_ACCENT = {
  all: 'bg-violet-500/80',
  black: 'bg-red-500/80',
  watch: 'bg-amber-400/80',
  white: 'bg-emerald-500/80',
};

function formatCount(value) {
  return (Number(value) || 0).toLocaleString('en-US');
}

export default function Stats({ onReportCharacter = null }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [raidTab, setRaidTab] = useState('all');
  const [classTab, setClassTab] = useState('all');
  const [activeMonthKey, setActiveMonthKey] = useState('');

  const [selectedRepeat, setSelectedRepeat] = useState(null);
  const [profileState, setProfileState] = useState({
    card: null,
    elapsedMs: null,
    loading: false,
    error: '',
  });
  const profileCacheRef = useRef(new Map());
  const profileControllerRef = useRef(null);

  useEffect(() => {
    return () => profileControllerRef.current?.abort();
  }, []);

  const closeProfileModal = () => {
    profileControllerRef.current?.abort();
    setSelectedRepeat(null);
    setProfileState({ card: null, elapsedMs: null, loading: false, error: '' });
  };

  const openProfileModal = async (item, { force = false } = {}) => {
    if (!item?.name) return;
    setSelectedRepeat(item);

    const cacheKey = item.name.trim().toLowerCase();
    if (!force && profileCacheRef.current.has(cacheKey)) {
      const cached = profileCacheRef.current.get(cacheKey);
      setProfileState({
        card: cached.card,
        elapsedMs: cached.elapsedMs,
        loading: false,
        error: '',
      });
      return;
    }

    profileControllerRef.current?.abort();
    const controller = new AbortController();
    profileControllerRef.current = controller;

    setProfileState({ card: null, elapsedMs: null, loading: true, error: '' });

    try {
      const payload = await checkNames([item.name], controller.signal);
      if (controller.signal.aborted) return;

      const card = payload.results?.[0] || null;
      if (!card) {
        setProfileState({
          card: null,
          elapsedMs: null,
          loading: false,
          error: 'Không tìm thấy hồ sơ chi tiết cho nhân vật này.',
        });
        return;
      }

      const cached = { card, elapsedMs: payload.elapsedMs ?? null };
      profileCacheRef.current.set(cacheKey, cached);
      setProfileState({
        card: cached.card,
        elapsedMs: cached.elapsedMs,
        loading: false,
        error: '',
      });
    } catch (err) {
      if (err.name !== 'AbortError' && !controller.signal.aborted) {
        setProfileState({
          card: null,
          elapsedMs: null,
          loading: false,
          error: err.message || 'Không thể tải hồ sơ chi tiết lúc này.',
        });
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchCommunityStats(controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setData(payload);
        if (Array.isArray(payload?.monthly) && payload.monthly.length > 0) {
          setActiveMonthKey(payload.monthly[payload.monthly.length - 1].month);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && !controller.signal.aborted) {
          setError(err.message || 'Không thể tải dữ liệu thống kê lúc này.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadTick]);

  const overview = data?.overview;
  const monthly = Array.isArray(data?.monthly) ? data.monthly : [];
  const maxMonthTotal = Math.max(1, ...monthly.map((m) => Number(m.total) || 0));
  const activeMonth =
    monthly.find((m) => m.month === activeMonthKey) || monthly[monthly.length - 1] || null;

  const raids = data?.raids?.[raidTab] || [];
  const maxRaidCount = Math.max(1, ...raids.map((r) => Number(r.count) || 0));
  const raidScopeTotal =
    raidTab === 'all'
      ? overview?.combined?.total || 0
      : overview?.[raidTab]?.total || 0;

  const topRepeats = Array.isArray(data?.topRepeats) ? data.topRepeats : [];
  const classes = data?.classes?.[classTab] || [];
  const maxClassCount = Math.max(1, ...classes.map((c) => Number(c.count) || 0));

  const worlds = Array.isArray(data?.worlds) ? data.worlds : [];
  const maxWorldCount = Math.max(1, ...worlds.map((w) => Number(w.total) || 0));

  return (
    <main className="min-h-screen px-4 pb-20 pt-24 sm:pt-28">
      <div className="mx-auto w-full max-w-5xl">
        {/* Header */}
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.25em] text-violet-400">
              LostArk Analytics
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
              Thống kê cộng đồng
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Tổng hợp dữ liệu Blacklist, Watchlist và Whitelist từ cộng đồng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data?.elapsedMs != null && (
              <span className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 font-mono text-xs text-zinc-400">
                ⏱ {(data.elapsedMs / 1000).toFixed(2)}s
              </span>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                profileCacheRef.current.clear();
                setReloadTick((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-violet-400' : ''}`} />
              <span>Làm mới</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Tra cứu</span>
            </Link>
          </div>
        </header>

        {/* Initial loading skeleton */}
        {loading && !data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4"
                >
                  <div className="h-3.5 w-24 rounded bg-zinc-800" />
                  <div className="mt-4 h-7 w-16 rounded bg-zinc-800" />
                  <div className="mt-3 h-3 w-32 rounded bg-zinc-800/70" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <div className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/75 lg:col-span-3" />
              <div className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/75 lg:col-span-2" />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/75" />
              <div className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/75" />
            </div>
          </div>
        )}

        {/* Error banner */}
        {error && !data && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="rounded-lg border border-red-400/40 bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-100 hover:bg-red-500/30"
            >
              Thử lại
            </button>
          </div>
        )}

        {data && overview && (
          <div className={`space-y-4 transition-opacity ${loading ? 'opacity-65' : ''}`}>
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Block 1: 4 KPI Cards */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Tổng quan số liệu">
              <div className="rounded-2xl border border-zinc-800 border-l-4 border-l-red-500 bg-zinc-900/90 p-4 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between text-xs font-medium text-red-300">
                  <span>⛔ Blacklist</span>
                  {overview.black.repeatCount > 0 && (
                    <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[11px]">
                      {overview.black.repeatCount} tái phạm
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white sm:text-3xl">
                  {formatCount(overview.black.total)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  +{formatCount(overview.black.added7d)} tuần · +{formatCount(overview.black.added30d)} tháng
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 border-l-4 border-l-amber-400 bg-zinc-900/90 p-4 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between text-xs font-medium text-amber-300">
                  <span>⚠️ Watchlist</span>
                  {overview.watch.repeatCount > 0 && (
                    <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[11px]">
                      {overview.watch.repeatCount} tái phạm
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white sm:text-3xl">
                  {formatCount(overview.watch.total)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  +{formatCount(overview.watch.added7d)} tuần · +{formatCount(overview.watch.added30d)} tháng
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 border-l-4 border-l-emerald-500 bg-zinc-900/90 p-4 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
                  <span>✅ Whitelist</span>
                  {overview.white.supportCount > 0 && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px]">
                      {overview.white.supportCount} SUP
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white sm:text-3xl">
                  {formatCount(overview.white.total)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  {overview.white.supportCount > 0
                    ? `${formatCount(overview.white.supportCount)} Support · +${formatCount(overview.white.added30d)} tháng`
                    : `+${formatCount(overview.white.added7d)} tuần · +${formatCount(overview.white.added30d)} tháng`}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 border-l-4 border-l-violet-500 bg-zinc-900/90 p-4 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between text-xs font-medium text-violet-300">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    Tổng lượt ghi nhận
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white sm:text-3xl">
                  {formatCount(overview.combined.totalNotes)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  {formatCount(overview.combined.total)} hồ sơ · {overview.combined.evidenceRate}% có bằng chứng
                </p>
              </div>
            </section>

            {/* Block 2 & 3: Monthly Trend + Top Raids */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              {/* Monthly stacked chart */}
              <section className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/85 p-5 shadow-lg shadow-black/20 lg:col-span-3">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <BarChart3 className="h-4 w-4 text-violet-400" />
                    <span>Xu hướng 6 tháng gần nhất</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-sm bg-red-500" />
                      Blacklist
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-sm bg-amber-400" />
                      Watchlist
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                      Whitelist
                    </span>
                  </div>
                </div>

                {monthly.length > 0 ? (
                  <>
                    <div className="mt-auto grid h-48 grid-cols-6 items-end gap-2.5 border-b border-zinc-800/80 pb-2 pt-6 sm:gap-4">
                      {monthly.map((bucket) => {
                        const isHovered = activeMonth?.month === bucket.month;
                        const totalHeightPct = bucket.total > 0
                          ? Math.max(8, Math.round((bucket.total / maxMonthTotal) * 100))
                          : 0;
                        const blackPct = bucket.total > 0 ? (bucket.black / bucket.total) * 100 : 0;
                        const watchPct = bucket.total > 0 ? (bucket.watch / bucket.total) * 100 : 0;
                        const whitePct = bucket.total > 0 ? Math.max(0, 100 - blackPct - watchPct) : 0;

                        return (
                          <button
                            key={bucket.month}
                            type="button"
                            onMouseEnter={() => setActiveMonthKey(bucket.month)}
                            onFocus={() => setActiveMonthKey(bucket.month)}
                            onClick={() => setActiveMonthKey(bucket.month)}
                            className="group flex h-full flex-col items-center justify-end focus:outline-none"
                          >
                            <span
                              className={`mb-1.5 font-mono text-[11px] transition ${
                                isHovered ? 'font-semibold text-white' : 'text-zinc-400'
                              }`}
                            >
                              {bucket.total}
                            </span>
                            <div className="flex h-full w-full max-w-[44px] items-end justify-center">
                              {bucket.total > 0 ? (
                                <div
                                  style={{ height: `${totalHeightPct}%` }}
                                  className={`flex w-full flex-col-reverse overflow-hidden rounded-t-lg border transition ${
                                    isHovered
                                      ? 'border-zinc-500 ring-2 ring-violet-500/30'
                                      : 'border-zinc-800/80'
                                  }`}
                                >
                                  {bucket.black > 0 && (
                                    <div style={{ height: `${blackPct}%` }} className="w-full bg-red-500/85" />
                                  )}
                                  {bucket.watch > 0 && (
                                    <div style={{ height: `${watchPct}%` }} className="w-full bg-amber-400/85" />
                                  )}
                                  {bucket.white > 0 && (
                                    <div style={{ height: `${whitePct}%` }} className="w-full bg-emerald-500/85" />
                                  )}
                                </div>
                              ) : (
                                <div className="h-1 w-full rounded bg-zinc-800/80" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 grid grid-cols-6 gap-2.5 text-center text-[11px] text-zinc-400 sm:gap-4">
                      {monthly.map((bucket) => (
                        <span
                          key={bucket.month}
                          className={
                            activeMonth?.month === bucket.month
                              ? 'font-medium text-violet-300'
                              : 'text-zinc-500'
                          }
                        >
                          {bucket.label}
                        </span>
                      ))}
                    </div>

                    {activeMonth && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-300">
                        <span className="font-medium text-zinc-200">Tháng {activeMonth.label}:</span>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                          <span className="text-red-300">⛔ {activeMonth.black}</span>
                          <span className="text-amber-300">⚠️ {activeMonth.watch}</span>
                          <span className="text-emerald-300">✅ {activeMonth.white}</span>
                          <span className="text-zinc-400">Tổng: {activeMonth.total}</span>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="py-12 text-center text-sm text-zinc-500">Chưa có dữ liệu theo tháng.</p>
                )}
              </section>

              {/* Top Raids */}
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900/85 p-5 shadow-lg shadow-black/20 lg:col-span-2">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Swords className="h-4 w-4 text-violet-400" />
                    <span>Top Raid</span>
                  </div>
                  <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950/80 p-0.5">
                    {FILTER_TABS.map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRaidTab(tab.key)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          raidTab === tab.key
                            ? 'bg-violet-600 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {raids.length > 0 ? (
                  <div className="space-y-3">
                    {raids.map((entry) => {
                      const barPct = Math.max(6, Math.round((entry.count / maxRaidCount) * 100));
                      const sharePct =
                        raidScopeTotal > 0 ? Math.round((entry.count / raidScopeTotal) * 100) : 0;

                      return (
                        <div key={entry.raid}>
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-zinc-200">{entry.raid}</span>
                            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                              <strong className="text-zinc-200">{entry.count}</strong>
                              {sharePct > 0 ? ` (${sharePct}%)` : ''}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800/90">
                            <div
                              style={{ width: `${barPct}%` }}
                              className={`h-full rounded-full transition-all ${BAR_ACCENT[raidTab]}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-zinc-500">Chưa có dữ liệu Raid.</p>
                )}
              </section>
            </div>

            {/* Block 4 & 5: Top Repeat Offenders + Class & World Distribution */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Top Repeats */}
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900/85 p-5 shadow-lg shadow-black/20">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    <span>Top tái phạm nhiều lần</span>
                  </div>
                  <span className="text-xs text-zinc-500">Bấm để xem nhanh</span>
                </div>

                {topRepeats.length > 0 ? (
                  <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/50">
                    {topRepeats.map((item, idx) => {
                      const meta = STATUS_META[item.status] || STATUS_META.black;
                      const ilvlText = formatItemLevel(item.itemLevel);
                      const latestAt = item.updatedAt || item.addedAt;

                      return (
                        <button
                          key={`${item.status}:${item.id}`}
                          type="button"
                          onClick={() => openProfileModal(item)}
                          className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-zinc-800/60"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="w-5 shrink-0 font-mono text-xs text-zinc-500">
                              #{idx + 1}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                              title={meta.label}
                            >
                              {meta.icon}
                            </span>
                            <ClassIcon classId={item.classId} size="sm" />
                            <span className="truncate text-sm font-medium text-sky-400">
                              {item.name}
                            </span>
                            {ilvlText && (
                              <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                                {ilvlText}
                              </code>
                            )}
                            {item.raid && (
                              <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                                {item.raid}
                              </code>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {latestAt && (
                              <span className="hidden text-[11px] text-zinc-500 sm:inline">
                                {formatShortDate(latestAt)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                              <FileText className="h-3 w-3" />
                              <span>{item.noteCount} ghi chú</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-zinc-500">
                    Chưa có hồ sơ nào có từ 2 ghi chú trở lên.
                  </p>
                )}
              </section>

              {/* Class & Server Distribution */}
              <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/85 p-5 shadow-lg shadow-black/20">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-100">Phân bố Class</span>
                    <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950/80 p-0.5">
                      {FILTER_TABS.map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setClassTab(tab.key)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                            classTab === tab.key
                              ? 'bg-violet-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {classes.length > 0 ? (
                    <div className="space-y-2.5">
                      {classes.slice(0, 8).map((entry) => {
                        const barPct = Math.max(6, Math.round((entry.count / maxClassCount) * 100));
                        const sup = isSupportClass(entry.classId);

                        return (
                          <div key={entry.classId} className="flex items-center gap-2.5 text-xs">
                            <ClassIcon classId={entry.classId} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate font-medium text-zinc-200">
                                    {getClassName(entry.classId)}
                                  </span>
                                  {sup && (
                                    <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] font-semibold text-emerald-300">
                                      SUP
                                    </span>
                                  )}
                                </div>
                                <span className="shrink-0 font-mono text-[11px] text-zinc-300">
                                  {entry.count}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90">
                                <div
                                  style={{ width: `${barPct}%` }}
                                  className={`h-full rounded-full transition-all ${BAR_ACCENT[classTab]}`}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-6 text-center text-sm text-zinc-500">
                      Chưa có dữ liệu Class từ Roster Snapshot.
                    </p>
                  )}
                </div>

                {/* Server distribution */}
                <div className="border-t border-zinc-800/80 pt-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Globe className="h-4 w-4 text-violet-400" />
                    <span>Phân bố Server</span>
                  </div>

                  {worlds.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {worlds.map((entry) => {
                        const barPct = Math.max(8, Math.round((entry.total / maxWorldCount) * 100));
                        return (
                          <div
                            key={entry.world}
                            className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium text-zinc-200">{entry.world}</span>
                              <span className="shrink-0 font-mono font-semibold text-zinc-200">
                                {entry.total}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                              <div
                                style={{ width: `${barPct}%` }}
                                className="h-full rounded-full bg-violet-500/80"
                              />
                            </div>
                            <div className="mt-1.5 flex items-center gap-2.5 font-mono text-[10px] text-zinc-400">
                              {entry.black > 0 && <span className="text-red-300">⛔ {entry.black}</span>}
                              {entry.watch > 0 && <span className="text-amber-300">⚠️ {entry.watch}</span>}
                              {entry.white > 0 && <span className="text-emerald-300">✅ {entry.white}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-4 text-center text-sm text-zinc-500">
                      Chưa có dữ liệu Server từ Roster Snapshot.
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
      <CharacterDetailModal
        target={selectedRepeat}
        profile={profileState.card}
        elapsedMs={profileState.elapsedMs}
        loading={profileState.loading}
        error={profileState.error}
        onRetry={() => selectedRepeat && openProfileModal(selectedRepeat, { force: true })}
        onClose={closeProfileModal}
        onReport={onReportCharacter}
      />
    </main>
  );
}
