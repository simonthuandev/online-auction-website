import { apiClient } from './client.ts';
import type {
  Auction,
  AuctionPage,
  Bid,
  BidPage,
  AuctionStatus,
  Schema,
} from '../contracts/api.generated.ts';

export type MyAuctionDepositStatus = Schema<'MyAuctionDepositStatus'>;

export interface PlaceBidInput {
  amount: string;
}

export interface CreateAuctionInput {
  productId: string;
  startingPrice: string;
  bidIncrement: string;
  startTime: string;
  endTime: string;
  requireDeposit?: boolean;
  softCloseWindowSeconds?: number;
  softCloseExtendSeconds?: number;
  maxExtensions?: number;
}

export type AuctionSortOption =
  | 'newest'
  | 'ending_soon'
  | 'starting_soon'
  | 'price_asc'
  | 'price_desc';

export interface AuctionListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  status?: AuctionStatus | string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: AuctionSortOption;
}

export interface SellerAuctionListParams {
  page?: number;
  pageSize?: number;
  status?: AuctionStatus | string;
  search?: string;
}

export interface BidListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  status?: string;
  search?: string;
}

export const auctionApi = {
  /**
   * Fetch paginated list of public auctions with optional filters.
   * Calls GET /api/auctions.
   */
  async getAuctions(params?: AuctionListParams): Promise<AuctionPage> {
    const res = await apiClient.get<AuctionPage>('/api/auctions', {
      params,
    });
    return res.data;
  },

  /**
   * Fetch paginated list of auctions owned by the authenticated seller (includes INITIALIZING & CANCELLED).
   * Calls GET /api/seller/auctions.
   */
  async getSellerAuctions(
    params?: SellerAuctionListParams
  ): Promise<AuctionPage> {
    const res = await apiClient.get<AuctionPage>('/api/seller/auctions', {
      params,
    });
    return res.data;
  },

  /**
   * Fetch single auction details by ID.
   * Calls GET /api/auctions/{id}.
   */
  async getAuction(id: string): Promise<Auction> {
    const res = await apiClient.get<Auction>(`/api/auctions/${id}`);
    return res.data;
  },

  /**
   * Fetch paginated bid history for an auction (newest first).
   * Calls GET /api/auctions/{id}/bids.
   */
  async getAuctionBids(id: string, params?: BidListParams): Promise<BidPage> {
    const res = await apiClient.get<BidPage>(`/api/auctions/${id}/bids`, {
      params,
    });
    return res.data;
  },

  /**
   * Place a new bid on an active auction.
   * Calls POST /api/auctions/{id}/bids with Idempotency-Key header.
   */
  async placeBid(
    id: string,
    amount: string,
    idempotencyKey: string
  ): Promise<Bid> {
    const res = await apiClient.post<Bid>(
      `/api/auctions/${id}/bids`,
      { amount },
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    );
    return res.data;
  },
  /**
   * Create a new auction for a READY product.
   * Calls POST /api/auctions with Idempotency-Key header.
   * Backend returns 202 Accepted with status INITIALIZING.
   */
  async createAuction(
    input: CreateAuctionInput,
    idempotencyKey: string
  ): Promise<Auction> {
    const res = await apiClient.post<Auction>('/api/auctions', input, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  /**
   * Fetch current user's deposit status for an auction.
   * Calls GET /api/auctions/{id}/deposit-status.
   */
  async getAuctionDepositStatus(
    auctionId: string
  ): Promise<MyAuctionDepositStatus> {
    const res = await apiClient.get<MyAuctionDepositStatus>(
      `/api/auctions/${auctionId}/deposit-status`
    );
    return res.data;
  },
};
