import { io, type Socket } from 'socket.io-client';
import type { QueryClient } from '@tanstack/react-query';
import { tokenStorage } from './tokenStorage.ts';
import type {
  AuctionBidUpdatedPayload,
  AuctionStatusChangedPayload,
  AuctionSubscribeAck,
  Notification as NotificationModel,
} from '../contracts/api.generated.ts';

export const SOCKET_AUCTION_URL: string =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SOCKET_AUCTION_URL) ||
  'http://localhost:3003/auctions';
export const SOCKET_NOTIF_URL: string =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SOCKET_NOTIF_URL) ||
  'http://localhost:3006/notifications';

let auctionSocket: Socket | null = null;
let notifSocket: Socket | null = null;
let queryClientRef: QueryClient | null = null;
let socketRefreshHandler: (() => Promise<string>) | null = null;
let socketAuthRecoveryPromise: Promise<void> | null = null;

let auctionSocketDesired = false;
let auctionTokenOverride: string | null | undefined = undefined;
let notifTokenOverride: string | null | undefined = undefined;
let auctionConnectedOnce = false;
let notifConnectedOnce = false;

/**
 * Configure TanStack QueryClient instance for cache invalidation on socket reconnect.
 */
export function setQueryClientForSockets(queryClient: QueryClient): void {
  queryClientRef = queryClient;
}

/**
 * Registers the single-flight token refresh handler shared with the HTTP client.
 */
export function setSocketRefreshHandler(
  handler: (() => Promise<string>) | null
): void {
  socketRefreshHandler = handler;
}

function buildDynamicAuthCallback(
  getOverride: () => string | null | undefined
): (cb: (data: Record<string, string>) => void) => void {
  return (cb) => {
    const resolveAuth = () => {
      const override = getOverride();
      const stored = tokenStorage.getAccessToken();
      const effectiveToken =
        override === null ? null : (stored ?? override ?? null);
      cb(effectiveToken ? { token: effectiveToken } : {});
    };

    if (socketAuthRecoveryPromise) {
      void socketAuthRecoveryPromise.finally(resolveAuth);
    } else {
      resolveAuth();
    }
  };
}

/**
 * Common socket connection options based on contracts/socket.json.
 */
function createSocketOptions(
  getOverride: () => string | null | undefined
) {
  return {
    transports: ['websocket'],
    autoConnect: false,
    auth: buildDynamicAuthCallback(getOverride),
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  };
}

function triggerSocketAuthRecovery(
  source: 'auction' | 'notification'
): Promise<void> {
  if (socketAuthRecoveryPromise) {
    return socketAuthRecoveryPromise;
  }

  socketAuthRecoveryPromise = (async () => {
    const hasRefresh = Boolean(tokenStorage.getRefreshToken());

    if (hasRefresh && socketRefreshHandler) {
      try {
        const newToken = await socketRefreshHandler();
        auctionTokenOverride = newToken;
        notifTokenOverride = newToken;

        if (auctionSocket && !auctionSocket.connected && auctionSocketDesired) {
          auctionSocket.connect();
        }
        if (notifSocket && !notifSocket.connected && tokenStorage.getAccessToken()) {
          notifSocket.connect();
        }
        return;
      } catch {
        // Refresh failed; tokenStorage was cleared by refreshAccessToken.
        if (source === 'auction' && auctionSocket && auctionSocketDesired) {
          auctionTokenOverride = null;
          if (!auctionSocket.connected) {
            auctionSocket.connect();
          }
        }
        return;
      }
    }

    // No refresh token available (e.g. guest with stale accessToken in storage)
    if (tokenStorage.getAccessToken()) {
      tokenStorage.clear();
    }

    if (source === 'auction' && auctionSocket && auctionSocketDesired) {
      auctionTokenOverride = null;
      if (!auctionSocket.connected) {
        auctionSocket.connect();
      }
    } else if (notifSocket) {
      notifTokenOverride = null;
      notifSocket.disconnect();
    }
  })().finally(() => {
    socketAuthRecoveryPromise = null;
  });

  return socketAuthRecoveryPromise;
}

/**
 * Get or create the singleton Socket instance for the /auctions namespace.
 */
export function getAuctionSocket(token?: string | null): Socket {
  if (token !== undefined) {
    auctionTokenOverride = token;
  }

  if (!auctionSocket) {
    auctionSocket = io(
      SOCKET_AUCTION_URL,
      createSocketOptions(() => auctionTokenOverride)
    );

    auctionSocket.on('connect', () => {
      console.log('⚡ Connected to Auction Socket:', SOCKET_AUCTION_URL);
      if (auctionConnectedOnce) {
        queryClientRef?.invalidateQueries({ queryKey: ['auctions'] });
      }
      auctionConnectedOnce = true;
    });

    auctionSocket.on('connect_error', (err) => {
      console.warn('⚠️ Auction Socket connection error:', err.message);
      if (err.message === 'UNAUTHORIZED') {
        void triggerSocketAuthRecovery('auction');
      }
    });

    auctionSocket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') {
        void triggerSocketAuthRecovery('auction');
      }
    });

    // On reconnect: invalidate auction queries so REST data re-syncs
    auctionSocket.io.on('reconnect', (attempt) => {
      console.log(`🔄 Auction Socket reconnected (attempt ${attempt}). Invalidating queries...`);
      queryClientRef?.invalidateQueries({ queryKey: ['auctions'] });
    });
  } else if (token !== undefined) {
    auctionSocket.auth = buildDynamicAuthCallback(() => auctionTokenOverride);
  }

  return auctionSocket;
}

/**
 * Get or create the singleton Socket instance for the /notifications namespace.
 */
export function getNotifSocket(token?: string | null): Socket {
  if (token !== undefined) {
    notifTokenOverride = token;
  }

  if (!notifSocket) {
    notifSocket = io(
      SOCKET_NOTIF_URL,
      createSocketOptions(() => notifTokenOverride)
    );

    notifSocket.on('connect', () => {
      console.log('🔔 Connected to Notification Socket:', SOCKET_NOTIF_URL);
      if (notifConnectedOnce) {
        queryClientRef?.invalidateQueries({ queryKey: ['notifications'] });
      }
      notifConnectedOnce = true;
    });

    notifSocket.on('connect_error', (err) => {
      console.warn('⚠️ Notification Socket connection error:', err.message);
      if (err.message === 'UNAUTHORIZED') {
        void triggerSocketAuthRecovery('notification');
      }
    });

    notifSocket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') {
        void triggerSocketAuthRecovery('notification');
      }
    });

    // On reconnect: invalidate notification queries
    notifSocket.io.on('reconnect', (attempt) => {
      console.log(`🔄 Notification Socket reconnected (attempt ${attempt}). Invalidating queries...`);
      queryClientRef?.invalidateQueries({ queryKey: ['notifications'] });
    });
  } else if (token !== undefined) {
    notifSocket.auth = buildDynamicAuthCallback(() => notifTokenOverride);
  }

  return notifSocket;
}

/**
 * Ensure the /auctions socket singleton is marked desired and connecting.
 */
export function connectAuctionSocket(token?: string | null): Socket {
  auctionSocketDesired = true;
  const effectiveToken =
    token !== undefined ? token : tokenStorage.getAccessToken();
  const aSock = getAuctionSocket(effectiveToken);
  if (!aSock.connected) {
    aSock.connect();
  }
  return aSock;
}

/**
 * Connect both auction and notification sockets using the provided or stored token.
 */
export function connectSockets(token?: string | null): void {
  const effectiveToken = token ?? tokenStorage.getAccessToken();
  auctionSocketDesired = true;

  const aSock = getAuctionSocket(effectiveToken);
  if (!aSock.connected) {
    aSock.connect();
  } else if (token !== undefined) {
    aSock.disconnect().connect();
  }

  // Only connect notification socket if user is authenticated (authenticated room user:{sub})
  if (effectiveToken) {
    const nSock = getNotifSocket(effectiveToken);
    if (!nSock.connected) {
      nSock.connect();
    } else if (token !== undefined) {
      nSock.disconnect().connect();
    }
  }
}

/**
 * Update the auth token on existing sockets and reconnect if necessary.
 */
export function updateSocketAuthToken(token: string | null): void {
  auctionTokenOverride = token;
  notifTokenOverride = token;

  if (auctionSocket) {
    auctionSocket.auth = buildDynamicAuthCallback(() => auctionTokenOverride);
    if (auctionSocket.connected) {
      // Re-establish connection with new auth credentials
      auctionSocket.disconnect().connect();
    } else if (auctionSocketDesired) {
      // Also recover when auctionSocket was previously disconnected / rejected by UNAUTHORIZED
      auctionSocket.connect();
    }
  }

  if (notifSocket) {
    notifSocket.auth = buildDynamicAuthCallback(() => notifTokenOverride);
    if (token) {
      if (!notifSocket.connected) {
        notifSocket.connect();
      } else {
        notifSocket.disconnect().connect();
      }
    } else {
      notifSocket.disconnect();
    }
  }
}

/**
 * Disconnect both socket singletons cleanly.
 */
export function disconnectSockets(): void {
  auctionSocketDesired = false;
  auctionTokenOverride = null;
  notifTokenOverride = null;
  auctionConnectedOnce = false;
  notifConnectedOnce = false;

  if (auctionSocket) {
    auctionSocket.disconnect();
  }
  if (notifSocket) {
    notifSocket.disconnect();
  }
}

/**
 * Helper to subscribe to an auction room with server acknowledgement and timeout.
 */
export function subscribeAuctionRoom(
  auctionId: string
): Promise<AuctionSubscribeAck> {
  const socket = connectAuctionSocket();
  return new Promise((resolve, reject) => {
    socket
      .timeout(5000)
      .emit(
        'auction:subscribe',
        { auctionId },
        (err: Error | null, ack?: AuctionSubscribeAck) => {
          if (err) {
            reject(err);
            return;
          }
          if (ack?.ok) {
            resolve(ack);
          } else {
            reject(new Error(ack?.code || 'SUBSCRIBE_FAILED'));
          }
        }
      );
  });
}

/**
 * Helper to unsubscribe from an auction room.
 */
export function unsubscribeAuctionRoom(auctionId: string): void {
  if (auctionSocket?.connected) {
    auctionSocket.emit('auction:unsubscribe', { auctionId });
  }
}

export type {
  AuctionBidUpdatedPayload,
  AuctionStatusChangedPayload,
  AuctionSubscribeAck,
  NotificationModel,
};
