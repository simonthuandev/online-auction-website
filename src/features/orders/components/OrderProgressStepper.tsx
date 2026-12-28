import React from 'react';
import type { Order, Payment } from '@/contracts/api.generated';
import { formatLocalTime } from '@/lib/time';
import { resolvePaymentMethod } from '@/features/payments/utils/paymentHelpers';
import { Check, Clock, PackageCheck, Trophy, Truck, X } from 'lucide-react';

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

  const paymentMethod =
    order.paymentMethod ?? resolvePaymentMethod(payment ?? undefined);
  const isCodPending =
    order.status === 'PENDING_PAYMENT' &&
    payment?.status === 'PENDING' &&
    paymentMethod === 'COD';
  const paymentPaidAt =
    order.paidAt ||
    (payment
      ? (payment as Payment & { paidAt?: string; updatedAt?: string }).paidAt ||
        (payment as Payment & { updatedAt?: string }).updatedAt
      : undefined);

  const paymentSubtitle = (() => {
    if (isPaidOrCompleted) {
      return paymentPaidAt
        ? `Đã thanh toán (${formatLocalTime(paymentPaidAt)})`
        : 'Đã hoàn tất thanh toán';
    }
    if (isCodPending) {
      return 'Đã chọn COD — thu tiền khi giao hàng';
    }
    if (payment?.status === 'PENDING' && paymentMethod === 'VNPAY') {
      return 'Đang chờ hoàn tất qua cổng VNPay';
    }
    if (payment?.status === 'EXPIRED') {
      return 'Giao dịch trước đã hết hạn — có thể tạo lại';
    }
    if (payment?.status === 'FAILED') {
      return 'Giao dịch trước thất bại — vui lòng thử lại';
    }
    return 'Chọn Thẻ đã lưu, VNPay hoặc COD';
  })();

  const deliveryState: StepState = isCompleted
    ? 'completed'
    : isPaid || isCodPending
    ? 'current'
    : 'upcoming';

  const deliverySubtitle = (() => {
    if (isCompleted) {
      return order.deliveredAt
        ? `Đã giao: ${formatLocalTime(order.deliveredAt)}`
        : 'Quản trị viên đã xác nhận giao hàng';
    }
    if (isPaid) {
      return 'Đã thanh toán — Chờ Quản trị viên xác nhận giao hàng';
    }
    if (isCodPending) {
      return 'Chờ Quản trị viên xác nhận giao hàng & thu hộ COD';
    }
    return 'Đang chờ hoàn tất thanh toán';
  })();

  const steps: StepItem[] = isCancelled
    ? [
        {
          key: 'won',
          title: '1. Tạo đơn hàng',
          subtitle: order.createdAt
            ? formatLocalTime(order.createdAt)
            : 'Đã tạo đơn hàng',
          state: 'completed',
          icon: <Check className="h-4 w-4 stroke-[2.5]" />,
        },
        {
          key: 'cancelled',
          title: '2. Đơn hàng đã hủy',
          subtitle:
            order.cancellationReason ||
            (order.cancelledAt
              ? `Hủy lúc: ${formatLocalTime(order.cancelledAt)}`
              : 'Đơn hàng đã bị hủy'),
          state: 'cancelled',
          icon: <X className="h-4 w-4 stroke-[2.5]" />,
        },
      ]
    : [
        {
          key: 'won',
          title: '1. Tạo đơn',
          subtitle: order.createdAt
            ? formatLocalTime(order.createdAt)
            : 'Thắng đấu giá & tạo đơn',
          state: 'completed',
          icon: <Trophy className="h-4 w-4 stroke-[2.25]" />,
        },
        {
          key: 'payment',
          title: '2. Thanh toán',
          subtitle: paymentSubtitle,
          state: isPaidOrCompleted || isCodPending ? 'completed' : 'current',
          icon:
            isPaidOrCompleted || isCodPending ? (
              <Check className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Clock className="h-4 w-4 stroke-[2.25]" />
            ),
        },
        {
          key: 'delivery',
          title: '3. Chờ giao hàng',
          subtitle: deliverySubtitle,
          state: deliveryState,
          icon:
            deliveryState === 'completed' ? (
              <Check className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Truck className="h-4 w-4 stroke-[1.9]" />
            ),
        },
        {
          key: 'completed',
          title: '4. Hoàn tất',
          subtitle: isCompleted
            ? order.completedAt
              ? formatLocalTime(order.completedAt)
              : 'Giao dịch hoàn tất'
            : 'Hoàn tất sau khi giao hàng',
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
