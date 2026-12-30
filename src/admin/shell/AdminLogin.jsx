import { AlertCircle, ArrowLeft, LogIn, ShieldAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import BrandLogo from '@/components/BrandLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const ERROR_MESSAGES = {
  forbidden: 'Tài khoản Discord của bạn không nằm trong danh sách Raid Manager (RAID_MANAGER_ID).',
  config: 'Hệ thống Admin chưa được cấu hình đầy đủ biến môi trường OAuth/Session.',
  oauth_denied: 'Bạn đã hủy bước xác thực Discord.',
  oauth_client: 'Sai DISCORD_CLIENT_ID hoặc DISCORD_CLIENT_SECRET (lưu ý dùng OAuth2 Client Secret trong Discord Developer Portal, không phải Bot Token).',
  oauth_grant: 'Mã xác thực Discord không hợp lệ hoặc DISCORD_REDIRECT_URI không khớp với cấu hình trên Discord Developer Portal.',
  oauth_rate_limit: 'Discord đang giới hạn tần suất yêu cầu từ IP máy chủ (429). Vui lòng thử lại sau ít phút.',
  oauth_failed: 'Không thể xác thực với Discord lúc này. Vui lòng thử lại.',
  state: 'Phiên xác thực không hợp lệ hoặc đã hết hạn. Vui lòng bấm đăng nhập lại.',
};

export default function AdminLogin() {
  const [searchParams] = useSearchParams();
  const errorKey = searchParams.get('error') || '';
  const reason = searchParams.get('reason') || '';
  const baseErrorMsg = ERROR_MESSAGES[errorKey] || '';
  const errorMsg =
    baseErrorMsg && errorKey === 'oauth_failed' && /^[a-z0-9_]{1,24}$/i.test(reason)
      ? `${baseErrorMsg} (${reason})`
      : baseErrorMsg;
  const nextParam = searchParams.get('next') || '/admin/raid-check';

  const loginHref = `/api/auth/discord/login?next=${encodeURIComponent(nextParam)}`;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const prevTitle = document.title;
    const loginTitle = 'Đăng nhập · LA Admin';
    document.title = loginTitle;
    return () => {
      if (document.title === loginTitle) {
        document.title = prevTitle;
      }
    };
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#09090b] px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[30rem] -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl"
      />

      <div className="relative mb-6">
        <BrandLogo variant="full" />
      </div>

      <Card className="admin-spotlight-card relative w-full max-w-md border-zinc-800/90">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg text-white">Admin Raid Dashboard</CardTitle>
          <CardDescription className="text-zinc-400">
            Đăng nhập bằng Discord để kiểm tra quyền Raid Manager trước khi xem tiến độ raid thành viên.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Button
            asChild
            className="w-full gap-2 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-900/40 hover:bg-violet-500"
            size="lg"
          >
            <a href={loginHref}>
              <LogIn className="h-4 w-4" />
              <span>Đăng nhập với Discord</span>
            </a>
          </Button>

          <div className="pt-1 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại trang tra cứu cộng đồng</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
