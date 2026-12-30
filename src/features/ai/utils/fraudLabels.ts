import type { FraudCaseStatus } from '../../../api/ai.api.ts';
import { formatVnd } from '../../../lib/money.ts';

export type RecommendationDisplaySource =
  | 'hybrid'
  | 'cold_start'
  | 'content'
  | 'fallback'
  | 'category';

export const RECOMMENDATION_SOURCE_LABELS: Record<
  RecommendationDisplaySource,
  { label: string; description: string }
> = {
  hybrid: {
    label: 'AI cá nhân hóa',
    description: 'Đề xuất dựa trên lịch sử xem, quan tâm và đấu giá của bạn',
  },
  cold_start: {
    label: 'Phổ biến gần đây',
    description: 'Các phiên đang được nhiều người quan tâm nhất trên sàn',
  },
  content: {
    label: 'Tương tự theo nội dung',
    description: 'Đề xuất bởi AI dựa trên độ tương đồng sản phẩm (TF-IDF)',
  },
  fallback: {
    label: 'Sắp kết thúc',
    description: 'Danh sách dự phòng ưu tiên phiên cùng danh mục và sắp đóng',
  },
  category: {
    label: 'Cùng danh mục',
    description: 'Các phiên đấu giá liên quan đang mở hoặc sắp diễn ra',
  },
};

export const FRAUD_REASON_LABELS: Record<string, string> = {
  high_seller_concentration: 'Tập trung đặt giá bất thường cho cùng 1 người bán',
  high_bidding_ratio: 'Chiếm tỷ trọng lượt đặt giá quá cao trong phiên',
  low_winning_ratio: 'Tỷ lệ thắng lịch sử rất thấp dù tham gia nhiều phiên',
  early_bidding: 'Đặt giá kích hoạt từ rất sớm trong phiên',
  late_bidding: 'Đẩy giá kéo dài tới giai đoạn cuối phiên',
  high_auction_bid_volume: 'Tổng lượt đặt giá của phiên cao bất thường so với cùng danh mục',
  unusual_starting_price: 'Giá khởi điểm có tín hiệu bất thường',
  unusual_auction_duration: 'Thời lượng phiên bất thường',
  successive_outbidding: 'Tự vượt giá liên tiếp',
  model_threshold_exceeded: 'Điểm rủi ro mô hình ML vượt ngưỡng cảnh báo',
};

export function getFraudReasonLabel(code: string): string {
  return FRAUD_REASON_LABELS[code] ?? code;
}

export const FRAUD_STATUS_META: Record<
  FraudCaseStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'Chờ duyệt',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
  },
  CONFIRMED: {
    label: 'Xác nhận gian lận',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
  },
  DISMISSED: {
    label: 'Đã bỏ qua',
    badgeClass: 'bg-surface-low text-muted border-hairline',
  },
};

export const FRAUD_FEATURE_LABELS: Record<string, string> = {
  bidder_tendency: 'Mức tập trung vào 1 người bán',
  bidding_ratio: 'Tỷ trọng lượt đặt giá trong phiên',
  last_bidding: 'Tiến độ lượt đặt giá cuối',
  auction_bids: 'Mật độ lượt đặt giá so với danh mục',
  auction_starting_price: 'Giá khởi điểm',
  early_bidding: 'Tín hiệu đặt giá sớm',
  winning_ratio: 'Tỷ lệ thắng lịch sử',
  auction_duration: 'Thời lượng phiên',
  successive_outbidding: 'Tự vượt giá liên tiếp',
};

export function formatFraudFeatureValue(
  key: string,
  value: number | null | undefined
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return key === 'successive_outbidding'
      ? 'Không áp dụng (hệ thống đã chặn)'
      : 'Chưa đủ dữ liệu';
  }

  switch (key) {
    case 'bidder_tendency':
    case 'bidding_ratio':
    case 'last_bidding':
    case 'winning_ratio':
      return `${(value * 100).toFixed(1)}%`;
    case 'early_bidding':
      return value === 0 || value === 1
        ? value === 1
          ? 'Có (trong 25% đầu phiên)'
          : 'Không'
        : `${(value * 100).toFixed(1)}% tiến độ`;
    case 'auction_bids':
      return `${value.toFixed(2)}x trung bình danh mục`;
    case 'auction_starting_price':
      if (value >= 1000) {
        return formatVnd(String(Math.round(value)));
      }
      return value.toFixed(2);
    case 'auction_duration': {
      const hours = value > 200 ? value / 3600 : value;
      if (hours >= 1) {
        return `${hours.toFixed(1)} giờ`;
      }
      return `${Math.round(hours * 60)} phút`;
    }
    default:
      return value.toFixed(4);
  }
}
