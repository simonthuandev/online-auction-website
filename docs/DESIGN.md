# DESIGN.md — AuctionHub ("Auction Trust" Design System)

Canonical UI/UX specification for **AuctionHub Web** (`online-auction-website`) and **Mobile** (`online-auction-mobile`).  
Updated from `/home/chennan/Desktop/warm.txt` and the Stitch **"Auction Trust"** design system.

---

## 1. Visual Theme & Atmosphere
- **Theme Name:** **Auction Trust**
- **Mood:** Trustworthy, transparent, high-clarity modern auction marketplace with crisp Royal Blue primary anchors, cool slate-blue tonal elevation (`#F8F9FF` → `#EFF4FF` → `#FFFFFF`), and decisive live/status contrast.
- **Surface Hierarchy:** Clean white cards (`#FFFFFF`, `rounded-xl` / `rounded-2xl`) framed with `1px` crisp borders (`#E2E8F0`) and subtle `shadow-xs` / `shadow-sm` depth, paired with `#EFF4FF` (`surface-low`) tinted price wells and detail cells.
- **Readability First:** Larger base typography (`15px` mobile, `16px` desktop), generous vertical rhythm, bold tabular VND pricing (`JetBrains Mono`), and comfortable button/input hit targets (`44px–48px`).

---

## 2. Color Palette & Semantic Roles

Use these semantic Tailwind tokens in Web (`src/index.css` `@theme`) and map cleanly to Mobile (`src/theme/colors.ts`):

| Semantic Token | Stitch Role (`warm.txt`) | Hex | Usage Rules |
| --- | --- | --- | --- |
| `canvas` | `surface` / `surface-bright` | `#F8F9FF` | Primary cool-tinted page canvas |
| `surface` | `surface-container-lowest` | `#FFFFFF` | Cards, sticky navbar, live bidding cockpit, modals |
| `surface-low` | `surface-container-low` | `#EFF4FF` | Tinted price wells, search boxes, info tiles, segmented tab tracks |
| `surface-container` | `surface-container` | `#E5EEFF` | Filter chips, neutral pills, subtle highlights |
| `surface-high` | `surface-container-high` | `#DCE8FF` | Hover/focus states on tinted surfaces |
| `surface-dim` | `surface-dim` | `#CBDBF5` | Emphasized cool dividers |
| `ink` | `on-surface` | `#0F172A` | Primary headings, body text, strong titles |
| `muted` | `on-surface-variant` | `#475569` | Secondary labels, descriptions, metadata |
| `subtle` | *(Slate 500)* | `#64748B` | Captions, placeholders, inactive timestamps |
| `hairline` | `outline-variant` | `#E2E8F0` | Structural `1px` card & divider borders |
| `outline` | `outline` | `#CBD5E1` | Input outlines, secondary control borders |
| `primary` | `primary` | `#2563EB` | Primary CTAs (*Đặt giá ngay*, *Vào phòng đấu giá*, *Lưu thay đổi*), highlighted prices, active nav/tab/pagination, focus borders |
| `primary-hover` | *(Royal Blue 700)* | `#1D4ED8` | Hover state for solid primary buttons |
| `primary-container` | `primary-container` | `#DBEAFE` | Active filter row tint, selected quick-step chip, info pills |
| `on-primary-container` | `on-primary-container` | `#1E3A8A` | High-contrast text on `primary-container` / `surface-low` buttons |
| `danger` | `error` | `#EF4444` | Notification unread dot/badge, pulsing live indicator |
| `danger-strong` | *(Red 600)* | `#DC2626` | **Live `ACTIVE` / `IN_AUCTION` solid badges**, urgent countdown `< 60s`, validation errors, destructive CTAs (*Xóa*, *Hủy*, *Khóa*, *Đăng xuất*) |
| `danger-soft` | *(Red 50)* | `#FEF2F2` | Error alerts & destructive callout backgrounds |
| `danger-border` | *(Red 200)* | `#FECACA` | Border on `danger-soft` alerts |
| `emerald` | `success` | `#10B981` | Live socket green dot, success progress ring |
| `emerald-strong` | *(Emerald 700)* | `#047857` | High-contrast text on `emerald-soft` & solid `READY` / `DẪN ĐẦU` badges |
| `emerald-soft` | *(Emerald 50)* | `#ECFDF5` | Leading-bidder banner, `#1` bid row tint, verified/appraisal pill background |
| `emerald-border` | *(Emerald 200)* | `#A7F3D0` | Border on `emerald-soft` containers |
| `amber` | `warning` | `#F59E0B` | Pending/warning accent |
| `amber-strong` | *(Amber 700)* | `#B45309` | High-contrast text on `amber-soft` (*Chờ thanh toán*, *Bị vượt giá*, countdown warning) |
| `amber-soft` | *(Amber 50)* | `#FFFBEB` | Live countdown hero box background & warning alert surfaces |
| `amber-border` | *(Amber 200)* | `#FDE68A` | Border on `amber-soft` boxes |

> **Important Role Separation:** Never mix `primary` (`#2563EB`) and `danger-strong` (`#DC2626`). Primary CTAs & pricing belong to `primary`; Live status badges, urgent timers, unread counts, and errors/destructive actions belong to `danger`/`danger-strong`.

### 2.1 Auth Pages Alignment (100% Auction Trust)
- `/login` and `/register` now use the **Auction Trust** palette and typography (`#0F172A` Dark Navy showcase column on the left, clean `#FFFFFF` surface form column on the right with `#EFF4FF` inputs and `#2563EB` primary CTA). Legacy `.theme-legacy-warm` and `vermilion` have been retired.

---

## 3. Typography & Scale Rules
- **Display / Headings (`--font-display`):** `Plus Jakarta Sans` (`500;600;700;800`), tight tracking (`-0.02em`), strong weights (`700`–`800`).
- **Body / UI (`--font-sans`):** `Inter` (fallback `Plus Jakarta Sans`, `400;500;600;700`), `line-height: 1.55`.
- **Numeric / Live Data (`--font-mono`, class `.num`):** `JetBrains Mono` (`500;600;700`) with `font-variant-numeric: tabular-nums` and `white-space: nowrap`. Mandatory on all VND currency strings, countdown timers, UUID/short IDs, and timestamps.
- **Minimum Sizes:**
  - Root `html`: `15px` on mobile, **`16px` on desktop (`>= 768px`)**.
  - Page H1: `text-3xl sm:text-4xl` (`30–36px`, extrabold).
  - Card titles: `text-base` (`16px`, bold).
  - Body & controls: `14px–16px` (`text-sm` to `text-base`), buttons/inputs `h-11` (`44px`) or `h-12` (`48px`).
  - Avoid micro text below `12px` (`text-xs`); never use raw uppercase English database enums in UI text.

---

## 4. Canonical Sticky Top Navbar & Footer
*Applies to all standard Web pages inside `MainLayout`.*

- **Navbar (`h-[68px]` / `sticky top-0 z-50`):**
  - Surface: `#FFFFFF` with `1px solid #E2E8F0` bottom border and subtle `shadow-2xs`.
  - Inner Container: `max-w-[1360px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-6 flex-nowrap`.
  - **Brand Anchor:** `AuctionHub` (`font-display font-extrabold text-xl text-ink`) + Royal Blue dot (`bg-primary w-2 h-2 rounded-full`).
  - **Search Bar (`hidden md:block`):** `h-10` rounded-xl `bg-surface-low border border-hairline focus-within:border-primary` (`text-sm`).
  - **Nav Links (`whitespace-nowrap`):** *Khám phá* (`/`), *Đấu giá* (`/auctions`), *Sản phẩm* (`/products`), *Đơn hàng* (`/orders`), *Kênh người bán* (`SELLER` dropdown), *Quản trị* (`ADMIN`). Active link: `text-primary font-semibold`.
  - **Right Controls:** `NotificationBell` (with `bg-danger` unread badge + right-click toast mute menu) + divider + User Profile Pill (`w-9 h-9` avatar) + exact dropdown items: `"Hồ sơ cá nhân"`, `"Đơn hàng của tôi"`, `"Kênh người bán"` (`SELLER` only), `"Đăng xuất"` (`text-danger-strong`).
- **Footer:** Compact `bg-surface border-t border-hairline`, Royal Blue brand dot, `text-sm text-muted`, links hover `hover:text-primary`.

---

## 5. Component & Page Patterns
- **Cards (`ProductCard`, `AuctionCard`, `OrderCard`):** `bg-surface border border-hairline rounded-xl shadow-xs hover:shadow-md hover:border-primary/40 transition-all`.
  - Photo container `4:3`: High-contrast opaque badges (top-left solid status badge, top-right opaque condition badge on Product or dark `bg-slate-900/85` live countdown pill on Auction).
  - Price Well on `AuctionCard`: `bg-surface-low rounded-xl p-3` with `text-xl font-extrabold text-primary num`.
  - Full-width CTA button (`h-11 rounded-lg font-semibold text-sm`): `bg-primary` for active auctions, `bg-surface-low text-on-primary-container` for pending/completed states.
- **Live Auction Cockpit (`/auctions/:id`, 7/5 Grid):**
  - Left 7 cols: `ProductGallery` (`rounded-2xl`), Product Title + Metadata Card, `SellerInfoCard`, `ProductDetailsTabs` (`compact` with Markdown + 2-col specs in `bg-surface-low` + optional Appraisal Viewer).
  - Right 5 cols (`lg:sticky lg:top-24`, `rounded-2xl shadow-md`): Live header, Amber Countdown Hero Box (`bg-amber-soft`, 3 large blocks `HH : MM : SS`), oversized Current Bid (`text-3xl sm:text-4xl font-extrabold text-primary num`), 2-col Start/Increment `bg-surface-low` tiles, Leading-Bidder banner (`bg-emerald-soft` + locked CTA), `BidBox` with `-` / `+` `BigInt` increment stepper + quick-step pills + `h-12 bg-primary` CTA, and **embedded scrollable `BidHistoryList`** (`max-h-[340px]`) directly below.
- **Order Detail (`/orders/:id`, 7/5 Grid):**
  - 3-step MVP-aligned `<OrderProgressStepper />` across top (*1. Thắng đấu giá → 2. Chờ thanh toán → 3. Đã thanh toán & Hoàn tất*, or 2-step cancelled branch when `CANCELLED`).
  - Left 7 cols: Winning Item card, Payment Summary (`text-2xl sm:text-3xl font-extrabold text-primary num`), Order Metadata tiles (`bg-surface-low`).
  - Right 5 cols: `PaymentPanel` with radio selection cards (`border-2 border-primary bg-surface-low` when active), COD confirmation modal, and VNPay retry flow.
- **User Profile (`/profile`):**
  - Centered `max-w-[820px]` `rounded-2xl` card: `w-24 h-24` avatar with interactive `bg-primary` circular Camera button for direct Cloudinary upload, *Thông tin hệ thống cố định* (UUID + copy, Email, Role), *Thông tin hồ sơ hiển thị* (Name, Avatar URL + upload), and synced footer action bar (*Hủy thay đổi*, *Lưu thay đổi*).

---

## 6. Mandatory Functional & Scope Guardrails
1. **Strict Backend Alignment (No Fake UI Fluff):** Never render fake metrics, escrow/delivery steps, phone OTP, KYC/VNeID, VIP tiers, wishlist hearts, or fake appraisal verification seals not backed by database schemas.
2. **Capabilities Present in MVP (Keep Intact):**
   - Notifications: single read/delete, `PATCH /api/notifications/read-all`, `DELETE /api/notifications` (with confirmation modal), and right-click toast mute menu (`localStorage`).
   - Products: multi-status CSV filters (no `DRAFT` on public catalog), `condition`, `hasAppraisal`, 4 sorts, Markdown description, up to 30 `{ label, value }` specifications, and optional seller-provided `appraisal` PDF/Drive/image viewer.
   - Auctions: `categoryId`, `minPrice`/`maxPrice` (`currentPrice`), 5 sorts, Leading-Bidder Lock (`bids[0]?.bidderId === currentUser?.id` disables Bid button), `version` monotonicity check, `BigInt` VND arithmetic.
   - Orders & Payments: `createdAt`/`updatedAt`, full 100% COD / VNPay with `Idempotency-Key`, method disambiguation & retry recovery.
   - Admin Console: strictly 3 modules (*Quản lý danh mục*, *Xác nhận thu tiền COD* queue, *Quản lý người dùng* paginated table & ban/role control).
3. **Zero Native `<select>` Elements:** Always use `AppSelect` (`searchable` or `compact`).
4. **Light Mode Only:** Do not add dark mode toggles.

---

## 7. Mobile Sync Reference (`online-auction-mobile`)
When syncing `online-auction-mobile/src/theme/colors.ts` to **Auction Trust**:
- Replace `canvas`: `#F8F9FF`, `surface`: `#FFFFFF`, `surfaceLow`: `#EFF4FF`, `surfaceContainer`: `#E5EEFF`, `ink`: `#0F172A`, `muted`: `#475569`, `hairline`: `#E2E8F0`, `primary`: `#2563EB`, `primaryContainer`: `#DBEAFE`, `danger`: `#DC2626`, `dangerSoft`: `#FEF2F2`, `emerald`: `#047857`, `emeraldSoft`: `#ECFDF5`, `amber`: `#B45309`, `amberSoft`: `#FFFBEB`.
- Keep all tabular numbers in `JetBrains Mono` (`tabular-nums`) and minimum `14px`–`15px` body readability.
