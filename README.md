# Online Auction Web (`online-auction-web`)

Frontend Web client cho nền tảng đấu giá trực tuyến **AuctionHub**, xây dựng bằng React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, Redux Toolkit, Axios, Socket.IO Client, React Hook Form + Zod (`@hookform/resolvers`) và Sonner.

---

## 1. Tài liệu chuẩn dự án (`docs/`)

- **[docs/DESIGN.md](docs/DESIGN.md)** — Quy chuẩn hệ thống thiết kế Editorial Marketplace & Real-Time Bidding (9 token màu, typography `Plus Jakarta Sans` + `JetBrains Mono`, Sticky Top Navbar 64px, hairline borders, quy chuẩn Anti-Patterns & Guardrails).
- **[docs/design/](docs/design/)** — Mockup HTML & ảnh tham khảo bố cục Tailwind/spacing cho từng màn hình Web (chỉ dùng làm tham chiếu layout/styling, giữ nguyên logic API/hooks/Redux/BigInt/Socket).
- **[docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md)** — Hướng dẫn khởi chạy Backend local bằng Docker, tài khoản seed dev, cổng REST/Socket và 6 điểm lưu ý tích hợp FE.
- **[docs/online-auction-frontend-plan.md](docs/online-auction-frontend-plan.md)** — Kế hoạch kiến trúc, backlog & tiêu chí nghiệm thu toàn dự án.

---

## 2. Yêu cầu & Tech Stack

- **Node.js**: `>= 24.x` (`< 25`)
- **Package Manager**: `npm`
- **Build tool**: Vite 8 + TypeScript
- **Styling & UI**: Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react` + `sonner`
- **Routing**: `react-router-dom` v7 với Route Guards (`ProtectedRoute`, `RoleRoute`, `AnonymousRoute`)
- **Server State**: `@tanstack/react-query` v5
- **Client State**: `@reduxjs/toolkit` + `react-redux`
- **HTTP Client**: `axios` với cơ chế Single-Flight Refresh Token (Promise Lock Mutex) và `normalizeError`
- **Realtime**: `socket.io-client` (Singleton namespaces `/auctions` & `/notifications`)
- **Form & Validation**: `react-hook-form` + `@hookform/resolvers` + `zod`
- **Contract Type Generation**: `openapi-typescript`

---

## 3. Cấu trúc thư mục

```text
online-auction-web/
├── .github/
│   ├── workflows/ci.yml        # GitHub Actions CI (typecheck, lint, build)
│   └── copilot-instructions.md
├── contracts/                  # Contract gốc từ Backend (OpenAPI JSON + socket.json)
├── docs/                       # DESIGN.md, design/*, FE-QUICKSTART.md, online-auction-frontend-plan.md
├── scripts/
│   ├── sync-contracts.mjs      # Script đồng bộ & sinh types tự động
│   └── test-*.mjs              # Platform & domain verification test suites
├── src/
│   ├── api/                    # Lớp HTTP client & domain APIs (client.ts, auth.api.ts, ...)
│   ├── components/             # UI components dùng chung
│   │   ├── common/             # AppImage, AppToaster, EmptyState, ErrorBoundary, ErrorState, NotFoundPage, Skeleton, StatusBadge, statusMaps
│   │   └── layout/             # RootLayout, MainLayout, AuthLayout, AdminLayout, Navbar
│   ├── contracts/              # Types tự động sinh từ OpenAPI Backend
│   │   ├── api.generated.ts    # Types hợp nhất của toàn bộ microservices
│   │   ├── openapi/*.json      # Bản sao OpenAPI JSON từ BE
│   │   └── socket.json         # Quy ước sự kiện Socket.IO
│   ├── features/               # Module nghiệp vụ theo domain (*Page.tsx đặt trực tiếp trong domain)
│   │   ├── admin/              # AdminDashboardPage.tsx (Admin Console)
│   │   ├── auctions/           # AuctionListPage.tsx, AuctionDetailPage.tsx, seller/CreateAuctionPage.tsx, components/, hooks/, mocks/, utils/
│   │   ├── auth/               # LoginPage.tsx, RegisterPage.tsx, ProfilePage.tsx, hooks/, services/
│   │   ├── home/               # HomePage.tsx
│   │   ├── notifications/      # NotificationPage.tsx, components/, hooks/, utils/
│   │   ├── orders/             # OrderListPage.tsx, OrderDetailPage.tsx, components/, hooks/, utils/
│   │   ├── payments/           # PaymentPanel.tsx, PaymentReturnPage.tsx, hooks/, utils/
│   │   └── products/           # ProductListPage.tsx, ProductDetailPage.tsx, seller/SellerProductsPage.tsx, seller/ProductFormPage.tsx, components/, hooks/, utils/
│   ├── lib/                    # Helpers lõi: idempotency.ts, money.ts (BigInt), queryClient.ts, redirect.ts, socket.ts, time.ts, tokenStorage.ts
│   ├── routes/
│   │   ├── Guards.tsx          # ProtectedRoute, RoleRoute, AnonymousRoute
│   │   └── router.tsx          # Cấu hình React Router (RootLayout, AuthLayout, AdminLayout, MainLayout)
│   ├── store/                  # Redux Toolkit store (authSlice, uiSlice)
│   ├── App.tsx                 # Gắn RouterProvider
│   ├── index.css               # Tailwind CSS v4 @theme tokens (DESIGN.md) & .num utility
│   └── main.tsx                # Bootstrap React app, QueryClient & Socket wiring
├── .env.example                # Mẫu biến môi trường
├── index.html                  # lang="vi", Google Fonts (Plus Jakarta Sans & JetBrains Mono)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. Biến môi trường (`.env`)

Sao chép file `.env.example` thành `.env`:

```bash
cp .env.example .env
```

| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080` | Địa chỉ KrakenD API Gateway |
| `VITE_SOCKET_AUCTION_URL` | `http://localhost:3003/auctions` | WebSocket trực tiếp tới Auction Service |
| `VITE_SOCKET_NOTIF_URL` | `http://localhost:3006/notifications` | WebSocket trực tiếp tới Notification Service |
| `VITE_ENABLE_VNPAY` | `false` | Bật/tắt phương thức thanh toán VNPay |

> **Lưu ý Realtime WebSocket:** KrakenD CE không forward WebSocket. Client kết nối trực tiếp tới cổng service `:3003` và `:3006` với handshake `auth: { token: accessToken }`. Xem chi tiết tại [docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md).

---

## 5. Hướng dẫn chạy và kiểm tra

### 5.1 Cài đặt dependencies

```bash
npm install
```

### 5.2 Đồng bộ Types từ Backend Contracts

Khi Backend cập nhật file OpenAPI hoặc WebSocket contract trong `contracts/`:

```bash
npm run contracts:sync
```

### 5.3 Kiểm tra kiểu dữ liệu, Lint & Smoke Tests

```bash
npm run typecheck
npm run lint
npm run test:platform
```

### 5.4 Chạy môi trường phát triển (Dev)

```bash
npm run dev
```

Truy cập giao diện tại: `http://localhost:5173`.

### 5.5 Build Production

```bash
npm run build
```

---

## 6. Quy ước kỹ thuật & Design System cốt lõi

1. **Design System ([docs/DESIGN.md](docs/DESIGN.md)):** Nền Warm Alabaster (`#F7F6F2`), surface trắng tinh (`#FFFFFF`), viền `1px solid #E2DFD7` (`hairline`), màu nhấn Signal Vermilion (`#D9381E`), Light Mode only. Dùng `.num` (`JetBrains Mono` + `tabular-nums`) cho mọi giá tiền VND, countdown và ID; dùng `StatusBadge` để hiển thị nhãn tiếng Việt (cấm raw enum tiếng Anh).
2. **Tiền tệ VND (`src/lib/money.ts`):** Sử dụng chuỗi số nguyên và tính toán hoàn toàn bằng `BigInt`. Không dùng kiểu `number` của JS để tránh mất độ chính xác.
3. **Thời gian (`src/lib/time.ts`):** Mọi thời gian gửi lên API phải ở chuẩn ISO 8601 UTC (`toUtcIso`). Đồng hồ đếm ngược tính trực tiếp từ độ lệch thời gian UTC so với hiện tại.
4. **Idempotency-Key (`src/lib/idempotency.ts`):** Bắt buộc cho `POST /api/auctions`, `POST /api/auctions/{id}/bids`, `POST /api/payments`. Sinh UUID v4 và giữ nguyên key khi user retry do lỗi mạng.
5. **Single-Flight Refresh Token & Error Normalization (`src/api/client.ts`):** Axios interceptor tích hợp khóa Promise (Mutex) khi gặp `401` và chuẩn hóa lỗi (`ApiError`), bao gồm cả response `401`/`403` body rỗng từ KrakenD và lỗi mạng `ERR_NETWORK`.
6. **REST là nguồn sự thật, Socket chỉ để cập nhật tức thời:** Khi Socket kết nối lại (`reconnect`), hệ thống tự động kích hoạt `queryClient.invalidateQueries()` để kéo lại dữ liệu mới nhất từ REST; phòng đấu giá luôn kiểm tra `incoming.version > current.version`.
