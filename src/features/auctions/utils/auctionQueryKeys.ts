import type {
  AuctionListParams,
  BidListParams,
  SellerAuctionListParams,
} from '../../../api/auction.api.ts';

export const AUCTION_QUERY_KEYS = {
  all: ['auctions'] as const,
  lists: () => [...AUCTION_QUERY_KEYS.all, 'list'] as const,
  list: (params?: AuctionListParams) =>
    [...AUCTION_QUERY_KEYS.lists(), params] as const,
  sellerAll: ['seller', 'auctions'] as const,
  sellerList: (params?: SellerAuctionListParams) =>
    ['seller', 'auctions', params] as const,
  details: () => [...AUCTION_QUERY_KEYS.all, 'detail'] as const,
  detail: (id?: string) => [...AUCTION_QUERY_KEYS.details(), id] as const,
  bidsRoot: (id?: string) => [...AUCTION_QUERY_KEYS.detail(id), 'bids'] as const,
  bids: (id?: string, params?: BidListParams) =>
    params === undefined
      ? ([...AUCTION_QUERY_KEYS.detail(id), 'bids'] as const)
      : ([...AUCTION_QUERY_KEYS.detail(id), 'bids', params] as const),
};
