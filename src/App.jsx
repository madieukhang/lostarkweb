import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './components/PublicLayout';
import Home from './pages/Home';
import Stats from './pages/Stats';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center pt-16 text-center">
      <div>
        <h1 className="text-4xl font-bold text-white">404</h1>
        <p className="mt-2 text-zinc-400">Trang không tồn tại.</p>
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

function PublicShell() {
  return (
    <PublicLayout>
      {({ openAddModal }) => (
        <Routes>
          <Route path="/" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
          <Route path="/c/:name" element={<Home onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
          <Route path="/stats" element={<Stats onReportCharacter={(name, type) => openAddModal({ name, type })} />} />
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
