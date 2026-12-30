# BreathFlow

**BreathFlow** là website hướng dẫn hít thở thư giãn tối giản với giao diện lấy cảm hứng từ cây cối và khu rừng đêm dịu mắt. Trang web tập trung hoàn toàn vào một mục tiêu duy nhất: giúp bạn hít vào và thở ra nhẹ nhàng theo nhịp chuyển động mượt mà của vòng tròn ánh sáng.

- Viết bằng **HTML5, CSS3 và JavaScript thuần** (không React, không framework, không thư viện ngoài).
- **Không cần `npm install`**, **không cần build**, **không cần backend** hay biến môi trường.
- Không tài khoản, không quảng cáo, không phụ thuộc API hoặc CDN bên thứ ba.

## Tính năng chính

- Vòng tròn ánh sáng nhiều lớp, chuyển động mượt bằng `requestAnimationFrame` và `performance.now()`.
- Không gian xanh đậm, tím dịu, xanh ngọc kết hợp tán lá khuynh diệp và dương xỉ tinh tế (SVG nội tuyến).
- Nhịp mặc định **4 giây hít vào – 6 giây thở ra**, tùy chỉnh riêng từ **2–12 giây** bằng thanh trượt hoặc nút `−` / `+`.
- Hỗ trợ **Bắt đầu / Tạm dừng / Tiếp tục** chính xác, không lệch thời gian (hoặc nhấn phím `Space`).
- Đổi nhịp thở ngay cả khi đang chạy mà vòng tròn không bị giật hay thay đổi kích thước đột ngột.
- Âm thanh chuyển giai đoạn nhẹ nhàng tạo trực tiếp bằng **Web Audio API** (có nút bật/tắt).
- Tự động lưu cấu hình vào `localStorage`.
- Tôn trọng cài đặt `prefers-reduced-motion` của hệ thống.
- Tương thích hoàn toàn với điện thoại, máy tính bảng và máy tính để bàn.

## Cấu trúc dự án

```text
breathflow/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Chạy trực tiếp trên máy

Mở trực tiếp file `index.html` bằng bất kỳ trình duyệt hiện đại nào (Chrome, Edge, Safari, Firefox). Không cần chạy máy chủ hay cài đặt công cụ phát triển.

## Đưa dự án lên GitHub

1. Tạo một repository mới trên GitHub (ví dụ: `breathflow`), không cần chọn thêm template.
2. Mở terminal tại thư mục `breathflow/` và chạy các lệnh sau:

```bash
git init
git add index.html style.css script.js README.md
git commit -m "Initial commit: BreathFlow"
git branch -M main
git remote add origin https://github.com/<ten-nguoi-dung>/breathflow.git
git push -u origin main
```

Thay `<ten-nguoi-dung>` bằng tên tài khoản GitHub của bạn.

## Triển khai trên Cloudflare Pages

1. Đăng nhập vào [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Chọn **Workers & Pages** → **Create** → chuyển sang tab **Pages** → **Connect to Git**.
3. Chọn repository `breathflow` vừa đẩy lên GitHub.
4. Nhập cấu hình build đúng như sau:
   - **Framework preset:** `None`
   - **Build command:** *(Để trống)*
   - **Build output directory:** `/`
   - **Environment variables:** *(Không cần cấu hình)*
5. Nhấn **Save and Deploy**.

Sau vài giây, Cloudflare Pages sẽ xuất bản trang web trực tiếp từ thư mục gốc và cấp đường dẫn `https://<ten-du-an>.pages.dev`. Mỗi lần bạn `git push` lên nhánh `main`, Cloudflare Pages sẽ tự động cập nhật phiên bản mới.
