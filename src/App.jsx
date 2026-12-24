import { BarChart3, Home as HomeIcon, SearchX } from 'lucide-react';
import { Suspense, lazy } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './components/PublicLayout';
import Home from './pages/Home';
import Stats from './pages/Stats';

const AdminApp = lazy(() => import('./admin/AdminApp'));
const Part2Guide = lazy(() => import('./pages/Part2Guide'));
const TransitionGuide = lazy(() => import('./pages/TransitionGuide'));
const PatchNotesGuide = lazy(() => import('./pages/PatchNotesGuide'));
const GameGuide = lazy(() => import('./pages/GameGuide'));

function NotFound() {
  return (
    <main className="public-hero-spotlight flex min-h-screen items-center justify-center px-4 pb-16 pt-24 text-center">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#111114] p-8 shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
          <SearchX className="h-6 w-6" />
        </div>
        <h1 className="font-mono text-4xl font-bold tabular-nums text-white">404</h1>
        <p className="mt-2 text-base font-medium text-zinc-200">Trang không tồn tại.</p>
        <p className="mt-1 text-xs text-zinc-400">
          Liên kết bạn mở có thể đã bị đổi hoặc không đúng địa chỉ.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-500"
          >
            <HomeIcon className="h-3.5 w-3.5" />
            <span>Về trang tra cứu</span>
          </Link>
          <Link
            to="/stats"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Xem thống kê</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

function AdminFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-sm text-zinc-400">
      Đang tải Admin Dashboard...
    </div>
  );
}

function Part2Fallback() {
  return (
    <div className="part2-root flex min-h-screen items-center justify-center pt-16 text-sm text-amber-200">
      Đang tải hướng dẫn Lost Ark Part 2...
    </div>
  );
}

function TransitionFallback() {
  return (
    <div className="part2-root flex min-h-screen items-center justify-center pt-16 text-sm text-sky-200">
      Đang tải thông tin chuyển giao Lost Ark Transition...
    </div>
  );
}

function PatchNotesFallback() {
  return (
    <div className="part2-root flex min-h-screen items-center justify-center pt-16 text-sm text-emerald-200">
      Đang tải Lost Ark Part 2 Full Patch Notes...
    </div>
  );
}

function GameGuideFallback() {
  return (
    <div className="part2-root flex min-h-screen items-center justify-center pt-16 text-sm text-indigo-200">
      Đang tải Lost Ark Part 2 Game Guide...
    </div>
  );
}

function PublicShell() {
  return (
    <PublicLayout>
      {({ openAddModal }) => (
        <Routes>
          <Route path="/" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
          <Route path="/c/:name" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
          <Route path="/stats" element={<Stats onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
          <Route
            path="/part2"
            element={
              <Suspense fallback={<Part2Fallback />}>
                <Part2Guide />
              </Suspense>
            }
          />
          <Route path="/loa-on-2026" element={<Navigate to="/part2" replace />} />
          <Route
            path="/transition"
            element={
              <Suspense fallback={<TransitionFallback />}>
                <TransitionGuide />
              </Suspense>
            }
          />
          <Route path="/transition-key-dates" element={<Navigate to="/transition" replace />} />
          <Route
            path="/patch-notes"
            element={
              <Suspense fallback={<PatchNotesFallback />}>
                <PatchNotesGuide />
              </Suspense>
            }
          />
          <Route path="/part2-patch-notes" element={<Navigate to="/patch-notes" replace />} />
          <Route
            path="/game-guide"
            element={
              <Suspense fallback={<GameGuideFallback />}>
                <GameGuide />
              </Suspense>
            }
          />
          <Route path="/guide" element={<Navigate to="/game-guide" replace />} />
          <Route path="/blacklist" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      )}
    </PublicLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<AdminFallback />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="/*" element={<PublicShell />} />
    </Routes>
  );
}
