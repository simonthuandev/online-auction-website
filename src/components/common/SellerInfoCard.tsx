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
      <div className="bg-surface border border-hairline rounded-lg p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Skeleton className="w-11 h-11 rounded-full shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-8 w-28 rounded-lg shrink-0" />
      </div>
    );
  }

  const displayName =
    seller?.name?.trim() || maskBidderId(sellerId, currentUserId);
  const joinedLabel = formatJoinedMonth(seller?.joinedAt);

  return (
    <div
      className={`bg-surface border border-hairline rounded-lg flex flex-wrap items-center justify-between gap-3 ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {seller?.avatarUrl ? (
          <div className="w-11 h-11 rounded-full border border-hairline overflow-hidden bg-stone shrink-0">
            <AppImage
              src={seller.avatarUrl}
              alt={displayName}
              variant="avatar"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="w-11 h-11 rounded-full border border-hairline bg-stone text-ink font-bold text-xs flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {getInitials(displayName)}
          </div>
        )}

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-ink truncate max-w-[220px] sm:max-w-xs">
              {displayName}
            </span>
            {isOwner && (
              <span className="px-1.5 py-0.5 rounded bg-stone border border-hairline text-[10px] font-semibold text-ink">
                Bạn
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone border border-hairline text-[10px] font-semibold text-muted uppercase tracking-wide">
              <Store className="h-3 w-3 stroke-[1.5]" />
              <span>Người bán</span>
            </span>
            {seller?.isVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EAF5EE] border border-[#CBE5D4] text-[10px] font-semibold text-emerald">
                <CheckCircle2 className="h-3 w-3 stroke-[1.75]" />
                <span>Đã xác thực</span>
              </span>
            )}
          </div>

          <p className="text-xs text-muted">
            {joinedLabel
              ? `Tham gia từ ${joinedLabel}`
              : `Mã người bán: #${sellerId.slice(0, 8)}`}
          </p>
        </div>
      </div>

      <Link
        to={`/products?sellerId=${encodeURIComponent(sellerId)}`}
        className="h-8 px-3 rounded-lg border border-hairline bg-canvas hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1 shrink-0 transition-colors"
      >
        <span>Xem gian hàng</span>
        <ChevronRight className="h-3.5 w-3.5 stroke-[1.5]" />
      </Link>
    </div>
  );
};
