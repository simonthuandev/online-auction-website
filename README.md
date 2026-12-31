# Online Auction Web (`online-auction-web`)

Frontend Web client cho nền tảng đấu giá trực tuyến **AuctionHub**, xây dựng bằng React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, Redux Toolkit, Axios, Socket.IO Client, React Hook Form + Zod (`@hookform/resolvers`), React Markdown và Sonner.

Hỗ trợ trọn bộ luồng nghiệp vụ **v0.3** (đấu giá realtime, đặt cọc 4 bậc, thẻ lưu `SavedCard`, chống bắn tỉa `Soft-Close`, đăng ký & duyệt KYC Người bán, giao hàng 4 bước Online/COD + hủy đơn tịch thu cọc) và phân hệ **AI** (Gợi ý đấu giá Hybrid/Carousel/`/recommendations` với fallback `800ms`, Admin Fraud Console `/admin/fraud` tích hợp Random Forest + SHAP và chuông cảnh báo `FRAUD_ALERT` real-time).

---

## 1. Khởi chạy nhanh (Quy trình chuẩn từ số 0)

### Bước 1: Khởi chạy Backend (bắt buộc trước khi mở Web)

Website cần Backend đang chạy tại các cổng `:8080` (KrakenD), `:3003` (Auction Socket), `:3006` (Notification Socket) và `:8000` (AI Service nội bộ).

Xem hướng dẫn đầy đủ từng lệnh clone, Docker, `db:seed:demo` và `db:seed:ai` tại **[docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md)**.

### Bước 2: Cài đặt & chạy Website

```bash
cd online-auction-website
npm ci
cp .env.example .env
npm run dev
```

Mở trình duyệt tại: **`http://localhost:5173`**.

### Bước 3: Đăng nhập thử bằng tài khoản Seed

Mật khẩu chung lấy từ biến **`SEED_PASSWORD`** trong file `online-auction-backend/.env`:
- **Bidder (AI Gợi ý + Đấu giá):** `bidder@auction.test`, `bidder2@auction.test`
- **Seller (Quản lý sản phẩm & phiên):** `seller@auction.test`, `seller2@auction.test`, `seller3@auction.test`
- **Admin (Quản trị & Cảnh báo gian lận `/admin/fraud`):** `admin@auction.test`

---

## 2. Tài liệu chuẩn dự án (`docs/`)

- **[docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md)** — Hướng dẫn dựng Backend từ số 0 bằng Docker, nạp `db:seed:demo` / `db:seed:ai`, tài khoản seed, cổng kết nối, `adb reverse` cho Mobile và xử lý sự cố.
- **[docs/DESIGN.md](docs/DESIGN.md)** — Quy chuẩn thiết kế hệ thống (Auction Trust Light Mode).
- **[docs/design/](docs/design/)** — Mockup HTML & ảnh tham khảo bố cục.
- **[docs/online-auction-frontend-plan.md](docs/online-auction-frontend-plan.md)** — Kế hoạch kiến trúc, backlog & tiêu chí nghiệm thu.

---

## 3. Yêu cầu & Tech Stack

- **Node.js**: `>= 24.x` (`< 25`) & **npm**
- **Core**: React 19 + TypeScript + Vite 8
- **UI & Markdown**: Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react` + `sonner` + `react-markdown` / `remark-gfm`
- **Routing**: `react-router-dom` v7 (`ProtectedRoute`, `RoleRoute`, `AnonymousRoute`)
- **State**: `@tanstack/react-query` v5 (server state) + `@reduxjs/toolkit` (auth/UI state)
- **HTTP & Realtime**: `axios` (Single-Flight Refresh Token Mutex + `normalizeError`) + `socket.io-client` (`/auctions` & `/notifications`)
- **Forms & Contracts**: `react-hook-form` + `zod` + `openapi-typescript`

---

## 4. Cấu trúc thư mục

```text
online-auction-website/
├── .github/
│   ├── workflows/ci.yml        # CI checks (typecheck, lint, build)
│   └── copilot-instructions.md
├── contracts/                  # Contract gốc đồng bộ từ Backend (OpenAPI JSON + socket.json)
├── docs/                       # FE-QUICKSTART.md, DESIGN.md, design/*, frontend plan
├── scripts/
│   ├── sync-contracts.mjs      # Đồng bộ & sinh types từ Backend OpenAPI
│   └── test-*.mjs              # 13 test suites (platform, auth, ..., test-v03, test-ai)
├── src/
│   ├── api/                    # client.ts, ai.api.ts, admin.api.ts, auction.api.ts, auth.api.ts, ...
│   ├── components/
│   │   ├── common/             # AppImage, AppSelect, AppToaster, EmptyState, ErrorState, Skeleton, StatusBadge, ...
│   │   └── layout/             # RootLayout, MainLayout, AuthLayout, AdminLayout, Navbar
│   ├── contracts/              # api.generated.ts & bản sao OpenAPI/socket specs
│   ├── features/
│   │   ├── admin/              # AdminDashboardPage & panels (Category, OrderDelivery, SellerApps, UserManagement, FraudCases, FraudCaseDetailModal)
│   │   ├── ai/                 # RecommendationsPage, RecommendedAuctionsSection, hooks/, utils/ (fallback 800ms, fraudLabels)
│   │   ├── auctions/           # AuctionListPage, AuctionDetailPage, seller/CreateAuctionPage, DepositPayModal, BidBox, ...
│   │   ├── auth/               # LoginPage, RegisterPage, GoogleCallbackPage, ProfilePage, BecomeSellerPage
│   │   ├── home/               # HomePage (tích hợp Carousel "Dành cho bạn")
│   │   ├── notifications/      # NotificationPage, NotificationBell, socket & deep-link helpers
│   │   ├── orders/             # OrderListPage, OrderDetailPage (progress 4 bước)
│   │   ├── payments/           # PaymentPanel, PaymentReturnPage, PaymentMethodsPage (SavedCard)
│   │   └── products/           # ProductListPage, ProductDetailPage, seller/*
│   ├── lib/                    # idempotency.ts, markdown.ts, money.ts (BigInt), queryClient.ts, redirect.ts, socket.ts, time.ts, tokenStorage.ts
│   ├── routes/                 # Guards.tsx, router.tsx
│   ├── store/                  # Redux Toolkit store (authSlice, uiSlice)
│   ├── App.tsx
│   ├── index.css               # Tailwind CSS v4 @theme tokens & .num utility
│   └── main.tsx
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Biến môi trường (`.env`)

Sao chép `.env.example` thành `.env`:

```bash
cp .env.example .env
```

| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080` | Địa chỉ KrakenD API Gateway (dùng chung cho REST & AI) |
| `VITE_SOCKET_AUCTION_URL` | `http://localhost:3003/auctions` | WebSocket trực tiếp tới Auction Service |
| `VITE_SOCKET_NOTIF_URL` | `http://localhost:3006/notifications` | WebSocket trực tiếp tới Notification Service |
| `VITE_ENABLE_VNPAY` | `false` | Bật/tắt phương thức thanh toán VNPay |

> **Lưu ý WebSocket:** KrakenD CE không forward WebSocket nên client kết nối trực tiếp tới `:3003` và `:3006`. Xem chi tiết tại [docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md).

---

## 6. Lệnh kiểm tra, đồng bộ contract & build

```bash
# Đồng bộ TypeScript types từ OpenAPI Backend
npm run contracts:sync

# Kiểm tra TypeScript & ESLint
npm run typecheck
npm run lint

# Chạy toàn bộ 13 suite test (bao gồm v0.3 & AI)
npm run test:platform
npm run test:v03
npm run test:ai

# Chạy dev server (http://localhost:5173)
npm run dev

# Build production
npm run build
```

---

## 7. Quy ước kỹ thuật & Design System cốt lõi

1. **Design System (`src/index.css` — Auction Trust Light Mode):** Nền `#F8F9FF` (`canvas`), surface trắng `#FFFFFF`, viền `1px solid #E2E8F0` (`hairline`), màu nhấn Cobalt Blue `#2563EB` (`primary`), font `Plus Jakarta Sans` / `Inter` kết hợp `.num` (`JetBrains Mono` + `tabular-nums`) cho giá tiền VND, countdown, phần trăm phù hợp và mã ID.
2. **Tiền tệ VND (`src/lib/money.ts`):** Mọi giá tiền là chuỗi số nguyên và tính toán hoàn toàn bằng `BigInt` để tránh mất độ chính xác số thực.
3. **Thời gian (`src/lib/time.ts`):** Thời gian gửi lên API luôn theo chuẩn ISO 8601 UTC (`toUtcIso`).
4. **Idempotency-Key (`src/lib/idempotency.ts`):** Bắt buộc cho `POST /api/auctions`, `POST /api/auctions/{id}/bids`, `POST /api/deposits`, `POST /api/payments`, và `POST /api/events`.
5. **Single-Flight Refresh Token & Error Normalization (`src/api/client.ts`):** Tự động refresh token bằng khóa Promise (Mutex) khi gặp `401`, chuẩn hóa lỗi body rỗng từ KrakenD và đồng bộ role tức thì khi nhận `403` / sự kiện socket.
6. **AI Resilience (`src/features/ai/`):** Gợi ý `/for-me` và `/similar` chỉ gọi cho role `USER` với timeout `800ms` (P08) và tự fallback sang REST công khai khi AI chậm/tắt. Admin Fraud Console (`/admin/fraud`) tuân thủ nguyên tắc **Human-in-the-loop** (không tự động khóa tài khoản).
