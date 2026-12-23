import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { adminFetch } from '../lib/http';

export default function RequireManager() {
  const location = useLocation();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: ({ signal }) => adminFetch('/api/admin/me', { signal }),
    staleTime: 60_000,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1760px] space-y-4 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-12 w-full rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    if (error?.status === 401 || error?.code === 'UNAUTHENTICATED') {
      const next = `${location.pathname}${location.search}`;
      return <Navigate to={`/admin/login?next=${encodeURIComponent(next)}`} replace />;
    }
    if (error?.status === 403 || error?.code === 'FORBIDDEN') {
      return <Navigate to="/admin/login?error=forbidden" replace />;
    }
    if (error?.code === 'CONFIG_ERROR') {
      return <Navigate to="/admin/login?error=config" replace />;
    }

    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md space-y-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <span>Không thể xác thực phiên Admin</span>
          </div>
          <p className="text-xs text-red-200/80">{error?.message}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-lg border border-red-400/40 bg-red-500/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500/30"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return <Outlet context={{ manager: data?.data?.user || null }} />;
}
