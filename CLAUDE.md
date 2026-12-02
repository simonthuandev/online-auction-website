# CLAUDE.md — Online Auction Web

Web frontend for AuctionHub (`online-auction-web`) built with React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, TanStack Query v5, Redux Toolkit, Axios, Socket.IO, React Hook Form + Zod (`@hookform/resolvers`), Sonner, and Lucide React.

Reference docs in `docs/`:
- `docs/DESIGN.md` — Canonical Design System, tokens, Navbar spec, anti-patterns, and MVP guardrails.
- `docs/design/` — HTML & visual layout references for Web screens (layout/spacing reference only; keep existing API/hooks/store/BigInt/Socket logic).
- `docs/FE-QUICKSTART.md` — Local Docker backend setup, seed accounts, ports, and integration gotchas.
- `docs/online-auction-frontend-plan.md` — Architecture & execution plan.

## Commands

```bash
npm run dev               # Start Vite dev server on http://localhost:5173
npm run typecheck         # TypeScript check (tsc -b) - MUST PASS
npm run lint              # ESLint check (eslint .) - MUST PASS
npm run build             # Build production bundle (tsc -b && vite build)
npm run contracts:sync    # Sync contracts and generate src/contracts/api.generated.ts
npm run test:platform     # Run platform & domain unit/smoke tests (Node --experimental-strip-types)
```

## Architecture & Code Organization

- **Feature-based modules:** Page components stay directly inside `src/features/<domain>/*Page.tsx` (and `seller/*Page.tsx`) alongside `components/`, `hooks/`, `mocks/`, `utils/`, `services/` — do NOT bulk-move `*Page.tsx` into `pages/`.
- **Layouts & Routing:** `src/routes/router.tsx` mounts `<RootLayout />` (global `useNotificationSocket` + Sonner `<AppToaster />` + `<ErrorBoundary>`) wrapping `<AuthLayout />` (`/login`, `/register`, no Sticky Navbar), `<AdminLayout />` (`/admin/*`, Admin Topbar + 3-module Sidebar), and `<MainLayout />` (canonical 64px Sticky `<Navbar />`). Guards (`ProtectedRoute`, `RoleRoute`, `AnonymousRoute`) live in `src/routes/Guards.tsx`.
- **Shared Defensive UI (`src/components/common/`):** `AppImage`, `AppToaster`, `EmptyState`, `ErrorBoundary` (`RouteErrorFallback`), `ErrorState`, `NotFoundPage`, `Skeleton`, `StatusBadge`, `statusMaps`.
- **Core API & Interceptors:** `src/api/client.ts` contains Axios with single-flight refresh token mutex and `normalizeError` (handles empty-body `401`/`403` KrakenD responses and `ERR_NETWORK`). Keep explicit `.ts` extensions on relative imports in files executed by `scripts/test-*.mjs`. Do not call Axios directly in UI components.
- **Contracts:** Generated types in `src/contracts/api.generated.ts`. Never edit generated files by hand.
- **State Management:** TanStack Query v5 for server state; Redux Toolkit (`src/store/`) for minimal client state (`auth`, `ui`).
- **CI:** `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck`, `npm run lint`, and `npm run build` on `push`/`pull_request` to `main`.

## Critical Rules

1. **Design System (`docs/DESIGN.md`):**
   - Use only the 9 `@theme` tokens in `src/index.css`: `canvas` (`#F7F6F2`), `surface` (`#FFFFFF`), `stone` (`#EFECE6`), `ink` (`#141413`), `muted` (`#5C5C58`), `hairline` (`#E2DFD7`), `vermilion` (`#D9381E`), `emerald` (`#15803D`), `amber` (`#B45309`).
   - Light Mode only (no Dark Mode toggle). Use `1px solid #E2DFD7` hairline borders instead of blurred drop shadows or AI blue/purple palettes.
   - Use `.num` (`JetBrains Mono` + `tabular-nums` + `whitespace-nowrap`) for all VND amounts, countdowns, increments, and IDs.
   - Never display raw uppercase backend enums (`PENDING_PAYMENT`, `IN_AUCTION`, `SELLER`, etc.) in UI — always use `StatusBadge` / `getStatusMeta` / `getRoleLabel`.
   - Keep `Navbar` User Dropdown strictly to: `"Hồ sơ cá nhân"`, `"Đơn hàng của tôi"`, `"Kênh người bán"` (`SELLER` only), and `"Đăng xuất"`.
2. **Defensive Coding & Zero-Crash:**
   - Always use `?.` and `??` on API data; fallback arrays `(data?.items ?? []).map(...)`.
   - Always handle 4 UI states: `Skeleton` (loading), `EmptyState` (empty), `ErrorState` with Retry `refetch()` (error/offline), and safe success rendering with `AppImage`.
3. **Money & Time:**
   - Money is integer VND `string`. Never use JS floating numbers; use `src/lib/money.ts` (`BigInt`).
   - Dates are ISO UTC strings; use `src/lib/time.ts`.
4. **Backend Gotchas (see `docs/FE-QUICKSTART.md`):**
   - Sockets connect directly to `http://localhost:3003/auctions` and `http://localhost:3006/notifications` (NOT gateway `:8080`), checking `incoming.version > current.version`.
   - `Idempotency-Key` header required on `POST /api/auctions`, `POST /api/auctions/{id}/bids`, `POST /api/payments`.
   - `POST /api/auth/logout` requires `{ refreshToken: string }` in body.
   - `Auction` schema has no `leadingBidderId`: derive from `bids[0]?.bidderId` and lock Bid CTA if `bids[0]?.bidderId === currentUser?.id`.
5. **Git Workflow:**
   - Branch: `feat/<scope>/<issue>-<slug>`.
   - Merge directly to `main` via PR (no `dev` branch). Ensure `npm run typecheck`, `npm run lint`, and `npm run build` pass cleanly.
