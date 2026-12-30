import { toast } from 'sonner';
import { authApi } from '../../../api/auth.api.ts';
import { tokenStorage } from '../../../lib/tokenStorage.ts';
import { updateSocketAuthToken } from '../../../lib/socket.ts';
import { queryClient } from '../../../lib/queryClient.ts';
import { store } from '../../../store/index.ts';
import { setTokens, setUser } from '../../../store/authSlice.ts';
import { getRoleLabel } from '../../../components/common/statusMaps.ts';
import { performLogout } from './performLogout.ts';

let inFlightRoleRefresh: Promise<boolean> | null = null;
let inFlightRoleSync: Promise<boolean> | null = null;
let lastRoleSyncAt = 0;

const ROLE_SYNC_MIN_INTERVAL_MS = 15_000;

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
      lastRoleSyncAt = Date.now();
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

export interface SyncSessionRoleOptions {
  force?: boolean;
  silent?: boolean;
}

/**
 * Checks /api/auth/me (throttled) and rotates JWT tokens + updates Redux/Navbar immediately
 * whenever an Admin changes the current user's role (both upgrade and downgrade).
 */
export async function syncSessionRoleIfChanged(
  options?: SyncSessionRoleOptions
): Promise<boolean> {
  if (!tokenStorage.getAccessToken()) return false;

  const now = Date.now();
  if (!options?.force && now - lastRoleSyncAt < ROLE_SYNC_MIN_INTERVAL_MS) {
    return false;
  }

  if (inFlightRoleSync) {
    return inFlightRoleSync;
  }

  inFlightRoleSync = (async () => {
    lastRoleSyncAt = Date.now();
    try {
      const prevUser = store.getState().auth.user;
      const me = await authApi.getMe();

      if (me.isActive === false) {
        await performLogout({
          callApi: false,
          reason: 'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động',
        });
        return false;
      }

      const roleChanged = Boolean(prevUser?.role && prevUser.role !== me.role);

      if (roleChanged) {
        const refreshToken = tokenStorage.getRefreshToken();
        if (refreshToken) {
          try {
            const tokens = await authApi.refreshTokens(refreshToken);
            if (tokens?.accessToken) {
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
            }
          } catch {
            // Keep updating Redux user even if token refresh fails transiently
          }
        }
      }

      if (
        !prevUser ||
        prevUser.role !== me.role ||
        prevUser.name !== me.name ||
        prevUser.avatarUrl !== me.avatarUrl
      ) {
        store.dispatch(setUser(me));
      }
      queryClient.setQueryData(['auth', 'me'], me);

      if (roleChanged && !options?.silent) {
        toast.info(
          `Vai trò tài khoản của bạn đã được cập nhật thành ${getRoleLabel(me.role)}.`
        );
      }

      return roleChanged;
    } catch {
      return false;
    } finally {
      inFlightRoleSync = null;
    }
  })();

  return inFlightRoleSync;
}
