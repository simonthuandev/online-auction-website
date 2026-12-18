import React from 'react';
import { Link } from 'react-router-dom';
import { usePublicUser } from '@/features/auth/hooks/usePublicUser';
import { maskBidderId } from '@/features/auctions/utils/auctionHelpers';
import { AppImage } from './AppImage';
import { Skeleton } from './Skeleton';
import { CheckCircle2, ChevronRight, Store } from 'lucide-react';

export interface SellerInfoCardProps {
  sellerId: string;
  currentUserId?: string;
  compact?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatJoinedMonth(isoDate?: string): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${month}/${year}`;
}

export const SellerInfoCard: React.FC<SellerInfoCardProps> = ({
  sellerId,
  currentUserId,
  compact = false,
}) => {
  const { data: seller, isLoading } = usePublicUser(sellerId);
  const isOwner = Boolean(currentUserId && currentUserId === sellerId);

  if (isLoading) {
    return (
      <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Skeleton className="w-12 h-12 rounded-full shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        </div>
        <Skeleton className="h-10 w-32 rounded-lg shrink-0" />
      </div>
    );
  }

  const displayName =
    seller?.name?.trim() || maskBidderId(sellerId, currentUserId);
  const joinedLabel = formatJoinedMonth(seller?.joinedAt);

  return (
    <div
      className={`bg-surface border border-hairline rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-3 ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {seller?.avatarUrl ? (
          <div className="w-12 h-12 rounded-full border border-hairline overflow-hidden bg-surface-low shrink-0">
            <AppImage
              src={seller.avatarUrl}
              alt={displayName}
              variant="avatar"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="w-12 h-12 rounded-full bg-primary-container text-primary font-display font-extrabold text-sm flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {getInitials(displayName)}
          </div>
        )}

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-ink truncate max-w-[240px] sm:max-w-xs">
              {displayName}
            </span>
            {isOwner && (
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold">
                Bạn
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-low border border-hairline text-xs font-semibold text-muted">
              <Store className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Người bán</span>
            </span>
            {seller?.isVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-soft border border-emerald-border text-xs font-semibold text-emerald-strong">
                <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>Đã xác thực</span>
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-muted">
            {joinedLabel
              ? `Tham gia từ ${joinedLabel}`
              : `Mã người bán: #${sellerId.slice(0, 8)}`}
          </p>
        </div>
      </div>

      <Link
        to={`/products?sellerId=${encodeURIComponent(sellerId)}`}
        className="h-10 px-4 rounded-lg border border-primary/20 bg-surface-low hover:bg-primary-container text-sm font-semibold text-primary inline-flex items-center gap-1.5 shrink-0 transition-colors"
      >
        <span>Xem gian hàng</span>
        <ChevronRight className="h-4 w-4 stroke-[1.75]" />
      </Link>
    </div>
  );
};
