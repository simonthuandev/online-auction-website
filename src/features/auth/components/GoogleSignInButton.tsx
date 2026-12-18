import React, { useState } from 'react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth.api';
import {
  generateOAuthState,
  getGoogleRedirectUri,
  mapAuthErrorMessage,
  saveWebOAuthContext,
} from '../utils/googleOAuth';

export interface GoogleSignInButtonProps {
  redirectTo?: string;
  disabled?: boolean;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  redirectTo = '/',
  disabled = false,
}) => {
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleClick = async () => {
    if (disabled || isRedirecting) return;
    setIsRedirecting(true);

    try {
      const state = generateOAuthState();
      const redirectUri = getGoogleRedirectUri();
      saveWebOAuthContext(state, redirectTo);

      const { url } = await authApi.getGoogleAuthUrl({ redirectUri, state });
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('URL chuyển hướng Google không hợp lệ.');
      }

      window.location.assign(url);
    } catch (err: unknown) {
      setIsRedirecting(false);
      toast.error(mapAuthErrorMessage(err, 'google'));
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={disabled || isRedirecting}
      className="w-full h-12 rounded-xl bg-surface-low hover:bg-surface-container border border-hairline hover:border-primary/40 text-ink text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
    >
      {isRedirecting ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Đang chuyển đến Google...</span>
        </>
      ) : (
        <>
          <svg
            className="h-5 w-5 shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.15 7.21 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.03 14.02A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.16l4.01-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.85c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.85 1.02 6.84l4.01 3.14C6.01 7.04 8.76 4.85 12 4.85Z"
            />
          </svg>
          <span>Tiếp tục với Google</span>
        </>
      )}
    </button>
  );
};
