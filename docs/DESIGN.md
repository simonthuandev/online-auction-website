# DESIGN.md — AuctionHub (Editorial Marketplace & Real-Time Bidding)

## 1. Visual Theme & Atmosphere
- **Mood:** Crisp, trustworthy, high-craft modern auction house (inspired by Catawiki and StockX), NOT a generic blue-and-white SaaS dashboard.
- **Taste Dials:** Density: 6/10 (Data-rich bidding & order tables without clutter) | Variance: 6/10 (Asymmetric 7/5 split on live auction & order detail screens) | Motion: 5/10 (Snappy, tactile mechanical feedback on live price ticks).
- **Surface Philosophy:** Warm alabaster paper canvas paired with crisp `1px` hairline borders instead of heavy blurred drop shadows. Product photography is the visual anchor.

## 2. Color Palette & Roles
Use these exact 9 semantic Tailwind tokens (`canvas`, `surface`, `stone`, `ink`, `muted`, `hairline`, `vermilion`, `emerald`, `amber`) in `tailwind.config.ts` and NativeWind — avoid Material 3 or generic blue/slate palettes:
- **Warm Alabaster (`canvas`: `#F7F6F2`)** — Primary page background canvas (eliminates sterile blue-grey AI look).
- **Pure Crisp White (`surface`: `#FFFFFF`)** — Elevated surface for active bidding dock, forms, top navbar, and auction cards.
- **Warm Stone (`stone`: `#EFECE6`)** — Secondary surface for image placeholders, category filter pills, and table headers.
- **Obsidian Ink (`ink`: `#141413`)** — Primary headings, current bid prices, standard navigation links, and primary neutral actions (never pure `#000000`).
- **Muted Slate (`muted`: `#5C5C58`)** — Secondary labels, timestamps, masked bidder names, and metadata.
- **Hairline Border (`hairline`: `#E2DFD7`)** — `1px solid` structural dividers separating grid items, bid history rows, and sticky headers.
- **Signal Vermilion (`vermilion`: `#D9381E`)** — Single high-priority accent color (<80% saturation) reserved strictly for primary "Đặt giá ngay" CTAs, "Đang diễn ra" live indicators, active nav items, and urgent countdowns (< 1 minute).
- **Emerald Verified (`emerald`: `#15803D`)** — Semantic success for "Bạn đang dẫn đầu" (Leading), verified badges, and paid status.
- **Amber Reserve (`amber`: `#B45309`)** — Semantic warning for "Bị vượt giá" (Outbid) and "Chờ thanh toán" states.

## 3. Typography Rules
- **Primary Sans (`Plus Jakarta Sans` or `Geist`):** Used for all Vietnamese UI labels, navigation, and product titles. Tight tracking (`-0.02em`) on headings; visual hierarchy achieved via font weight (`600`/`700`) and contrast rather than oversized text.
- **Numeric & Live Data (`JetBrains Mono` with `font-variant-numeric: tabular-nums`):** MANDATORY for all VND currency amounts (`15.500.000 ₫`), countdown timers (`00 : 14 : 52`), bid increments, and order IDs so live ticks never cause layout shift.
- **Readability:** Minimum `14px` body text on mobile, `15px` on desktop; line-height `1.5`. All status badges use natural Vietnamese labels (no raw uppercase English database enums like `PENDING_PAYMENT` or `IN_AUCTION` in UI text).

## 4. Canonical Sticky Top Navbar Specification
*Applies to all standard Web pages (excluding Login/Register and Admin Console).*

- **Dimensions & Surface:**
  - Height: Fixed `64px` (`h-16`).
  - Position: Sticky top (`sticky top-0 z-50`).
  - Background: Pure Crisp White (`#FFFFFF`).
  - Border: `1px solid #E2DFD7` bottom border.
  - Inner Container: `max-w-[1360px]` centered (`mx-auto px-6 h-full flex items-center justify-between gap-6`).
  - Layout Discipline: Strict single-row horizontal layout (`flex-nowrap`, `items-center`, NO text wrapping).

- **Left (Brand Anchor):**
  - Bold wordmark **"AuctionHub"** in Obsidian Ink (`#141413`, font weight `700`, tracking `-0.02em`, `text-xl`).
  - Accompanying dot: Small circular Signal Vermilion (`#D9381E`, `w-2 h-2 rounded-full inline-block ml-1`).

- **Center-Left (Search Input):**
  - Container: Compact rounded input (`w-72` to `w-80`, `h-9`, rounded `8px` / `rounded-lg`).
  - Surface: Warm Alabaster (`#F7F6F2`) background with `1px solid #E2DFD7` border.
  - Prefix Icon: Magnifying glass icon (Lucide `Search`, `1.5px` stroke, `#5C5C58`, `w-4 h-4`).
  - Typography & Placeholder: `text-sm text-[#141413]` with placeholder *"Tìm kiếm phiên đấu giá, sản phẩm..."* (`text-[#5C5C58]`).

- **Center-Right (Main Navigation Links):**
  - Layout: Single-line horizontal links with strict `whitespace-nowrap` and consistent `24px` gap (`gap-6`).
  - Exact Sequential Order & Route Mapping:
    1. **"Khám phá"** (`/` — redirects or highlights featured catalog/auctions)
    2. **"Đấu giá"** (`/auctions`)
    3. **"Sản phẩm"** (`/products`)
    4. **"Đơn hàng"** (`/orders` — protected)
    5. **"Kênh người bán"** (`/seller/products/new` / `/seller/auctions/new` — visible only when `role === 'SELLER'`)
  - State Styling:
    - Active Route: Signal Vermilion (`#D9381E`) with `font-semibold` (`600`).
    - Inactive Routes: Obsidian Ink (`#141413`, `text-sm font-medium hover:text-[#D9381E] transition-colors`).

- **Right (Utility & Account Pill):**
  - Notification Bell: Lucide `Bell` icon (`w-5 h-5`, `#141413`, `1.5px` stroke) with an absolute top-right Signal Vermilion (`#D9381E`) badge pill displaying text *"3"* (white `11px font-bold`, min-w `16px h-16px` centered).
  - Divider: Crisp vertical hairline divider (`w-[1px] h-6 bg-[#E2DFD7] mx-1`).
  - User Profile Pill: Compact interactive button (`flex items-center gap-2.5 py-1 px-2 rounded-md hover:bg-[#F7F6F2]`):
    - Circular Avatar (`w-8 h-8 rounded-full object-cover border border-[#E2DFD7]`).
    - Label block: User display name *"Nguyễn Văn A"* (`text-sm font-medium text-[#141413] leading-tight`) and role label (*"Thành viên"*, *"Người bán"*, or *"Quản trị viên"* matching backend role — `text-[11px] text-[#5C5C58]`).
    - Trailing Icon: Chevron down (Lucide `ChevronDown`, `w-4 h-4 text-[#5C5C58]`).

### 4.1 Canonical Mobile Shell & Bottom Tab Bar
*Applies to `online-auction-mobile` (`MainTabs` and `Detail Stack`).*

- **Top Header (`56px` / `h-14`):** Pure Crisp White (`#FFFFFF`) with `1px solid #E2DFD7` bottom border (no glass blur or drop shadow). Tab screens show the brand dot + concise Vietnamese screen title; Detail Stack screens show a `44px × 44px` Lucide `ArrowLeft` button + title.
- **Bottom Tab Bar (5 Tabs, `MainTabs`):** Pure Crisp White (`#FFFFFF`) with `1px solid #E2DFD7` top border, padded for safe area (`pb-safe`), minimum `44px × 44px` tap target per tab:
  1. **"Khám phá"** (`Explore`, Lucide `Compass`)
  2. **"Đấu giá"** (`Auctions`, Lucide `Gavel`)
  3. **"Đơn hàng"** (`Orders`, Lucide `Receipt`)
  4. **"Thông báo"** (`Notifications`, Lucide `Bell` + unread badge)
  5. **"Hồ sơ"** (`Profile`, Lucide `User`)
  - Active Tab: Signal Vermilion (`#D9381E`, `font-semibold`). Inactive Tabs: Muted Slate (`#5C5C58`).

## 5. Component Stylings
- **Auction & Product Cards:** Flat `#FFFFFF` surface with a crisp `1px solid #E2DFD7` border and `8px` radius (NO soft drop shadows). Top `4:3` product image container with clean corner badges that never overlap text.
- **Sticky Bidding Cockpit:** High-contrast `#FFFFFF` panel with `1px solid #141413` accent border, oversized tabular countdown, prominent VND current price, tactile `+1 bước` / `+2 bước` / `+5 bước` increment pills, and full-width `#D9381E` "Đặt giá ngay" button (`48px` height).
- **Lists & Tables (Bid History, Orders, Admin):** Clean `1px` top-bordered rows (`#E2DFD7`) and generous padding instead of nested card-inside-card boxes.
- **Touch Targets (Mobile):** Minimum `44px × 44px` tap targets for all bottom tabs, quick-bid chips, and CTAs.

## 6. Layout Principles
- **Web Grid:** 12-column CSS Grid (`max-width: 1360px` centered). Asymmetric 7/5 split on Live Auction Room and Order Detail pages.
- **Mobile Viewport:** `min-h-[100dvh]` single-column vertical flow with a persistent sticky bottom bidding bar anchored above the safe area.
- **Spatial Discipline:** Zero overlapping text over images; clean spatial zones with `16px–24px` gaps.

## 7. Motion & Interaction
- Subtle instantaneous border highlight (`#D9381E` flash) when a new real-time bid arrives; restrained transitions (`150ms ease-out`).

## 8. Anti-Patterns (STRICTLY BANNED)
- **NO AI Blue/Purple Slop:** Do NOT use `#2563EB` Royal Blue, `#F8FAFC` slate-50 backgrounds, purple gradients, or glowing shadows.
- **NO Generic `Inter` Default:** Do not use `Inter` or decorative serif fonts.
- **NO Soft Drop Shadows on Cards:** Replace shadows with `1px solid #E2DFD7` structural borders.
- **NO Raw Enum Strings in UI:** Display clean Vietnamese labels (`Đang diễn ra`, `Chờ thanh toán`, `Sẵn sàng`) instead of raw backend codes.
- **NO Emojis as UI Icons:** Use crisp `1.5px` stroke icons (Lucide style).

## 9. Scope & Implementation Guardrails (Mandatory)
- **Light Mode Only:** Do NOT add a Dark Mode toggle in the navbar, user dropdown, or profile settings.
- **Exact User Dropdown Menu:** Render ONLY `"Hồ sơ cá nhân"`, `"Đơn hàng của tôi"`, `"Kênh người bán"` (visible only when `role === 'SELLER'`), and `"Đăng xuất"`.
- **Strict Backend MVP Alignment (Ignore Mockup Dummy Copy):** Do NOT implement UI controls or text from placeholder copy that do not exist in the MVP backend:
  * No 10% auction deposit deduction (COD payment equals full `totalAmount`).
  * No `"Đánh dấu tất cả đã đọc"` button (backend supports single-item `PATCH /api/notifications/{id}/read` only).
  * No shipping/escrow tracking, appraisal certificates, or phone/OTP/KYC/2FA inputs in Profile.
  * **Leading-Bidder Lock (`WEB-AUC-02` / `MOB-AUC-01`):** When `bids[0]?.bidderId === currentUser?.id`, show the green `"Bạn đang dẫn đầu"` banner and **disable the Bid button** to prevent `409 CONFLICT`.
  * **Admin Console MVP Scope (`WEB-ADMIN-01`):** Web-only, strictly 3 modules (`Quản lý danh mục`, `Xác nhận thu tiền COD`, `Phân quyền người dùng`) — no fake metrics dashboard, server ping monitor, or audit log stream.
- **Required Shared States (`loading`, `empty`, `error`, `404`):** Implement skeleton loaders (`bg-[#EFECE6]` flat blocks), `EmptyState`, `ErrorState` (with Retry button), and `404` / `ErrorBoundary` screens using the same `#FFFFFF` + `1px solid #E2DFD7` hairline style.
- **Currency Wrapping Prevention:** Keep the `₫` symbol on the same single line (`whitespace-nowrap` / `flex-shrink-0`) next to `JetBrains Mono` (`tabular-nums`) numbers.
- **Web HTML Reference Rule:** Use exported `.html` files strictly as Tailwind layout/spacing references; preserve all existing `src/api/*` clients, TanStack Query hooks, Redux slices, `BigInt` money helpers, and Socket `version` checks.
