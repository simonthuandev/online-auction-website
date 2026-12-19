import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStorage } from '@/lib/tokenStorage';
import { useGoogleLogin } from './hooks/useAuth';
import {
  buildAndroidIntentRedirectUrl,
  buildMobileRelayRedirectUrl,
  consumeWebOAuthContext,
  getGoogleRedirectUri,
  isAndroidBrowser,
  isInactiveAccountError,
  mapAuthErrorMessage,
  parseMobileRelayState,
} from './utils/googleOAuth';
import { AlertCircle, ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react';

export const GoogleCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { mutateAsync: loginWithGoogleAsync } = useGoogleLogin();

  const processedRef = useRef(false);
  const [asyncError, setAsyncError] = useState<string | null>(null);
  const [showManualPrompt, setShowManualPrompt] = useState(false);

  const rawState = searchParams.get('state');
  const oauthError = searchParams.get('error');
  const code = searchParams.get('code');

  const mobileRedirectUrl = useMemo(() => {
    const mobileRelay = parseMobileRelayState(rawState);
    if (!mobileRelay) return null;
    return buildMobileRelayRedirectUrl(mobileRelay.r, searchParams);
  }, [rawState, searchParams]);

  const isAndroid = useMemo(() => isAndroidBrowser(), []);
  const primaryMobileHref = useMemo(() => {
    if (!mobileRedirectUrl) return null;
    if (isAndroid) {
      return buildAndroidIntentRedirectUrl(mobileRedirectUrl) ?? mobileRedirectUrl;
    }
    return mobileRedirectUrl;
  }, [isAndroid, mobileRedirectUrl]);

  const syncValidationError = useMemo(() => {
    if (mobileRedirectUrl) return null;
    if (oauthError === 'access_denied') {
      return 'Bạn đã hủy đăng nhập bằng Google.';
    }
    if (oauthError) {
      return 'Đăng nhập với Google không thành công. Vui lòng thử lại.';
    }
    if (!code || !code.trim()) {
      return 'Thiếu mã xác thực từ Google. Vui lòng thử đăng nhập lại.';
    }
    return null;
  }, [mobileRedirectUrl, oauthError, code]);

  useEffect(() => {
    if (!mobileRedirectUrl) return;
    const timer = window.setTimeout(() => {
      setShowManualPrompt(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [mobileRedirectUrl]);

  useEffect(() => {
    if (processedRef.current) return;

    if (mobileRedirectUrl) {
      processedRef.current = true;
      try {
        window.location.replace(primaryMobileHref ?? mobileRedirectUrl);
      } catch {
        // Chrome Custom Tabs may block automatic custom-scheme / intent navigation
      }
      return;
    }

    if (syncValidationError || !code) {
      return;
    }

    processedRef.current = true;

    const runWebOAuth = async () => {
      try {
        const csrfContext = consumeWebOAuthContext(rawState);
        if (!csrfContext.valid) {
          throw new Error(
            'Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử đăng nhập lại.'
          );
        }

        await loginWithGoogleAsync({
          code: code.trim(),
          redirectUri: getGoogleRedirectUri(),
        });

        toast.success('Đăng nhập với Google thành công!');
        navigate(csrfContext.redirectTo, { replace: true });
      } catch (err: unknown) {
        if (isInactiveAccountError(err)) {
          tokenStorage.clear();
        }
        const message = mapAuthErrorMessage(err, 'google');
        setAsyncError(message);
        toast.error(message);
      }
    };

    void runWebOAuth();
  }, [
    mobileRedirectUrl,
    syncValidationError,
    code,
    rawState,
    primaryMobileHref,
    loginWithGoogleAsync,
    navigate,
  ]);

  if (mobileRedirectUrl) {
    const primaryHref = primaryMobileHref ?? mobileRedirectUrl;
    return (
      <div className="w-full max-w-[440px] mx-auto bg-surface border border-hairline rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-surface-low border border-hairline flex items-center justify-center text-ink">
          {showManualPrompt ? (
            <ExternalLink className="h-5 w-5 text-primary stroke-[1.5]" />
          ) : (
            <RefreshCw className="h-5 w-5 animate-spin stroke-[1.5]" />
          )}
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-ink">
            {showManualPrompt
              ? 'Nhấn nút bên dưới để quay lại AuctionHub'
              : 'Đang quay lại ứng dụng AuctionHub...'}
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {showManualPrompt
              ? 'Trình duyệt yêu cầu xác nhận thủ công để mở lại ứng dụng di động.'
              : 'Trình duyệt sẽ tự động mở lại ứng dụng di động để hoàn tất đăng nhập. Nếu không tự chuyển, hãy bấm nút bên dưới.'}
          </p>
        </div>

        <div className="space-y-2.5">
          <a
            href={primaryHref}
            className="w-full h-11 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="h-4 w-4 stroke-[1.5]" />
            <span>Mở ứng dụng AuctionHub</span>
          </a>

          {isAndroid && primaryHref !== mobileRedirectUrl && (
            <a
              href={mobileRedirectUrl}
              className="w-full h-10 rounded-lg border border-hairline bg-surface-low hover:border-ink text-xs font-medium text-ink inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Thử mở bằng liên kết trực tiếp</span>
            </a>
          )}

          <Link
            to="/login"
            className="w-full h-10 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Quay về trang đăng nhập Web</span>
          </Link>
        </div>
      </div>
    );
  }

  const displayError = syncValidationError || asyncError;

  if (displayError) {
    return (
      <div className="w-full max-w-[440px] mx-auto bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-danger-soft border border-danger-border text-danger-strong">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.5]" />
          <div className="space-y-1">
            <h1 className="text-sm font-bold">
              Không thể đăng nhập bằng Google
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed">{displayError}</p>
          </div>
        </div>

        <Link
          to="/login"
          replace
          className="w-full h-11 rounded-lg bg-ink hover:bg-ink/90 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Quay lại đăng nhập</span>
        </Link>
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-[440px] mx-auto bg-surface border border-hairline rounded-lg p-6 sm:p-8 text-center space-y-4"
      role="status"
      aria-label="Đang xác thực đăng nhập Google"
    >
      <div className="w-12 h-12 mx-auto rounded-lg bg-stone border border-hairline flex items-center justify-center text-ink">
        <RefreshCw className="h-5 w-5 animate-spin stroke-[1.5]" />
      </div>
      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink">
          Đang hoàn tất đăng nhập Google...
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Vui lòng chờ trong giây lát khi hệ thống xác minh tài khoản của bạn.
        </p>
      </div>
    </div>
  );
};
