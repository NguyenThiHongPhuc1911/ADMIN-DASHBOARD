# SmartManager — Admin Dashboard

Trang quản trị nội bộ cho cửa hàng, xây dựng bằng Next.js và Supabase. README này phân loại chức năng theo hành vi hiện có trong mã nguồn: thao tác đã nối xử lý/lưu dữ liệu được ghi là **Đã triển khai**; nút hiện chỉ hiển thị giao diện hoặc thông báo demo được ghi là **Đang phát triển**.

## Công nghệ

- Next.js 16 (App Router), React 19, TypeScript
- Supabase Auth, Database và Storage
- Tailwind CSS, Radix UI/shadcn, Recharts, Sonner
- `xlsx` để nhập/xuất dữ liệu bảng tính

## Tính năng

### Đã triển khai

- **Tổng quan (`/`)**: tải đơn hàng, làm mới dữ liệu, thống kê doanh thu hôm nay/tổng doanh thu/đơn chờ duyệt, biểu đồ doanh thu 7 ngày và tỷ trọng theo kênh, hiển thị 5 đơn gần nhất. Các thẻ điều hướng tới báo cáo, đơn hàng, tin nhắn và lịch làm việc.
- **Đơn hàng (`/dashboard/orders`)**: xem và tìm đơn hàng, làm mới danh sách, mở danh bạ khách hàng liên quan, duyệt hoặc hủy đơn và đồng bộ trạng thái lên Supabase.
- **Danh bạ (`/dashboard/lists`)**: xem/tìm khách hàng và nhân viên; tạo hồ sơ nhân viên; sửa hồ sơ khách hàng/nhân viên; cho nhân viên gửi yêu cầu sửa thông tin khách để quản lý duyệt hoặc từ chối; xem liên kết tới lịch làm/đơn hàng; xuất danh sách CSV.
- **Banner khuyến mãi (`/dashboard/banners`)**: tải danh sách, tải ảnh banner lên Supabase Storage, thêm banner, bật/tắt hiển thị, sửa nội dung/liên kết và xóa banner.
- **Màn hình welcome (`/dashboard/welcome`)**: tải và lưu ảnh welcome cùng 3 ảnh intro, cập nhật nội dung kèm theo, xóa ảnh trên Supabase.
- **Bảo hành (`/dashboard/warranty`)**: xem/tìm phiếu bảo hành, tạo phiếu tiếp nhận, đổi trạng thái phiếu, xem và đánh dấu thông báo quản lý đã xử lý.
- **Phân quyền (`/dashboard/roles`)**: tải vai trò và quyền, tạo vai trò, chỉnh sửa/lưu quyền, gán vai trò cho nhân viên. Cần thiết lập các bảng theo `supabase-roles-setup.sql`.
- **Lịch làm việc (`/dashboard/schedule`)**: xem lịch trực hôm nay/lịch tuần, chọn tuần và chạy phân ca tự động theo các bộ phận có trong dữ liệu. Có giao diện chấm công và bảng lương dành cho quản lý.
- **Hồ sơ cá nhân (`/dashboard/profile`)**: tải/cập nhật thông tin nhân viên, chọn ảnh đại diện và lưu ảnh lên Supabase Storage (giới hạn 2 MB).
- **Cài đặt (`/dashboard/settings`)**: đổi mật khẩu Supabase Auth, chọn giao diện sáng/tối; các lựa chọn thông báo hiện được thao tác và báo thành công trong giao diện.
- **Đăng nhập/đăng ký/đổi mật khẩu** (`/dashboard/login`, `/dashboard/register`, `/dashboard/update-password`): đăng nhập, tạo tài khoản, gửi email đặt lại mật khẩu và cập nhật mật khẩu. Đăng nhập kiểm tra hồ sơ nhân viên nội bộ.

### Đang phát triển

- **Quản lý kho (`/dashboard/inventory`)**: tải danh sách kho và xuất danh sách hiện có; nhập sản phẩm từ Excel có xử lý Supabase. Tuy nhiên nút **Lưu sản phẩm** và **Lưu danh mục** hiện chỉ hiển thị thông báo thành công, chưa ghi sản phẩm/danh mục vào cơ sở dữ liệu; lịch sử nhập/xuất và tìm kiếm lịch sử cũng chưa nối đầy đủ dữ liệu.
- **Tin nhắn đa kênh (`/dashboard/messages`)**: hiện là giao diện hộp thư/tìm kiếm và soạn tin; chưa có xử lý gửi tin hoặc kết nối hội thoại đa kênh.
- **Báo cáo (`/dashboard/reports`)**: có giao diện chỉ số và biểu đồ, nhưng chưa thấy truy vấn dữ liệu báo cáo thực tế; bộ lọc thời gian chưa làm thay đổi dữ liệu báo cáo.
- **Thông báo cài đặt**: nút lưu hiển thị thông báo thành công, nhưng chưa lưu lựa chọn xuống cơ sở dữ liệu hoặc dịch vụ thông báo.
- **Chấm công/lương**: màn hình có sẵn trong lịch làm, nhưng thao tác chấm công và tính/lưu bảng lương chưa được triển khai đầy đủ.

> Trạng thái trên được xác định từ mã nguồn hiện tại. Một thao tác có thể cần cấu hình Supabase đúng để chạy thành công.

## Bắt đầu

### Yêu cầu

- Node.js và npm
- Dự án Supabase đã cấu hình Auth, Database và Storage tương ứng

### Cài đặt

```bash
npm install
```

Tạo file `.env.local` ở thư mục gốc và khai báo thông tin Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Không commit `.env.local` hoặc khóa bí mật lên Git.

### Chạy môi trường phát triển

```bash
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000).

### Các lệnh khác

```bash
npm run build
npm run start
npm run lint
```

## Thiết lập Supabase

Các file SQL hỗ trợ thiết lập tính năng:

- `supabase-roles-setup.sql` — bảng/cấu hình phân quyền
- `supabase-warranty-setup.sql` — dữ liệu bổ sung cho bảo hành
- `supabase-customer-update-approvals.sql` — yêu cầu duyệt sửa thông tin khách hàng
- `supabase-orders-realtime-setup.sql` — cấu hình Realtime cho đơn hàng

Chạy các script phù hợp trong SQL Editor của dự án Supabase trước khi sử dụng tính năng tương ứng. Tên bảng và các cột được truy vấn trong mã nguồn cần tồn tại đúng trong schema Supabase.

## Các route chính

| Route | Chức năng |
| --- | --- |
| `/` | Tổng quan |
| `/dashboard/orders` | Đơn hàng |
| `/dashboard/inventory` | Quản lý kho |
| `/dashboard/lists` | Danh bạ khách hàng và nhân viên |
| `/dashboard/banners` | Banner khuyến mãi |
| `/dashboard/welcome` | Màn hình welcome/intro |
| `/dashboard/warranty` | Bảo hành và sửa chữa |
| `/dashboard/roles` | Phân quyền |
| `/dashboard/schedule` | Lịch làm việc, chấm công/lương |
| `/dashboard/reports` | Báo cáo |
| `/dashboard/messages` | Tin nhắn đa kênh |
| `/dashboard/profile` | Hồ sơ cá nhân |
| `/dashboard/settings` | Cài đặt |
