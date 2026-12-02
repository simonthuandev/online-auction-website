# Working Agreements & Architecture Rules — Online Auction Web

Repo: `online-auction-web`
Tech stack: **React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + React Router v7 + TanStack Query v5 + Redux Toolkit + Axios + Socket.IO Client + React Hook Form + Zod (`@hookform/resolvers`) + Sonner + Lucide React**.

Tài liệu tham chiếu chuẩn trong repo:
- `docs/DESIGN.md` — Design System & Guardrails bắt buộc (AuctionHub Editorial Marketplace).
- `docs/design/` — Mockup HTML/ảnh tham khảo bố cục Tailwind/spacing cho Web.
- `docs/FE-QUICKSTART.md` — Hướng dẫn dựng Backend Docker & 6 điểm dễ vướng khi tích hợp API/Socket.
- `docs/online-auction-frontend-plan.md` — Kế hoạch thực thi, phạm vi MVP & tiêu chí nghiệm thu.

---

## 1. Development & Verification Commands

```bash
npm run dev               # Khởi chạy Vite dev server (http://localhost:5173)
npm run typecheck         # Kiểm tra kiểu dữ liệu TypeScript (tsc -b) — BẮT BUỘC CHẠY XANH
npm run lint              # Kiểm tra cú pháp và quy chuẩn lint (eslint .)
npm run build             # Build production bundle (tsc -b && vite build)
npm run contracts:sync    # Đọc contracts/openapi/*.json và sinh src/contracts/api.generated.ts
npm run test:platform     # Chạy smoke test các helper lõi, interceptor và logic các module
```

> [!IMPORTANT]
> Mọi thay đổi code hoặc trước khi mở PR phải chạy xanh `npm run typecheck`, `npm run lint`, và `npm run build` (CI tại `.github/workflows/ci.yml` cũng kiểm tra tự động 3 bước này). Tuyệt đối không commit khi có lỗi TypeScript hoặc ESLint.

---

## 2. Cấu trúc Thư mục Chuẩn (Feature-Based)

> Lưu ý: Các trang của từng domain được đặt trực tiếp tại `src/features/<domain>/*Page.tsx` (hoặc `seller/*Page.tsx`), không di chuyển vào thư mục `pages/` để giữ nguyên import và test.

```text
.github/
└── workflows/ci.yml      # GitHub Actions CI (push/PR -> main)
src/
├── api/                  # Axios client (client.ts: single-flight refresh mutex, normalizeError) & *.api.ts
├── contracts/            # api.generated.ts (sinh tự động từ contracts/openapi/*.json), socket.json
├── components/           # UI components dùng chung chuẩn docs/DESIGN.md
│   ├── common/           # AppImage, AppToaster, EmptyState, ErrorBoundary, ErrorState, NotFoundPage, Skeleton, StatusBadge, statusMaps
│   └── layout/           # RootLayout (Socket notif + Sonner), MainLayout, AuthLayout, AdminLayout, Navbar
├── features/             # Chia module theo domain nghiệp vụ
│   ├── admin/            # AdminDashboardPage.tsx (Web Only: Categories, COD Confirm, Roles)
│   ├── auctions/         # AuctionListPage.tsx, AuctionDetailPage.tsx, seller/CreateAuctionPage.tsx, components/, hooks/, mocks/, utils/
│   ├── auth/             # LoginPage.tsx, RegisterPage.tsx, ProfilePage.tsx, hooks/, services/performLogout.ts
│   ├── home/             # HomePage.tsx
│   ├── notifications/    # NotificationPage.tsx, components/, hooks/, utils/
│   ├── orders/           # OrderListPage.tsx, OrderDetailPage.tsx, components/, hooks/, utils/
│   ├── payments/         # PaymentPanel.tsx, PaymentReturnPage.tsx, hooks/, utils/
│   └── products/         # ProductListPage.tsx, ProductDetailPage.tsx, seller/{SellerProductsPage,ProductFormPage}.tsx, components/, hooks/, utils/
├── lib/                  # Helper lõi: money.ts (BigInt), time.ts (UTC), idempotency.ts (UUID v4), socket.ts, queryClient.ts, redirect.ts, tokenStorage.ts
├── routes/               # Guards.tsx (ProtectedRoute, RoleRoute, AnonymousRoute), router.tsx
└── store/                # Redux Toolkit: authSlice.ts, uiSlice.ts
```

---

## 3. Quy chuẩn Thiết kế (`docs/DESIGN.md` & `docs/design/`)

1. **9 Token màu chuẩn (`src/index.css` `@theme`):**
   - `canvas` (`#F7F6F2`), `surface` (`#FFFFFF`), `stone` (`#EFECE6`), `ink` (`#141413`), `muted` (`#5C5C58`), `hairline` (`#E2DFD7`), `vermilion` (`#D9381E`), `emerald` (`#15803D`), `amber` (`#B45309`).
   - **BANNED:** Không dùng `#f8fafc`, `#2563EB` Royal Blue, gradient tím/xanh, bóng đổ mờ (`shadow-lg`/`shadow-xl`) trên card, hoặc emoji thay icon UI.
2. **Typography & `.num`:**
   - UI dùng `Plus Jakarta Sans` (`index.html`), chỉ **Light Mode** (không thêm Dark Mode toggle).
   - Mọi số tiền VND, đồng hồ đếm ngược, bước giá, ID đơn hàng bắt buộc gắn class `.num` (`JetBrains Mono` + `tabular-nums` + `whitespace-nowrap`) để không giật layout và không rớt dòng ký hiệu `₫`.
3. **Hairline Surface & Canonical Shell:**
   - Card/panel dùng `bg-surface border border-hairline rounded-lg` (`1px solid #E2DFD7`).
   - Layout chuẩn tách biệt: `MainLayout` (Sticky Top Navbar `64px`, `max-w-[1360px]`, 5 link `Khám phá` → `Đấu giá` → `Sản phẩm` → `Đơn hàng` → `Kênh người bán` [SELLER] + `Quản trị` [ADMIN]), `AuthLayout` (`/login`, `/register`, không Sticky Navbar), `AdminLayout` (`/admin/*`, Admin Topbar + Sidebar 3 mục MVP).
   - User Dropdown chỉ có đúng 4 mục: `"Hồ sơ cá nhân"`, `"Đơn hàng của tôi"`, `"Kênh người bán"` (chỉ `SELLER`), và `"Đăng xuất"`.
4. **Cấm hiển thị Raw Enum:**
   - Dùng `StatusBadge` / `getStatusMeta` / `getRoleLabel` (`src/components/common/`) để ánh xạ 100% enum sang tiếng Việt tự nhiên.
5. **Quy tắc tham chiếu HTML (`docs/design/`):**
   - Các file `docs/design/*/code.html` chỉ dùng để tham chiếu layout/spacing Tailwind. Không đưa copy giả ngoài phạm vi Backend MVP (không cọc 10%, không nút "Đánh dấu tất cả đã đọc", không KYC/2FA, Admin đúng 3 module).

---

## 4. Quy chuẩn Lập trình Phòng thủ & Độc lập Backend (BẮT BUỘC)

Frontend phải chạy mượt mà, **không bao giờ bị văng app (zero-crash)** ngay cả khi Backend chưa bật, đang kiểm thử hoặc API trả dữ liệu rỗng:

1. **Null Safety & Safe Navigation:**
   - Luôn dùng Optional Chaining (`?.`) và Nullish Coalescing (`??`) cho mọi dữ liệu lấy từ API.
   - Text fallback: `item.title ?? 'Chưa có tiêu đề'`, `user.name ?? 'Người dùng'`, `product.description || 'Chưa có mô tả'`.
   - List fallback: Luôn fallback mảng rỗng `(data?.items ?? []).map(...)`. Cấm viết `data.items.map(...)`.
   - Money: Không truyền trực tiếp giá trị rỗng vào format tiền: `formatVnd(price ?? '0')` hoặc hiển thị `"0 ₫"`.
   - Date: Kiểm tra tồn tại trước khi parse: `time ? formatLocalTime(time) : 'Chưa cập nhật'`.
   - Image fallback: Dùng `AppImage` (`src/components/common/AppImage.tsx`) hoặc luôn có placeholder mặc định khi `thumbnail`/`avatarUrl` là `null` và xử lý `onError`.
2. **Đủ 4 trạng thái UI chuẩn (`loading`, `empty`, `error`, `404`):**
   - **Loading:** Dùng `Skeleton` / `SkeletonCard` (`bg-stone`), không để màn hình trống trơn.
   - **Empty:** Dùng `EmptyState` (`src/components/common/EmptyState.tsx`) với thông điệp rõ ràng.
   - **Error / Offline:** Dùng `ErrorState` (`src/components/common/ErrorState.tsx`) kèm nút **"Thử lại"** gọi `refetch()`. Lớp `normalizeError` trong `src/api/client.ts` xử lý cả HTTP `401`/`403` body rỗng từ KrakenD và lỗi `ERR_NETWORK`.
   - **404 / Crash:** Bọc route trong `ErrorBoundary` và fallback `<NotFoundPage />`.
3. **Mock Data Fixtures:**
   - Khi Backend chưa sẵn sàng, dùng mock fixtures tại `src/features/<feature>/mocks/` làm `initialData` hoặc fallback để dev giao diện độc lập.

---

## 5. Ràng buộc Nghiệp vụ & Khớp Hợp đồng Backend

1. **Contract-First:**
   - Tất cả kiểu dữ liệu DTO/Model lấy từ `src/contracts/api.generated.ts`. Không tự định nghĩa lại types trùng với contract Backend.
   - Không sửa tay file `api.generated.ts`. Khi có thay đổi hợp đồng, cập nhật `contracts/openapi/*.json` rồi chạy `npm run contracts:sync`.
2. **Tiền tệ VND (BigInt):**
   - Tiền tệ là chuỗi số nguyên VND (`string`), không dùng `number` JS để tránh sai số thập phân.
   - Mọi tính toán cộng bước giá, so sánh giá dùng `src/lib/money.ts` (`addVnd`, `compareVnd`).
3. **Thời gian ISO UTC:**
   - Backend lưu và trả ISO UTC. Mọi input gửi lên BE phải đổi qua `.toISOString()`.
4. **Idempotency-Key:**
   - Bắt buộc gắn header `Idempotency-Key` (UUID v4 từ `src/lib/idempotency.ts`) cho `POST /api/auctions`, `POST /api/auctions/{id}/bids`, `POST /api/payments`.
5. **Đăng xuất (`POST /api/auth/logout`):**
   - Phải gửi body `{ refreshToken: string }` trước khi xóa token ở client.
6. **Socket.IO:**
   - **Không đi qua gateway :8080**. Kết nối trực tiếp:
     - `auctionSocket`: `http://localhost:3003/auctions`
     - `notifSocket`: `http://localhost:3006/notifications`
   - Nhớ lọc `payload.version > current.version` trước khi cập nhật state đấu giá.
7. **Người dẫn đầu đấu giá:**
   - Schema `Auction` không có trường `leadingBidderId`. FE xác định người dẫn đầu qua `bids[0]?.bidderId` từ `GET /api/auctions/{id}/bids` hoặc event `auction:bid_updated`. Nếu trùng user hiện tại thì khóa nút bid (tránh 409).

---

## 6. Quy tắc Git & Pull Request

- Branch naming: `feat/<scope>/<issue>-<slug>` (ví dụ: `feat/auction/WEB-AUC-01-auction-list`).
- Commit message: Tuân theo Conventional Commits (`feat: ...`, `fix: ...`, `chore: ...`).
- **Merge trực tiếp vào nhánh `main`** qua Pull Request (dự án không dùng nhánh `dev`).
