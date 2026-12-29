# Rà soát logic, bảo mật và kiểm thử

## Chạy kiểm thử & build

Từ thư mục gốc:

```sh
npm test
npm run build
```

- Test runner: **Vitest 4.1.12** kết hợp **Vite 6.4+**.
- Chế độ theo dõi: `npm --prefix client run test:watch`.
- Tất cả repository trong unit test được mock, không gọi Supabase thật.
- Có test PostgreSQL cho migration 010 tại [supabase/tests/010_regression.sql](../supabase/tests/010_regression.sql). Chạy riêng trên database kiểm thử sau migration, với quyền tạo dữ liệu mẫu và chuyển sang role `authenticated`. Script kết thúc bằng `rollback`. Chưa có test giao diện end-to-end.

## Nâng cấp kỳ lương và đăng ký Job kèm thiết bị

Trên hệ thống đã cập nhật đến migration 009, chạy [migration 010](../supabase/migrations/010_payroll_snapshot_and_atomic_job_join.sql) trong Supabase SQL Editor trước khi triển khai client mới. **Không chạy `database_complete.sql` trên hệ thống đang có dữ liệu** vì script khởi tạo sẽ xóa dữ liệu cũ.

- Khi chốt, PostgreSQL lưu dữ liệu tính lương trong cùng giao dịch. Ma trận, file Excel, luồng chi trả và thẻ thu nhập đọc từ bản đã chốt. Chuyển sang trạng thái đã thanh toán vẫn giữ bản này. Mở khóa sẽ bỏ bản chốt và kỳ lương quay lại dùng số liệu hiện hành. Chốt lại sẽ tạo bản mới.
- Với các kỳ đã khóa từ trước, migration lưu số liệu còn có tại thời điểm nâng cấp. Nên đối chiếu với file lương đã xuất nếu lương cơ bản từng thay đổi. Chạy lại migration sẽ giữ nguyên các bản đã lưu.
- Đăng ký Job kèm thiết bị ở Cổng cá nhân và Quản lý Job dùng chung một giao dịch. Nếu một bước thất bại, cả hai bước được hoàn tác. Có thể chọn máy khác hoặc bỏ chọn máy và gửi lại.

## Các lỗi logic trước đây (BUG-01 → BUG-06)

Toàn bộ 6 nhóm lỗi tái hiện ở đợt rà soát trước đã được xử lý và kiểm chứng bằng unit test (không còn `it.fails`):
- **BUG-01:** `payrollController.getMatrix` chỉ cộng `dailyPay` của phân công `APPROVED` vào tổng thù lao biến đổi.
- **BUG-02 & MED-01:** `payrollController.getMatrix` không nuốt lỗi truy vấn nhân sự, job, kỳ lương, lương cứng, thưởng/phụ cấp và luồng chi trả.
- **BUG-03:** `mapJob` lọc bỏ `assignments` và `deviceAssignments` có `is_active = false`.
- **BUG-04:** `deviceController.update` chỉ đưa các trường khác `undefined` vào payload cập nhật.
- **BUG-05:** `deviceController.updateMaintenanceLog` đối chiếu `updated.deviceId` và báo lỗi khi không khớp `payload.deviceId`.
- **BUG-06 & MED-02:** `deviceController.reportMaintenance` không bỏ qua lỗi cập nhật thiết bị; migration `005` bổ sung trigger `trg_sync_device_status_from_maintenance` để đồng bộ trạng thái thiết bị ngay trong cùng transaction DB.

## Các hạng mục khắc phục đợt Audit (Migration 005 & Client)

Chi tiết triển khai database nằm tại `supabase/migrations/005_audit_security_and_logic_fixes.sql` (và đã được đồng bộ đầy đủ vào `supabase/database_complete.sql`):

1. **Phân cấp bảo vệ `users` (`protect_user_update`):** Khôi phục đầy đủ lớp chặn leo thang đặc quyền (`ADMIN` không được tự đổi `role` thành `SUPER_ADMIN`, không được chỉnh/khóa `ADMIN`/`SUPER_ADMIN` khác), chặn sửa `email`/`active`, và tự thu hồi `session_token` khi khóa tài khoản.
2. **Chống Stored XSS minh chứng (`proofStorage.ts`, `ProofPreviewModal.tsx`, trigger DB):** Chặn `data:image/svg+xml`, `.svg` và mọi URL ngoài `http(s)://` / ảnh raster base64 hợp lệ; luôn mở tab mới với `noopener,noreferrer`.
3. **Bảo mật cột thù lao `job_assignments.daily_pay`:** Thu hồi quyền `SELECT` trực tiếp trên cột `daily_pay` đối với role `authenticated`, thay bằng RPC `get_visible_assignment_pays` chỉ trả về thù lao cho `ADMIN`/`SUPER_ADMIN` hoặc chính chủ phân công.
4. **Quyền cập nhật `job_media_deliverables`:** Policy `UPDATE` giới hạn cho `ADMIN`/`SUPER_ADMIN` hoặc thành viên đang được phân công hợp lệ trong chính Job đó.
5. **Xác minh Top 1 vinh danh (`guard_monthly_top_quote_insert`):** Tính đúng xếp hạng theo từng Ban (`TECHNICAL`, `CONTENT`, `LOGISTICS`) và chỉ cho phép người đứng Top 1 của Ban đó lưu câu nói dấu ấn.
6. **Đồng bộ Audit Logs (`log_system_audit` & `auditRepository.ts`):** Chuẩn hóa JSON diff từng trường + gắn trigger cho toàn bộ 12 bảng nghiệp vụ trọng yếu; hỗ trợ đọc tương thích ngược cả bản ghi cũ dạng `{ old, new }`.
7. **Sửa lỗi thiết bị & Job:** Xóa phân công thiết bị trước khi đổi trạng thái thiết bị (`unassignDevice`), bỏ chèn trùng phiếu bảo trì phía client khi `returnDevice` báo hỏng (`ISSUE`), lưu đầy đủ cột `jobs.end_date`, gỡ inline script trùng lặp trong `client/index.html`, và đồng bộ security headers (`vercel.json`, `client/vercel.json`) cùng CORS có cấu hình ở Edge Function `create-user`.
8. **Dependencies:** Gỡ bỏ 2 gói không dùng trực tiếp (`axios`, `xlsx`), vá `postcss-selector-parser` và nâng cấp `vite` lên bản 6.4+ đã vá lỗ hổng.
