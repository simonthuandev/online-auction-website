# Hướng dẫn khởi chạy Backend cho team Frontend (Web & Mobile)

Tài liệu này giúp 2 bạn phụ trách Web (`online-auction-web`) và Mobile (`online-auction-mobile`) dựng toàn bộ hệ thống Backend trên máy bằng Docker và kết nối API / WebSocket đúng chuẩn hợp đồng.

---

## 1. Yêu cầu môi trường
- **Docker Engine / Docker Desktop** (đã bật Docker Compose v2).
- **Node.js v24** (`>=24 <25`) và **npm**.

---

## 2. Khởi động sạch trong 5 lệnh
Clone dự án: 

```bash
git clone https://github.com/simonthuandev/online-auction-backend.git
cd online-auction-backend
```

Chạy lần lượt tại thư mục gốc repo `online-auction-backend`:

```bash
npm ci
npm run setup:dev
npm run db:generate -- all
docker compose up -d --build
npm run db:seed
```

> Lưu ý:
> - `npm run setup:dev` sinh `.env` và cặp khóa RS256 trong `.local/keys` nếu chưa có (không ghi đè cấu hình hay database có sẵn).
> - Lần đầu build sẽ tự chạy `db-bootstrap` + 6 container `*-migrate` + `gateway-config` (sinh cấu hình KrakenD từ OpenAPI).

Kiểm tra nhanh trạng thái sẵn sàng của toàn bộ 6 service + KrakenD:

```bash
npm run platform:check
```

Nếu muốn chạy trọn luồng E2E thật (Category -> Product -> Auction -> Bid -> Outbid -> Order -> COD Payment -> Paid):

```bash
npm run platform:e2e
```

---

## 3. Tài khoản Seed mặc định (Dev)

Lệnh `npm run db:seed` tạo sẵn 4 tài khoản test với mật khẩu lấy từ biến **`SEED_PASSWORD`** trong file `.env` tại thư mục gốc repo (tự mở `.env` để xem giá trị trên máy của bạn):

| Vai trò | Email | Mục đích test |
| --- | --- | --- |
| `ADMIN` | `admin@auction.test` | Tạo/sửa danh mục, đổi role user, xác nhận thanh toán COD |
| `SELLER` | `seller@auction.test` | Tạo/sửa sản phẩm (`DRAFT` -> `READY`), mở phiên đấu giá |
| `USER` (Bidder 1) | `bidder@auction.test` | Đặt giá, test nhận thông báo `OUTBID` |
| `USER` (Bidder 2) | `bidder2@auction.test` | Đặt giá cao hơn, thắng phiên và thanh toán COD |

---

## 4. Cổng & Endpoint kết nối

| Thành phần | URL / Port | Ghi chú |
| --- | --- | --- |
| **REST API Gateway (KrakenD)** | `http://localhost:8080` | Toàn bộ REST endpoint `/api/...` đi qua đây |
| **Auction Socket.IO** | `http://localhost:3003/auctions` | Kết nối trực tiếp, transport `['websocket']` (hỗ trợ cả guest read-only không cần token, hoặc gửi `auth: { token }`) |
| **Notification Socket.IO** | `http://localhost:3006/notifications` | Kết nối trực tiếp, transport `['websocket']`, **bắt buộc** `auth: { token: accessToken }` |
| **RabbitMQ Management UI** | `http://localhost:15672` | Kiểm tra queue/DLQ khi debug event bất đồng bộ |

---

## 5. Lưu ý kết nối cho Mobile (Android Emulator & Thiết bị thật)

1. **Android Emulator:** `localhost` trong emulator trỏ về chính máy ảo Android, dùng `http://10.0.2.2:8080` (REST), `http://10.0.2.2:3003/auctions` và `http://10.0.2.2:3006/notifications`.
2. **Thiết bị thật (Expo Go qua Wi-Fi LAN):** Thay `localhost` bằng địa chỉ IP LAN của máy đang chạy Docker (ví dụ `http://192.168.1.x:8080`).
3. **Cập nhật CORS khi thêm port/origin mới cho Web/Expo Web:**
   - Sửa `CORS_ORIGINS` trong `.env` (phân cách bằng dấu phẩy, ví dụ `http://localhost:3000,http://localhost:5173,http://localhost:8081`).
   - Nạp lại cấu hình cho KrakenD và các service socket:
     ```bash
     docker compose up -d --force-recreate gateway-config krakend auction-service notification-service
     ```

---

## 6. 6 điểm dễ vướng khi tích hợp FE/Mobile

1. **Tiền tệ là chuỗi số nguyên (string):** Mọi trường tiền (`startingPrice`, `currentPrice`, `bidIncrement`, `amount`, `totalAmount`, `finalPrice`) đều là chuỗi số nguyên VND (ví dụ `"150000"`, không chứa `.00`). Frontend dùng `BigInt` để cộng/so sánh giá và format hiển thị.
2. **Header `Idempotency-Key` bắt buộc cho thao tác ghi:** `POST /api/auctions`, `POST /api/auctions/{id}/bids`, và `POST /api/payments` yêu cầu `Idempotency-Key` (UUID v4). Giữ nguyên key nếu user bấm "Thử lại" cho cùng thao tác bị timeout.
3. **Trường người dẫn đầu trên Socket:** Sự kiện `auction:bid_updated` trả về **`newBidderId`** (không phải `bidderId`), kèm `currentPrice`, `previousBidderId`, `bidTime`, và `version`. Chỉ cập nhật state phòng đấu giá khi `incoming.version > current.version`.
4. **Guest Socket trên `/auctions`:** Khách chưa đăng nhập vẫn kết nối được `http://localhost:3003/auctions` để nhận cập nhật giá real-time và đổi trạng thái `ACTIVE`/`ENDED` (bằng `auction:subscribe` `{ auctionId }`). Nếu truyền `auth.token` không hợp lệ thì server vẫn từ chối `UNAUTHORIZED`.
5. **Fallback khi nhận `401` từ KrakenD:** Khi Access Token hết hạn hoặc bị gateway từ chối sớm, KrakenD có thể trả HTTP `401` với response body rỗng. Axios interceptor nên fallback an toàn: `error.response?.data?.message || 'Phiên đăng nhập hết hạn'`, đồng thời dùng single-flight mutex cho `POST /api/auth/refresh`.
6. **Không có endpoint `GET /api/categories/{id}`:** Frontend lấy danh sách qua `GET /api/categories` (hỗ trợ `page`, `pageSize`, `search`) và lọc chi tiết theo `id` ở phía client.
