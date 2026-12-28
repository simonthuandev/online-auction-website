import { toast } from 'sonner';
import { authApi } from '../../../api/auth.api.ts';
import { tokenStorage } from '../../../lib/tokenStorage.ts';
import { updateSocketAuthToken } from '../../../lib/socket.ts';
import { queryClient } from '../../../lib/queryClient.ts';
import { store } from '../../../store/index.ts';
import { setTokens, setUser } from '../../../store/authSlice.ts';

let inFlightRoleRefresh: Promise<boolean> | null = null;

/**
 * Refreshes JWT tokens and reloads /api/auth/me so an approved Seller application
 * immediately elevates User.role to SELLER without requiring logout.
 */
export async function refreshSessionRole(
  showCongratsToast = true
): Promise<boolean> {
  if (inFlightRoleRefresh) {
    return inFlightRoleRefresh;
  }

  inFlightRoleRefresh = (async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) return false;

    try {
      const tokens = await authApi.refreshTokens(refreshToken);
      if (!tokens?.accessToken) return false;

      const nextRefresh = tokens.refreshToken || refreshToken;
      tokenStorage.setTokens({
        accessToken: tokens.accessToken,
        refreshToken: nextRefresh,
      });
      store.dispatch(
        setTokens({
          accessToken: tokens.accessToken,
          refreshToken: nextRefresh,
        })
      );
      updateSocketAuthToken(tokens.accessToken);

      const me = await authApi.getMe();
      store.dispatch(setUser(me));
      queryClient.setQueryData(['auth', 'me'], me);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });

      if (showCongratsToast && me.role === 'SELLER') {
        toast.success(
          'Chúc mừng! Hồ sơ người bán đã được duyệt. Quyền Người bán đã được kích hoạt!'
        );
      }
      return me.role === 'SELLER';
    } catch {
      return false;
    } finally {
      inFlightRoleRefresh = null;
    }
  })();

  return inFlightRoleRefresh;
}

