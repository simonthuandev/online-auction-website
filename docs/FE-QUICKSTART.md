# Hướng dẫn khởi chạy Backend từ số 0 cho team Frontend (Web & Mobile)

Tài liệu này giúp đồng đội phụ trách Web (`online-auction-website`) và Mobile (`online-auction-mobile`) dựng sạch toàn bộ cụm Backend **v0.3 + AI Service** bằng Docker từ con số 0, nạp dữ liệu demo đầy đủ và kết nối REST API / WebSocket đúng chuẩn hợp đồng.

---

## 1. Yêu cầu môi trường
- **Docker Engine / Docker Desktop** (đã bật Docker Compose v2).
- **Node.js v24** (`>=24 <25`) và **npm**.
- **Git**.

---

## 2. Clone & Dựng Backend từ số 0

```bash
git clone https://github.com/simonthuandev/online-auction-backend.git
cd online-auction-backend
```

> **Quan trọng (nếu máy bạn đã từng chạy Backend bản cũ trước đó):**
> Hãy xóa sạch container và database volume cũ trước khi khởi tạo bản v0.3 + AI để tránh lệch schema/migration hoặc dữ liệu cũ:
> ```bash
> docker compose down -v
> ```
> *(Nếu đây là lần đầu tiên dựng backend trên máy, bỏ qua lệnh này.)*

Chạy lần lượt tại thư mục gốc repo `online-auction-backend`:

```bash
npm ci
npm run setup:dev
npm run db:generate -- all
docker compose up -d --build
docker compose ps -a
npm run db:seed
npm run platform:check
curl -fsS http://localhost:8080/api/ai/health
curl -fsS http://localhost:8000/health/fraud
npm run platform:smoke
npm run platform:e2e
```

### Dấu hiệu khởi tạo thành công
- `docker compose ps -a`: `db-bootstrap`, `gateway-config` và toàn bộ 7 container `*-migrate` kết thúc với `Exited (0)`; **11 container đang chạy** (`postgres`, `redis`, `rabbitmq`, `krakend`, 6 NestJS services và `ai-service`) đều `Up (healthy)`.
- `GET http://localhost:8080/api/ai/health` trả `{"status":"ready",...}`.
- `GET http://localhost:8000/health/fraud` (cổng nội bộ AI) trả:
  ```json
  {"activeScorer":"random_forest-runtime-v2-45de826-s42","mode":"model","schemaVersion":"fraud-runtime-v2","lastFallbackReason":null}
  ```
- `npm run platform:smoke`: `Completed 12 platform checks.`
- `npm run platform:e2e`: `Completed 11 golden E2E steps cleanly.` (không có message mới trong DLQ).

> Lưu ý: `npm run setup:dev` tự sinh `.env` và cặp khóa RS256 trong `.local/keys` nếu chưa có, đồng thời đặt sẵn đường dẫn model `random_forest-runtime-v2-45de826-s42` (không ghi đè cấu hình hay volume đang có).

---

## 3. Nạp dữ liệu Demo chuẩn (`db:seed:demo`) & Seed AI (`db:seed:ai`)

### 3.1. Nạp dữ liệu Demo nghiệp vụ v0.3 (khuyến nghị)

```bash
cd online-auction-backend
npm run db:seed:demo
```

Dữ liệu được nạp từ `scripts/platform/seed-data.json`:
- **6 tài khoản** (mật khẩu chung lấy từ `SEED_PASSWORD` trong file `.env` tại gốc repo backend).
- **10 danh mục** & **30 sản phẩm** có sẵn ảnh Cloudinary (`15 RESERVED`, `12 READY`, `3 DRAFT`).
- **15 phiên đấu giá `PENDING`** (tính từ lúc chạy seed): **8 phiên** mở sau 5 phút, **7 phiên** mở sau 30 phút (thời lượng 30p–6h), đã bật sẵn **cọc 4 bậc** (`5% / 10% / 15% / 20%`) và **chống bắn tỉa Soft-Close** (`120s / +120s`, tối đa `10` lần).
- Không tạo sẵn đơn hàng / thanh toán / thông báo.

Các tùy chọn hữu ích khi test lặp lại:
```bash
# Xem trước lịch đấu giá mà không ghi DB
npm run db:seed:demo -- --dry-run

# Dời lại giờ mở (+5m / +30m) cho các phiên vẫn đang PENDING
npm run db:seed:demo -- --reschedule

# Dọn sạch dữ liệu demo (gồm cả OutboxEvent & projection AI liên quan, giữ nguyên users)
npm run db:seed:demo -- --clean --force
```

### 3.2. Nạp dữ liệu mẫu cho tính năng AI *(tùy chọn — chạy SAU `db:seed:demo`)*

```bash
cd online-auction-backend
npm run db:seed:ai
docker compose restart ai-service
```

> Lưu ý: `db:seed:ai` **chỉ bổ sung thêm** (dùng dải UUID riêng `a1000000-...`), không đè lên dữ liệu `db:seed:demo`. Bạn **phải** chạy `db:seed:demo` trước vì script cần tài khoản/sản phẩm/phiên `PENDING`/`ACTIVE` thật để gắn dữ liệu.

Nội dung `db:seed:ai` tạo ra:
- Đồng bộ ngay 15 phiên mở sang `ai_db."AuctionProjection"`.
- Tạo 4 phiên quá khứ + 18 tương tác mẫu với 2 gu khác nhau để `bidder@auction.test` và `bidder2@auction.test` nhận ngay gợi ý **`AI cá nhân hóa` (`source: "hybrid"`)**.
- Tạo 5 phiên lịch sử đẩy giá ảo + 1 phiên đã kết thúc (`ENDED`) và phát sự kiện `auction.ended` thật qua RabbitMQ để **Random Forest + SHAP thật** sinh **`FraudCase (PENDING)`** và gửi thông báo **`FRAUD_ALERT`** tới `admin@auction.test`.
- `docker compose restart ai-service` giúp làm mới cache và đồng bộ bảng `ProductVector` (TF-IDF) ngay lập tức.

Muốn xóa riêng dữ liệu AI mà giữ nguyên `db:seed:demo`:
```bash
npm run db:seed:ai -- --clean
```

---

## 4. Tài khoản Seed mặc định (Dev)

Mật khẩu chung nằm ở biến **`SEED_PASSWORD`** trong `online-auction-backend/.env` (tự mở file `.env` trên máy để xem):

| Vai trò | Email | Mục đích test |
| --- | --- | --- |
| `ADMIN` | `admin@auction.test` | Danh mục, duyệt KYC người bán, xác nhận giao hàng/hủy đơn, quản lý user, duyệt **Cảnh báo gian lận (`/admin/fraud`)** |
| `SELLER` | `seller@auction.test`, `seller2@auction.test`, `seller3@auction.test` | Tạo/sửa sản phẩm (`DRAFT` → `READY`), mở phiên đấu giá (cọc 4 bậc, Soft-Close) |
| `USER` (Bidder 1) | `bidder@auction.test` | Gợi ý AI (`for-me`, `similar`, `view`/`watch`), lưu thẻ, nộp cọc, đặt giá, thanh toán đơn |
| `USER` (Bidder 2) | `bidder2@auction.test` | Đối trọng đấu giá (gu gợi ý khác Bidder 1; trong `db:seed:ai` đóng vai trò bidder bị gắn cờ gian lận mẫu) |

---

## 5. Cổng & Endpoint kết nối

| Thành phần | URL / Port | Ghi chú |
| --- | --- | --- |
| **REST API Gateway (KrakenD)** | `http://localhost:8080` | Cửa ngõ duy nhất cho toàn bộ REST API `/api/...` (kể cả AI) |
| **Auction Socket.IO** | `http://localhost:3003/auctions` | Kết nối trực tiếp (`websocket`), hỗ trợ cả guest read-only lẫn `auth: { token }` |
| **Notification Socket.IO** | `http://localhost:3006/notifications` | Kết nối trực tiếp (`websocket`), **bắt buộc** `auth: { token: accessToken }` |
| **AI Service (nội bộ dev)** | `http://localhost:8000` | Kiểm tra `/readyz` và `/health/fraud` (FE vẫn gọi AI qua `:8080`) |
| **RabbitMQ Management UI** | `http://localhost:15672` | Kiểm tra queue/DLQ khi debug event bất đồng bộ |
| **Website (Vite dev)** | `http://localhost:5173` | `npm run dev` tại repo `online-auction-website` |

---

## 6. Lưu ý kết nối cho Mobile (Android Emulator & Thiết bị thật)

1. **Android Emulator:** dùng `http://10.0.2.2:8080` (REST), `http://10.0.2.2:3003/auctions` và `http://10.0.2.2:3006/notifications`.
2. **Thiết bị thật qua Wi-Fi LAN:** thay `localhost` bằng IP LAN của máy chạy Docker (ví dụ `http://192.168.1.x:8080`).
3. **Thiết bị Android thật qua USB (`adb reverse`):**
   ```bash
   adb reverse tcp:8080 tcp:8080
   adb reverse tcp:3003 tcp:3003
   adb reverse tcp:3006 tcp:3006
   adb reverse tcp:8081 tcp:8081
   adb reverse tcp:5173 tcp:5173
   ```
4. **Cập nhật CORS khi thêm origin mới:** sửa `CORS_ORIGINS` trong `online-auction-backend/.env` rồi chạy:
   ```bash
   docker compose up -d --force-recreate gateway-config krakend auction-service notification-service
   ```

---

## 7. Các điểm cần lưu ý khi tích hợp Frontend

1. **Tiền tệ là chuỗi số nguyên VND:** mọi trường tiền (`startingPrice`, `currentPrice`, `bidIncrement`, `depositAmount`, `amount`, `totalAmount`, `finalPrice`) đều là string nguyên (không `.00`). Frontend luôn tính toán bằng `BigInt`.
2. **Header `Idempotency-Key` (UUID v4) bắt buộc cho thao tác ghi:** `POST /api/auctions`, `POST /api/auctions/{id}/bids`, `POST /api/deposits`, `POST /api/payments`, và `POST /api/events`.
3. **Socket `auction:bid_updated`:** trả về **`newBidderId`** (không phải `bidderId`), kèm `currentPrice`, `previousBidderId`, `bidTime`, `version`, và các trường Soft-Close (`endTime`, `extended`, `extensionCount`). Chỉ cập nhật state khi `incoming.version > current.version`.
4. **Guest Socket trên `/auctions`:** khách chưa đăng nhập vẫn nhận được cập nhật giá và đổi trạng thái real-time; truyền token sai sẽ bị từ chối `UNAUTHORIZED`.
5. **KrakenD empty-body `401`/`403`:** luôn fallback thông điệp lỗi an toàn và dùng single-flight refresh token mutex cho `POST /api/auth/refresh`.
6. **Không có endpoint `GET /api/categories/{id}`:** gọi `GET /api/categories` và lọc theo `id` ở phía client.
7. **Quy ước API AI (theo hợp đồng D01):**
   - `/api/recommendations/for-me`, `/api/auctions/{id}/similar` và `POST /api/events` **chỉ dành cho role `USER`** (`SELLER`/`ADMIN` nhận `403`). Website đặt timeout `800ms` và tự fallback sang REST công khai khi AI chậm/tắt.
   - Thông báo `FRAUD_ALERT` gửi `metadata: { caseId }` — bấm vào điều hướng tới `/admin/fraud?caseId=<caseId>`.

---

## 8. Xử lý nhanh sự cố thường gặp

1. **Gọi endpoint mới qua `http://localhost:8080` bị `404 page not found`:**
   ```bash
   cd online-auction-backend
   docker compose up -d --force-recreate gateway-config krakend
   ```
2. **Đếm ngược về `00:00:00` nhưng phiên đứng yên `Sắp mở` sau khi clean seed:**
   Đảm bảo đã kéo bản `seed-demo.mjs` mới (dọn kèm `OutboxEvent` & `ai_db` projections), sau đó chạy lại:
   ```bash
   npm run db:seed:ai -- --clean
   npm run db:seed:demo -- --clean --force
   npm run db:seed:demo
   npm run db:seed:ai
   ```
3. **Upload ảnh sản phẩm / GPKD trả `503`:** điền đủ `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` trong `online-auction-backend/.env` rồi chạy `docker compose up -d product-service`.
4. **Lỗi Prisma Client thiếu trường mới:** chạy lại `npm run db:generate -- all` tại repo backend.
5. **Cần reset trắng toàn bộ DB & dựng lại từ đầu:**
   ```bash
   cd online-auction-backend
   docker compose down -v && docker compose up -d --build
   npm run db:seed && npm run db:seed:demo && npm run db:seed:ai
   docker compose restart ai-service
   ```
