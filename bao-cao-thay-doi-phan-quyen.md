# Báo cáo thay đổi trang Phân quyền & Bảo mật

## Mục tiêu

Thiết lập chức năng thật cho các nút và control trong trang `Phân quyền & Bảo mật`, thay thế dữ liệu mock bằng dữ liệu Supabase.

## Thay đổi chính

1. Kết nối Supabase

- Trang phân quyền tải danh sách vai trò từ bảng `vai_tro`.
- Trang phân quyền tải cấu hình quyền từ bảng `phan_quyen`.
- Trang tài khoản nhân viên tải dữ liệu từ bảng `nhan_vien`.

2. Chức năng Thêm vai trò mới

- Nút `Thêm vai trò mới` mở form tạo vai trò.
- Nút `Tạo vai trò` ghi vai trò mới vào bảng `vai_tro`.
- Có thể sao chép quyền từ một vai trò mẫu hiện có.
- Sau khi tạo, trang tự làm mới dữ liệu và chọn vai trò vừa tạo.

3. Chức năng cấu hình quyền

- Click vào từng thẻ vai trò ở cột trái để xem quyền tương ứng.
- Các switch quyền trong từng module đã có state thật.
- Nút `Hủy thay đổi` hoàn tác các chỉnh sửa chưa lưu.
- Nút `Lưu cấu hình` upsert quyền vào bảng `phan_quyen`.
- Vai trò `Quản lý` được khóa toàn quyền để tránh tắt nhầm quyền hệ thống.
- Một số quyền nhạy cảm như xóa đơn, xem lương, xuất dữ liệu được đánh dấu và hạn chế.

4. Chức năng gán vai trò nhân viên

- Tab `Tài khoản Nhân viên` hiển thị nhân viên từ bảng `nhan_vien`.
- Select vai trò cập nhật trực tiếp cột `phong_ban` của nhân viên.
- Trạng thái nhân viên hiển thị theo `trang_thai_lam_viec`.

5. File SQL bổ sung

- Thêm `supabase-roles-setup.sql` để tạo bảng `vai_tro`, `phan_quyen`.
- SQL có seed sẵn các vai trò: Quản lý, Trưởng ca, Kho, Thu ngân, Nhân viên Bán hàng.
- SQL có seed quyền mặc định cho quản lý và nhân viên.

## Lưu ý triển khai

- Cần chạy `supabase-roles-setup.sql` trong Supabase trước để trang lưu cấu hình quyền thật.
- Nếu chưa chạy SQL, trang vẫn hiển thị vai trò mẫu và cảnh báo cần tạo bảng.
- Việc gán vai trò nhân viên hiện dùng cột `nhan_vien.phong_ban`, đồng bộ với cách app đang phân quyền đăng nhập.

## Kiểm tra

- `npm run build`: đạt.
- `npx eslint app/dashboard/roles/page.tsx`: đạt.

## Kết quả tự test sau khi kiểm tra Supabase

1. Kiểm tra giao diện và compile

- Trang `app/dashboard/roles/page.tsx` lint đạt.
- Toàn bộ app build đạt.
- Các nút/control đã được kiểm tra ở mức code path: làm mới dữ liệu, thêm vai trò, chọn vai trò, bật/tắt quyền, hủy thay đổi, lưu cấu hình, gán vai trò nhân viên.

2. Kiểm tra trạng thái Supabase hiện tại

- Bảng `nhan_vien`: đọc được, hiện có 5 dòng.
- Bảng `vai_tro`: đọc được nhưng đang có 0 dòng.
- Bảng `phan_quyen`: đọc được nhưng đang có 0 dòng.
- Vì `vai_tro` chưa có dòng nào nên không thể test `upsert` quyền thật, bởi `phan_quyen.role_id` cần UUID thật từ `vai_tro`.

3. Lỗi đã phát hiện và đã sửa

- Trước đó khi bảng `vai_tro` rỗng, trang hiển thị dữ liệu mẫu fallback rồi cố lưu bằng id mẫu như `fallback-truong-ca`, dẫn đến lỗi lưu cấu hình quyền.
- Đã sửa để trang tự seed vai trò mặc định nếu Supabase cho phép ghi.
- Nếu RLS chặn ghi hoặc bảng vẫn rỗng, trang sẽ báo rõ cần chạy `supabase-roles-setup.sql`, không cố lưu dữ liệu fallback nữa.
- Đã thêm thông báo lỗi chi tiết từ Supabase vào các luồng tạo vai trò, lưu quyền, gán vai trò nhân viên để dễ bắt lỗi tiếp theo.

4. Việc cần làm trên Supabase

- Chạy lại toàn bộ file `supabase-roles-setup.sql` trong SQL Editor.
- File này sẽ seed dữ liệu cho `vai_tro`, `phan_quyen` và tạo RLS policy cho user đã đăng nhập.
- Sau khi chạy SQL, quay lại trang Phân quyền bấm `Làm mới`, rồi test lại nút `Lưu cấu hình`.
