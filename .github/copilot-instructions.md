# GitHub Copilot Instructions — Online Auction Web

You are an expert React and TypeScript engineer working on `online-auction-web` (AuctionHub).

## Reference Docs
- `docs/DESIGN.md` — Canonical Editorial Marketplace Design System, 9 semantic tokens, typography, Sticky Navbar spec, and MVP guardrails.
- `docs/design/` — HTML/visual layout references (use strictly for Tailwind layout/spacing; preserve existing API clients, hooks, store, BigInt helpers, and Socket version checks).
- `docs/FE-QUICKSTART.md` — Backend Docker setup, seed accounts, ports, and integration gotchas.
- `docs/online-auction-frontend-plan.md` — Architecture & execution plan.

## Technology Stack
- React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React (`1.5px` stroke), Sonner (`sonner`)
- Routing: React Router v7 (`react-router-dom`) in `src/routes/router.tsx` (`RootLayout`, `AuthLayout`, `AdminLayout`, `MainLayout`) & `Guards.tsx`
- State: TanStack Query v5 (server state), Redux Toolkit (client state: `auth`, `ui`)
- Network: Axios (`src/api/client.ts` with single-flight refresh mutex & `normalizeError`), Socket.io client (`src/lib/socket.ts`)
- Validation: React Hook Form + `@hookform/resolvers` + Zod

## Code Generation Guidelines

1. **Feature Structure & Stability:**
   - Feature page files live directly at `src/features/<domain>/*Page.tsx` (and `seller/*Page.tsx`). Do NOT move them into `pages/`.
   - Files imported by `scripts/test-*.mjs` (`src/api/client.ts`, `src/lib/*`, `src/store/*`, `src/features/*/utils/*`) must keep explicit `.ts` extensions on relative imports for `node --experimental-strip-types`.

2. **Design System (`docs/DESIGN.md`):**
   - Use the 9 semantic `@theme` tokens in `src/index.css`: `canvas` (`#F7F6F2`), `surface` (`#FFFFFF`), `stone` (`#EFECE6`), `ink` (`#141413`), `muted` (`#5C5C58`), `hairline` (`#E2DFD7`), `vermilion` (`#D9381E`), `emerald` (`#15803D`), `amber` (`#B45309`).
   - Light Mode only. Prefer `1px solid` `border-hairline` over drop shadows; avoid AI blue/purple gradients and `#f8fafc`.
   - Apply `.num` (`JetBrains Mono`, `tabular-nums`, `whitespace-nowrap`) to all VND currency values, countdowns, bid increments, and IDs.
   - Never render raw English enum strings (`PENDING_PAYMENT`, `IN_AUCTION`, `SELLER`) — use `StatusBadge`, `getStatusMeta`, or `getRoleLabel` from `src/components/common`.

3. **Defensive UI & Null Safety (Zero Crash):**
   - Assume any API field can be `null` or `undefined`. Always use `?.` and `??`:
     - Text: `item.title ?? 'Chưa có tiêu đề'`, `user.name ?? 'Người dùng'`.
     - Arrays: `(data?.items ?? []).map(...)`.
     - Money: `formatVnd(price ?? '0')` or display `"0 ₫"`.
     - Dates: check `time ? formatLocalTime(time) : 'Chưa cập nhật'`.
     - Images: use `AppImage` (`src/components/common/AppImage.tsx`) for automatic null and `onError` fallbacks.
   - Handle all 4 UI states in every data-driven view:
     - `isLoading`: `Skeleton` / `SkeletonCard` (`bg-stone`).
     - `isError`: `ErrorState` with a **Thử lại** (`refetch`) button.
     - `isEmpty` (`items.length === 0`): `EmptyState` (`src/components/common/EmptyState.tsx`).
     - `isSuccess`: render content with safe property access.

4. **Money, Time & API Contracts:**
   - Money is integer VND stored as a `string`. Never use JS `number` or `parseFloat`; use `src/lib/money.ts` (`BigInt`).
   - Import DTO types from `src/contracts/api.generated.ts`. Never hand-edit `api.generated.ts` or duplicate contract types.
   - Attach `Idempotency-Key` header (UUID v4 from `src/lib/idempotency.ts`) for `POST /api/auctions`, `POST /api/auctions/{id}/bids`, and `POST /api/payments`.
   - Send `{ refreshToken }` body on `POST /api/auth/logout`.

5. **Socket Realtime:**
   - Sockets connect directly to `http://localhost:3003/auctions` and `http://localhost:3006/notifications` (NOT via gateway `:8080`).
   - In auction socket handlers, verify `incoming.version > current.version` before updating state.
