import React from 'react';
import type { Order, Payment } from '@/contracts/api.generated';
import { formatLocalTime } from '@/lib/time';
import { resolvePaymentMethod } from '@/features/payments/utils/paymentHelpers';
import { Check, Clock, CreditCard, PackageCheck, Trophy, X } from 'lucide-react';

export interface OrderProgressStepperProps {
  order: Order;
  payment?: Payment | null;
  className?: string;
}

type StepState = 'completed' | 'current' | 'upcoming' | 'cancelled';

interface StepItem {
  key: string;
  title: string;
  subtitle: string;
  state: StepState;
  icon: React.ReactNode;
}

export const OrderProgressStepper: React.FC<OrderProgressStepperProps> = ({
  order,
  payment,
  className = '',
}) => {
  const isPaid = order.status === 'PAID';
  const isCompleted = order.status === 'COMPLETED';
  const isCancelled = order.status === 'CANCELLED';
  const isPaidOrCompleted = isPaid || isCompleted;

  const paymentMethod = resolvePaymentMethod(payment ?? undefined);
  const paymentPaidAt = payment
    ? (payment as Payment & { paidAt?: string; updatedAt?: string }).paidAt ||
      (payment as Payment & { updatedAt?: string }).updatedAt
    : undefined;

  const pendingPaymentSubtitle = (() => {
    if (isPaidOrCompleted) return 'Đã hoàn tất bước thanh toán';
    if (payment?.status === 'PENDING' && paymentMethod === 'COD') {
      return 'Đang chờ Quản trị viên xác nhận thu tiền COD';
    }
    if (payment?.status === 'PENDING' && paymentMethod === 'VNPAY') {
      return 'Đang chờ hoàn tất giao dịch qua cổng VNPay';
    }
    if (payment?.status === 'EXPIRED') {
      return 'Giao dịch trước đã hết hạn — có thể tạo lại';
    }
    if (payment?.status === 'FAILED') {
      return 'Giao dịch trước thất bại — vui lòng thử lại';
    }
    return 'Vui lòng chọn COD hoặc VNPay';
  })();

  const steps: StepItem[] = isCancelled
    ? [
        {
          key: 'won',
          title: '1. Thắng đấu giá & Tạo đơn',
          subtitle: order.createdAt
            ? formatLocalTime(order.createdAt)
            : 'Đã tạo đơn hàng',
          state: 'completed',
          icon: <Check className="h-4 w-4 stroke-[2.5]" />,
        },
        {
          key: 'cancelled',
          title: '2. Đơn hàng đã hủy',
          subtitle: order.updatedAt
            ? `Cập nhật: ${formatLocalTime(order.updatedAt)}`
            : 'Không thể tiếp tục thanh toán',
          state: 'cancelled',
          icon: <X className="h-4 w-4 stroke-[2.5]" />,
        },
      ]
    : [
        {
          key: 'won',
          title: '1. Thắng đấu giá',
          subtitle: order.createdAt
            ? formatLocalTime(order.createdAt)
            : 'Đã tạo đơn hàng',
          state: 'completed',
          icon: <Trophy className="h-4 w-4 stroke-[2.25]" />,
        },
        {
          key: 'pending_payment',
          title: '2. Chờ thanh toán',
          subtitle: pendingPaymentSubtitle,
          state: isPaidOrCompleted ? 'completed' : 'current',
          icon: isPaidOrCompleted ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <Clock className="h-4 w-4 stroke-[2.25]" />
          ),
        },
        {
          key: 'paid',
          title: '3. Đã thanh toán',
          subtitle: isPaidOrCompleted
            ? paymentPaidAt
              ? formatLocalTime(paymentPaidAt)
              : 'Hệ thống đã xác nhận thanh toán'
            : 'Chờ ghi nhận thanh toán',
          state: isPaidOrCompleted ? 'completed' : 'upcoming',
          icon: isPaidOrCompleted ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <CreditCard className="h-4 w-4 stroke-[1.75]" />
          ),
        },
        {
          key: 'completed',
          title: '4. Hoàn tất đơn hàng',
          subtitle: isCompleted
            ? order.updatedAt
              ? formatLocalTime(order.updatedAt)
              : 'Đơn hàng đã hoàn tất'
            : 'Hoàn tất sau khi xác nhận',
          state: isCompleted ? 'completed' : 'upcoming',
          icon: isCompleted ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <PackageCheck className="h-4 w-4 stroke-[1.75]" />
          ),
        },
      ];

  const badgeStyle = (state: StepState) => {
    switch (state) {
      case 'completed':
        return 'bg-emerald-strong text-white border-emerald-strong';
      case 'current':
        return 'bg-primary text-white border-primary ring-4 ring-primary-container';
      case 'cancelled':
        return 'bg-danger-strong text-white border-danger-strong ring-4 ring-danger-soft';
      default:
        return 'bg-surface-low text-subtle border-outline';
    }
  };

  const titleStyle = (state: StepState) => {
    switch (state) {
      case 'completed':
        return 'text-ink font-bold';
      case 'current':
        return 'text-primary font-extrabold';
      case 'cancelled':
        return 'text-danger-strong font-extrabold';
      default:
        return 'text-muted font-semibold';
    }
  };

  return (
    <section
      aria-label="Tiến trình xử lý đơn hàng"
      className={`bg-surface border border-hairline rounded-2xl shadow-xs p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-hairline">
        <h2 className="text-sm sm:text-base font-bold text-ink">
          Tiến trình xử lý đơn hàng
        </h2>
        {order.updatedAt && (
          <span className="text-xs text-muted">
            Cập nhật gần nhất:{' '}
            <span className="num font-semibold text-ink">
              {formatLocalTime(order.updatedAt)}
            </span>
          </span>
        )}
      </div>

      <ol
        className={`grid grid-cols-1 gap-4 sm:gap-3 ${
          isCancelled ? 'sm:grid-cols-2' : 'sm:grid-cols-4'
        }`}
      >
        {steps.map((step, index) => {
          const hasNext = index < steps.length - 1;
          const connectorDone =
            step.state === 'completed' && steps[index + 1]?.state !== 'upcoming';

          return (
            <li key={step.key} className="relative flex sm:flex-col items-start sm:items-center sm:text-center gap-3.5 sm:gap-2.5">
              {/* Horizontal connector on sm+ */}
              {hasNext && (
                <div
                  aria-hidden="true"
                  className={`hidden sm:block absolute top-5 left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] h-0.5 ${
                    connectorDone ? 'bg-emerald-strong' : 'bg-hairline'
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${badgeStyle(
                  step.state
                )}`}
              >
                {step.icon}
              </div>

              <div className="min-w-0 space-y-0.5">
                <p className={`text-sm leading-snug ${titleStyle(step.state)}`}>
                  {step.title}
                </p>
                <p
                  className={`text-xs leading-relaxed ${
                    step.state === 'current'
                      ? 'text-primary font-medium'
                      : step.state === 'cancelled'
                      ? 'text-danger-strong font-medium'
                      : 'text-muted'
                  }`}
                >
                  {step.subtitle}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
