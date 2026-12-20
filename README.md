# Retail Stock Web — Quản lý Bán hàng, Kho & Công nợ

Ứng dụng web độc lập (Next.js 15 + TypeScript + SQL Server) dành cho **Cửa hàng Hải Trang**, hỗ trợ bán hàng, quản lý chứng từ nhập/xuất kho, sổ quỹ thu chi, công nợ, báo cáo tổng hợp và in 3 tem mã vạch EAN-13/Code128.

## Cài đặt & Chạy nhanh

```bash
npm install
cp .env.example .env.local
npm run build
npm run start
```

Mặc định ứng dụng chạy tại `http://localhost:3000` (tự động yêu cầu đăng nhập ở `/login`).

## Kết nối Database trên nhiều máy khác nhau (Docker / Windows SQL Express / LAN)

Ứng dụng hỗ trợ **đổi máy chủ SQL Server ngay trên giao diện web** mà không cần sửa code hay khởi động lại server:

1. Mở **`http://localhost:3000/db-config`** (hoặc bấm **Cấu hình CSDL** trên màn hình đăng nhập, hoặc menu **A - Hệ thống → 4 - Cấu hình kết nối CSDL**).
2. Chọn mẫu nhanh:
   - **Docker / TCP**: `127.0.0.1`, port `1433`, instance để trống.
   - **Windows SQL Server Express (không Docker)**: host `127.0.0.1` (hoặc `localhost\SQLEXPRESS`), instance `SQLEXPRESS`, port **để trống** (dùng SQL Server Browser UDP `1434`) hoặc điền port cố định (`1433`).
   - **Máy chủ LAN**: nhập IP máy chủ SQL (VD: `192.168.1.10`), port `1433`.
3. Bấm **Kiểm tra kết nối** → chọn đúng tên database → bấm **Lưu & Áp dụng ngay**.

Cấu hình được lưu cục bộ tại `data/db-config.json` (đã có trong `.gitignore`, không đẩy mật khẩu lên Git). Bạn cũng có thể cấu hình qua `.env.local` theo mẫu `.env.example`.

## Lưu ý khi dùng SQL Server Express trên máy Windows khác

- Mở **SQL Server Configuration Manager** → bật giao thức **TCP/IP** (đặt `IPAll` port `1433` hoặc bật dịch vụ **SQL Server Browser**).
- Bật chế độ **SQL Server and Windows Authentication (Mixed Mode)** và đảm bảo tài khoản SQL có quyền truy cập database.
- Nếu kết nối từ máy khác trong mạng LAN, mở cổng **TCP 1433** (và **UDP 1434** nếu dùng named instance) trên Windows Firewall.

## Phím tắt chính

| Phím | Chức năng |
|---|---|
| `Alt + A .. F` | Mở nhanh menu chính (Hệ thống → Tìm kiếm) |
| `F1` | Mở bảng hướng dẫn phím tắt |
| `F3` | Tìm nhanh Khách hàng / NCC / Nhóm hàng |
| `F4` | Chọn nhanh Khu vực / Vùng |
| `F5` | Tạo mới hoá đơn / phiếu / sản phẩm |
| `F6` | Sửa bản ghi / In phiếu (trong Tìm kiếm hoá đơn) |
| `F7` | Tìm kiếm / Lọc dữ liệu |
| `F8` | Lưu phiếu / Chọn dòng |
| `F9` | Huỷ hoá đơn / Xoá dòng hoặc phiếu |
| `F10` | In hoá đơn / In 3 tem |
| `F12` | Thoát về màn hình chính |
