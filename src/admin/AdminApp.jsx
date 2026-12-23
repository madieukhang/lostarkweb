import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AdminPreferencesProvider, useAdminPreferences } from './lib/preferences';
import { ADMIN_ROUTES } from './registry';
import AdminLayout from './shell/AdminLayout';
import AdminLogin from './shell/AdminLogin';
import RequireManager from './shell/RequireManager';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error?.status === 401 || error?.status === 403 || error?.code === 'CONFIG_ERROR') {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

const defaultRoutePath = ADMIN_ROUTES[0]?.path || 'raid-check';

function AdminAppShell() {
  const { theme, scale } = useAdminPreferences();

  return (
    <div
      className="admin-root min-h-screen bg-background text-foreground antialiased"
      data-admin-theme={theme}
      data-admin-scale={scale}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={250} disableHoverableContent>
          <Routes>
            <Route path="login" element={<AdminLogin />} />
            <Route element={<RequireManager />}>
              <Route element={<AdminLayout />}>
                <Route index element={<Navigate to={defaultRoutePath} replace />} />
                {ADMIN_ROUTES.map(({ path, Component }) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Suspense
                        fallback={
                          <div className="py-12 text-center text-sm text-zinc-400">
                            Đang tải trang...
                          </div>
                        }
                      >
                        <Component />
                      </Suspense>
                    }
                  />
                ))}
                <Route path="*" element={<Navigate to={defaultRoutePath} replace />} />
              </Route>
            </Route>
          </Routes>
          <Toaster position="bottom-right" theme={theme === 'light' ? 'light' : 'dark'} />
        </TooltipProvider>
      </QueryClientProvider>
    </div>
  );
}

export default function AdminApp() {
  return (
    <AdminPreferencesProvider>
      <AdminAppShell />
    </AdminPreferencesProvider>
  );
}
