import { useEffect, useRef, useState, useCallback, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  connectAuctionSocket,
  getAuctionSocket,
  subscribeAuctionRoom,
  unsubscribeAuctionRoom,
  type AuctionBidUpdatedPayload,
  type AuctionStatusChangedPayload,
} from '@/lib/socket';
import { AUCTION_QUERY_KEYS } from './useAuctions';
import { parseAuctionBidUpdatedPayload } from '../utils/auctionHelpers';
import type { Auction } from '@/contracts/api.generated';

export interface UseAuctionSocketOptions {
  auctionId?: string;
  currentVersion?: number;
  enabled?: boolean;
  onBidUpdated?: (payload: AuctionBidUpdatedPayload) => void;
  onStatusChanged?: (payload: AuctionStatusChangedPayload) => void;
}

export interface UseAuctionSocketReturn {
  isConnected: boolean;
  isSubscribed: boolean;
  isPriceUpdated: boolean;
  latestBidderId: string | null;
  latestBidAmount: string | null;
  subscribe: () => Promise<void>;
}

/**
 * Custom hook to connect to the /auctions socket namespace, subscribe to an auction room,
 * filter events by version (payload.version > current.version), and keep TanStack Query in sync.
 */
export function useAuctionSocket({
  auctionId,
  currentVersion = 0,
  enabled = true,
  onBidUpdated,
  onStatusChanged,
}: UseAuctionSocketOptions): UseAuctionSocketReturn {
  const queryClient = useQueryClient();
  const socket = getAuctionSocket();

  const subscribeSocketConnection = useCallback(
    (onStoreChange: () => void) => {
      socket.on('connect', onStoreChange);
      socket.on('disconnect', onStoreChange);
      return () => {
        socket.off('connect', onStoreChange);
        socket.off('disconnect', onStoreChange);
      };
    },
    [socket]
  );

  const isConnected = useSyncExternalStore(
    subscribeSocketConnection,
    () => socket.connected,
    () => false
  );

  const [subscribedAuctionId, setSubscribedAuctionId] = useState<string | null>(null);
  const [isPriceUpdated, setIsPriceUpdated] = useState<boolean>(false);
  const [latestBidderId, setLatestBidderId] = useState<string | null>(null);
  const [latestBidAmount, setLatestBidAmount] = useState<string | null>(null);

  const isSubscribed = Boolean(
    auctionId && enabled && isConnected && subscribedAuctionId === auctionId
  );

  // Keep track of latest known version to prevent stale out-of-order socket packets
  const versionRef = useRef<number>(currentVersion);
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onBidUpdatedRef = useRef(onBidUpdated);
  const onStatusChangedRef = useRef(onStatusChanged);

  useEffect(() => {
    onBidUpdatedRef.current = onBidUpdated;
    onStatusChangedRef.current = onStatusChanged;
  }, [onBidUpdated, onStatusChanged]);

  // Synchronize version when prop changes
  useEffect(() => {
    if (currentVersion > versionRef.current) {
      versionRef.current = currentVersion;
    }
  }, [currentVersion]);

  const subscribe = useCallback(async () => {
    if (!auctionId || !enabled) return;
    try {
      const ack = await subscribeAuctionRoom(auctionId);
      setSubscribedAuctionId(ack?.ok ? auctionId : null);
    } catch (err) {
      console.warn(`Failed to subscribe to auction:${auctionId}:`, err);
      setSubscribedAuctionId((prev) => (prev === auctionId ? null : prev));
    }
  }, [auctionId, enabled]);

  useEffect(() => {
    if (!auctionId || !enabled) return;

    let isMounted = true;
    let hasSeenConnectInEffect = socket.connected;

    const joinRoom = () => {
      subscribeAuctionRoom(auctionId)
        .then((ack) => {
          if (isMounted && ack?.ok) {
            setSubscribedAuctionId(auctionId);
          }
        })
        .catch((err) => {
          if (isMounted) {
            console.warn(`Failed to subscribe to auction:${auctionId}:`, err);
            setSubscribedAuctionId((prev) => (prev === auctionId ? null : prev));
          }
        });
    };

    // 1. Track connection state & re-sync REST after any reconnect (auto or manual refresh)
    const handleConnect = () => {
      if (hasSeenConnectInEffect) {
        console.log(`⚡ Reconnected socket for auction:${auctionId}. Re-subscribing and invalidating...`);
        void queryClient.invalidateQueries({
          queryKey: AUCTION_QUERY_KEYS.detail(auctionId),
        });
        void queryClient.invalidateQueries({
          queryKey: AUCTION_QUERY_KEYS.bidsRoot(auctionId),
        });
      }
      hasSeenConnectInEffect = true;
      joinRoom();
    };

    const handleDisconnect = () => {
      setSubscribedAuctionId((prev) => (prev === auctionId ? null : prev));
    };

    // 2. Handle auction:bid_updated (new bid placed)
    const handleBidUpdated = (payload: AuctionBidUpdatedPayload) => {
      if (!payload || payload.auctionId !== auctionId) return;

      // Backend Rule: Only update UI when incoming version > current known version
      if (typeof payload.version === 'number' && payload.version <= versionRef.current) {
        console.warn(
          `Ignoring out-of-order bid event (version ${payload.version} <= current ${versionRef.current})`
        );
        return;
      }

      if (typeof payload.version === 'number') {
        versionRef.current = payload.version;
      }

      const normalized = parseAuctionBidUpdatedPayload(payload);
      const nextBidderId = normalized.bidderId;
      const nextPrice = normalized.currentPrice;

      setLatestBidderId(nextBidderId);
      setLatestBidAmount(nextPrice);

      // Trigger visual highlight for 2.5 seconds
      setIsPriceUpdated(true);
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
      highlightTimeoutRef.current = setTimeout(() => {
        setIsPriceUpdated(false);
      }, 2500);

      // Update TanStack Query detail cache with new price, leadingBidderId, Soft-Close endTime & version
      queryClient.setQueryData<Auction>(
        AUCTION_QUERY_KEYS.detail(auctionId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            currentPrice: nextPrice ?? old.currentPrice,
            leadingBidderId: nextBidderId ?? old.leadingBidderId,
            version: payload.version ?? old.version,
            ...(normalized.endTime ? { endTime: normalized.endTime } : {}),
            ...(normalized.extensionCount !== undefined
              ? { extensionCount: normalized.extensionCount }
              : {}),
          };
        }
      );

      if (normalized.extended) {
        const extCount = normalized.extensionCount ?? 1;
        toast.info(
          `Phiên đấu giá vừa được gia hạn tự động (lần ${extCount}) do có lượt đặt giá vào phút cuối!`
        );
      }

      // Invalidate bids cache so the new bid appears at top of bid history
      void queryClient.invalidateQueries({
        queryKey: AUCTION_QUERY_KEYS.bidsRoot(auctionId),
      });

      onBidUpdatedRef.current?.(payload);
    };

    // 3. Handle auction:status_changed (PENDING -> ACTIVE or ACTIVE -> ENDED)
    const handleStatusChanged = (payload: AuctionStatusChangedPayload) => {
      if (!payload || payload.auctionId !== auctionId) return;

      // Rule: version check
      if (typeof payload.version === 'number' && payload.version <= versionRef.current) {
        console.warn(
          `Ignoring out-of-order status event (version ${payload.version} <= current ${versionRef.current})`
        );
        return;
      }

      if (typeof payload.version === 'number') {
        versionRef.current = payload.version;
      }

      // Update TanStack Query detail cache with new status
      queryClient.setQueryData<Auction>(
        AUCTION_QUERY_KEYS.detail(auctionId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            status: payload.status,
            version: payload.version ?? old.version,
            winnerId: payload.winnerId !== undefined ? payload.winnerId : old.winnerId,
            finalPrice: payload.finalPrice !== undefined ? payload.finalPrice : old.finalPrice,
          };
        }
      );

      // Invalidate queries to ensure full synchronization with backend
      void queryClient.invalidateQueries({
        queryKey: AUCTION_QUERY_KEYS.detail(auctionId),
      });
      void queryClient.invalidateQueries({
        queryKey: AUCTION_QUERY_KEYS.bidsRoot(auctionId),
      });

      onStatusChangedRef.current?.(payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('auction:bid_updated', handleBidUpdated);
    socket.on('auction:status_changed', handleStatusChanged);

    // 4. Subscribe immediately if connected, otherwise initiate connection and subscribe on connect
    if (socket.connected) {
      joinRoom();
    } else {
      connectAuctionSocket();
    }

    // 5. Cleanup on unmount or when auctionId changes
    return () => {
      isMounted = false;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('auction:bid_updated', handleBidUpdated);
      socket.off('auction:status_changed', handleStatusChanged);
      unsubscribeAuctionRoom(auctionId);
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, [auctionId, enabled, queryClient, socket]);

  return {
    isConnected,
    isSubscribed,
    isPriceUpdated,
    latestBidderId,
    latestBidAmount,
    subscribe,
  };
}
