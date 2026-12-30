import React, { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { Auction, Bid } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import { auctionApi } from '@/api/auction.api';
import { useAppSelector } from '@/store';
import {
  addVnd,
  compareVnd,
  formatVnd,
  isValidVnd,
  subtractVnd,
} from '@/lib/money';
import { isPast } from '@/lib/time';
import { generateIdempotencyKey } from '@/lib/idempotency';
import {
  calculateMinimumBid,
  calculateQuickSteps,
  resolveAuctionHasBids,
} from '../utils/auctionHelpers';
import {
  AlertCircle,
  CheckCircle2,
  Gavel,
  Info,
  Lock,
  LogIn,
  Minus,
  Plus,
  RefreshCw,
  UserCheck,
} from 'lucide-react';

export interface BidBoxProps {
  auction: Auction;
  latestBidderId?: string | null;
  totalBids?: number;
  depositRequired?: boolean;
  hasDeposit?: boolean;
  depositAmount?: string;
  onOpenDepositModal?: () => void;
  onBidSuccess?: (bid: Bid) => void;
  onOutbidRefetch?: () => void;
  embedded?: boolean;
  className?: string;
}

function getBidErrorInfo(err: unknown): {
  status?: number;
  message?: string;
  reason?: string;
} {
  if (err instanceof ApiError) {
    const resp = err.response as { details?: { reason?: string } } | undefined;
    return {
      status: err.statusCode,
      message: err.message,
      reason: resp?.details?.reason,
    };
  }
  if (err && typeof err === 'object') {
    const axiosLike = err as {
      statusCode?: number;
      response?: {
        status?: number;
        data?: { message?: string; details?: { reason?: string } };
      };
      message?: string;
    };
    return {
      status: axiosLike.statusCode ?? axiosLike.response?.status,
      message: axiosLike.response?.data?.message ?? axiosLike.message,
      reason: axiosLike.response?.data?.details?.reason,
    };
  }
  return {};
}

export const BidBox: React.FC<BidBoxProps> = ({
  auction,
  latestBidderId,
  totalBids = 0,
  depositRequired = false,
  hasDeposit = true,
  depositAmount,
  onOpenDepositModal,
  onBidSuccess,
  onOutbidRefetch,
  embedded = false,
  className = '',
}) => {
  const currentUser = useAppSelector((state) => state.auth.user);

  const hasBids = resolveAuctionHasBids({
    totalBids,
    latestBidderId,
    auctionLeadingBidderId: auction.leadingBidderId,
  });
  const minBidAmount = useMemo(
    () =>
      calculateMinimumBid(
        auction.startingPrice ?? '0',
        auction.currentPrice ?? '0',
        auction.bidIncrement ?? '0',
        hasBids
      ),
    [auction.startingPrice, auction.currentPrice, auction.bidIncrement, hasBids]
  );

  const quickSteps = useMemo(
    () =>
      calculateQuickSteps(
        auction.startingPrice ?? '0',
        auction.currentPrice ?? '0',
        auction.bidIncrement ?? '0',
        hasBids
      ),
    [auction.startingPrice, auction.currentPrice, auction.bidIncrement, hasBids]
  );

  const [amountInput, setAmountInput] = useState<string>(minBidAmount);
  const [prevMinBid, setPrevMinBid] = useState<string>(minBidAmount);

  if (minBidAmount !== prevMinBid) {
    setPrevMinBid(minBidAmount);
    if (!amountInput || compareVnd(amountInput, minBidAmount) < 0) {
      setAmountInput(minBidAmount);
    }
  }

  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey()
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleAmountChange = (newAmount: string) => {
    const cleaned = newAmount.replace(/\D/g, '');
    setAmountInput(cleaned);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleQuickStepSelect = (stepAmount: string) => {
    setAmountInput(stepAmount);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const bidIncrementStr = isValidVnd(auction.bidIncrement ?? '')
    ? (auction.bidIncrement as string)
    : '0';

  const canDecreaseBid =
    !isSubmitting &&
    bidIncrementStr !== '0' &&
    isValidVnd(amountInput) &&
    compareVnd(amountInput, minBidAmount) > 0;

  const handleDecreaseBid = () => {
    if (!canDecreaseBid) return;
    let next: string;
    try {
      const candidate = subtractVnd(amountInput, bidIncrementStr);
      next = compareVnd(candidate, minBidAmount) < 0 ? minBidAmount : candidate;
    } catch {
      next = minBidAmount;
    }
    setAmountInput(next);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleIncreaseBid = () => {
    if (isSubmitting) return;
    const base = isValidVnd(amountInput) ? amountInput : minBidAmount;
    const step = bidIncrementStr === '0' ? '1' : bidIncrementStr;
    const next = addVnd(base, step);
    setAmountInput(next);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const isGuest = !currentUser;
  const isAdmin = currentUser?.role === 'ADMIN';
  const isSeller = Boolean(
    currentUser?.id && auction.sellerId === currentUser.id
  );
  const isLeading = Boolean(
    currentUser?.id && latestBidderId && latestBidderId === currentUser.id
  );
  const isActive = auction.status === 'ACTIVE';
  const isExpired = isPast(auction.endTime);
  const needsDeposit =
    !isGuest &&
    !isAdmin &&
    !isSeller &&
    isActive &&
    !isExpired &&
    depositRequired &&
    !hasDeposit;

  const isFormLocked =
    isGuest ||
    isAdmin ||
    isSeller ||
    isLeading ||
    !isActive ||
    isExpired ||
    needsDeposit;

  const handleSubmitBid = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isFormLocked || isSubmitting) return;

      if (!isValidVnd(amountInput)) {
        setErrorMessage(
          'Vui lòng nhập số tiền hợp lệ (số nguyên VND lớn hơn 0).'
        );
        return;
      }

      if (compareVnd(amountInput, minBidAmount) < 0) {
        setErrorMessage(
          `Mức giá đặt phải tối thiểu là ${formatVnd(minBidAmount)}.`
        );
        return;
      }

      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      try {
        const newBid = await auctionApi.placeBid(
          auction.id,
          amountInput,
          idempotencyKey
        );

        const okMsg = `Đặt giá thành công: ${formatVnd(newBid.amount)}!`;
        setSuccessMessage(okMsg);
        toast.success(okMsg);
        setIdempotencyKey(generateIdempotencyKey());
        onBidSuccess?.(newBid);
      } catch (err: unknown) {
        const { status, message: beMessage, reason } = getBidErrorInfo(err);
        let friendlyMsg: string;

        if (status === 400) {
          friendlyMsg =
            beMessage ||
            `Mức giá đặt không hợp lệ hoặc thấp hơn mức tối thiểu (${formatVnd(
              minBidAmount
            )}).`;
        } else if (status === 403 && reason === 'DEPOSIT_REQUIRED') {
          friendlyMsg =
            beMessage ||
            'Bạn cần nộp tiền cọc trước khi đặt giá cho phiên đấu giá này.';
          onOpenDepositModal?.();
        } else if (status === 403) {
          friendlyMsg =
            beMessage ||
            'Bạn là người bán của phiên đấu giá này, không thể tự đặt giá.';
        } else if (status === 409) {
          friendlyMsg =
            beMessage ||
            'Có người đã đặt giá cao hơn hoặc phiên đã thay đổi. Đang tải giá mới nhất...';
          onOutbidRefetch?.();
        } else {
          friendlyMsg =
            beMessage ||
            'Không thể kết nối đến máy chủ. Vui lòng bấm thử lại.';
        }

        setErrorMessage(friendlyMsg);
        toast.error(friendlyMsg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isFormLocked,
      isSubmitting,
      amountInput,
      minBidAmount,
      auction.id,
      idempotencyKey,
      onBidSuccess,
      onOutbidRefetch,
      onOpenDepositModal,
    ]
  );

  const wrapperClass = embedded
    ? `pt-4 border-t border-hairline space-y-4 ${className}`
    : `bg-surface border border-hairline rounded-2xl shadow-xs p-5 sm:p-6 space-y-4 ${className}`;

  return (
    <div className={wrapperClass}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">
          Mức giá trả tiếp theo
        </span>
        <span className="text-xs sm:text-sm text-muted">
          Tối thiểu:{' '}
          <strong className="num text-ink font-bold">
            {formatVnd(minBidAmount)}
          </strong>
        </span>
      </div>

      {/* Guest Mode */}
      {isGuest && (
        <div className="p-4 bg-surface-low border border-hairline rounded-xl text-center space-y-3">
          <p className="text-sm text-muted">
            Bạn cần đăng nhập tài khoản để tham gia đặt giá phiên đấu giá này.
          </p>
          <Link
            to={`/login?redirect=${encodeURIComponent(`/auctions/${auction.id}`)}`}
            className="w-full h-12 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="h-4 w-4 stroke-[1.75]" />
            <span>Đăng nhập để đặt giá</span>
          </Link>
        </div>
      )}

      {/* Admin Lock */}
      {!isGuest && isAdmin && (
        <div className="flex items-center gap-2.5 p-4 bg-surface-low border border-hairline rounded-xl text-ink text-sm">
          <Lock className="h-4 w-4 text-muted shrink-0 stroke-[1.75]" />
          <span>
            Tài khoản Quản trị viên chỉ có quyền xem giám sát, không thể nộp cọc
            hoặc đặt giá.
          </span>
        </div>
      )}

      {/* Seller Lock */}
      {!isGuest && !isAdmin && isSeller && (
        <div className="flex items-center gap-2.5 p-4 bg-surface-low border border-hairline rounded-xl text-ink text-sm">
          <Lock className="h-4 w-4 text-muted shrink-0 stroke-[1.75]" />
          <span>Bạn là người bán phiên đấu giá này (không thể tự đặt giá).</span>
        </div>
      )}

      {/* Leading-Bidder Lock (Mandatory Guardrail per DESIGN.md) */}
      {!isGuest && !isAdmin && !isSeller && isLeading && isActive && !isExpired && (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 p-4 bg-emerald-soft border border-emerald-border rounded-xl text-emerald-strong text-sm">
            <UserCheck className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.75]" />
            <div>
              <div className="font-bold">Bạn đang dẫn đầu</div>
              <div className="mt-0.5 text-xs sm:text-sm opacity-90">
                Lượt trả giá của bạn hiện cao nhất. Nút đặt giá được khóa để
                tránh tự vượt giá.
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="w-full h-12 px-4 rounded-xl bg-surface-container border border-hairline text-muted text-sm font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Lock className="h-4 w-4 stroke-[1.75]" />
            <span>Đặt giá ngay (Bạn đang dẫn đầu)</span>
          </button>
        </div>
      )}

      {/* Non-Active or Expired Lock */}
      {!isGuest && !isAdmin && !isSeller && (!isActive || isExpired) && (
        <div className="flex items-center gap-2.5 p-4 bg-surface-low border border-hairline rounded-xl text-muted text-sm">
          <Info className="h-4 w-4 shrink-0 stroke-[1.75]" />
          <span>
            {auction.status === 'PENDING'
              ? 'Phiên đấu giá chưa mở. Vui lòng chờ đến giờ mở phiên.'
              : auction.status === 'INITIALIZING'
              ? 'Hệ thống đang khởi tạo phiên đấu giá.'
              : 'Phiên đấu giá đã kết thúc hoặc đã bị hủy.'}
          </span>
        </div>
      )}

      {/* Deposit Required Lock */}
      {needsDeposit && (
        <div className="p-4 bg-amber-soft border border-amber-border rounded-xl space-y-3">
          <div className="text-xs sm:text-sm text-amber-strong">
            <p className="font-bold">Yêu cầu đặt cọc trước khi đấu giá</p>
            <p className="mt-0.5 opacity-90">
              Bạn cần nộp tiền cọc{' '}
              <strong className="num">
                {formatVnd(depositAmount || auction.depositAmount || '0')}
              </strong>{' '}
              để mở khóa quyền đặt giá.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDepositModal}
            className="w-full h-11 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Lock className="h-4 w-4 stroke-[2]" />
            <span>Thanh toán cọc để mở khóa đấu giá</span>
          </button>
        </div>
      )}

      {/* Active Bidding Form */}
      {!isFormLocked && (
        <form onSubmit={handleSubmitBid} className="space-y-4">
          {/* Amount Input with BigInt Stepper Controls (- / +) */}
          <div className="space-y-2">
            <div className="flex items-center border border-outline rounded-xl bg-surface overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 transition-all">
              <button
                type="button"
                onClick={handleDecreaseBid}
                disabled={!canDecreaseBid}
                aria-label="Giảm 1 bước giá"
                className="w-12 h-12 flex items-center justify-center bg-surface-low hover:bg-primary-container text-ink border-r border-hairline disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Minus className="h-4 w-4 stroke-[2]" />
              </button>

              <div className="flex-1 relative">
                <input
                  id="bid-amount-input"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  disabled={isSubmitting}
                  placeholder={minBidAmount}
                  aria-label="Số tiền đặt (VND)"
                  className="num w-full h-12 px-3 bg-transparent text-center text-lg font-extrabold text-ink focus:outline-none disabled:opacity-60"
                />
              </div>

              <button
                type="button"
                onClick={handleIncreaseBid}
                disabled={isSubmitting}
                aria-label="Tăng 1 bước giá"
                className="w-12 h-12 flex items-center justify-center bg-surface-low hover:bg-primary-container text-ink border-l border-hairline disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Plus className="h-4 w-4 stroke-[2]" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-muted px-0.5">
              <span>Giá trị hiển thị</span>
              <span className="num font-bold text-primary text-sm">
                {formatVnd(amountInput || '0')}
              </span>
            </div>
          </div>

          {/* Quick Increment Pills */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickStepSelect(quickSteps.step1)}
              disabled={isSubmitting}
              className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                amountInput === quickSteps.step1
                  ? 'bg-primary-container border-primary text-on-primary-container font-bold'
                  : 'bg-surface-low border-hairline text-ink hover:border-primary'
              }`}
            >
              <span className="block text-xs font-bold">+1 bước</span>
              <span className="num block text-xs text-muted mt-0.5 font-semibold">
                {formatVnd(quickSteps.step1)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickStepSelect(quickSteps.step2)}
              disabled={isSubmitting}
              className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                amountInput === quickSteps.step2
                  ? 'bg-primary-container border-primary text-on-primary-container font-bold'
                  : 'bg-surface-low border-hairline text-ink hover:border-primary'
              }`}
            >
              <span className="block text-xs font-bold">+2 bước</span>
              <span className="num block text-xs text-muted mt-0.5 font-semibold">
                {formatVnd(quickSteps.step2)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickStepSelect(quickSteps.step5)}
              disabled={isSubmitting}
              className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                amountInput === quickSteps.step5
                  ? 'bg-primary-container border-primary text-on-primary-container font-bold'
                  : 'bg-surface-low border-hairline text-ink hover:border-primary'
              }`}
            >
              <span className="block text-xs font-bold">+5 bước</span>
              <span className="num block text-xs text-muted mt-0.5 font-semibold">
                {formatVnd(quickSteps.step5)}
              </span>
            </button>
          </div>

          {errorMessage && (
            <div
              className="flex items-start gap-2 p-3.5 bg-danger-soft border border-danger-border rounded-xl text-danger-strong text-xs sm:text-sm"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              className="flex items-center gap-2 p-3.5 bg-emerald-soft border border-emerald-border rounded-xl text-emerald-strong text-xs sm:text-sm font-semibold"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75]" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Primary 48px Bid CTA */}
          <button
            type="submit"
            disabled={isSubmitting || !amountInput}
            className="w-full h-12 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin stroke-[2]" />
                <span>Đang xử lý đặt giá...</span>
              </>
            ) : (
              <>
                <Gavel className="h-4 w-4 stroke-[2]" />
                <span>
                  Đặt Giá Ngay —{' '}
                  <span className="num">
                    {formatVnd(amountInput || minBidAmount)}
                  </span>
                </span>
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
};
