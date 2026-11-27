# Rà soát logic và test

## Chạy test

Từ thư mục gốc, chạy `npm test`. Chế độ theo dõi: `npm --prefix client run test:watch`.
Cần Node.js 22.12+ hoặc 24+ cho test runner Vitest 5. Đã kiểm tra trên Node.js 24.11.1.

Bộ test gồm 47 trường hợp: 40 kiểm tra hành vi hiện tại hợp lệ và 7 test `it.fails`
tái hiện 6 nhóm lỗi bên dưới. **Test xanh không có nghĩa các lỗi này đã được sửa.**
`it.fails` yêu cầu assertion bên trong thất bại; khi sửa lỗi cần đổi nó thành `it`.
Tất cả repository trong test controller được mock, không gọi Supabase thật.
Chưa có test tích hợp PostgreSQL/RLS hoặc test giao diện end-to-end.

## Lỗi đã tái hiện

### BUG-01 — Cao: cộng thù lao của công chưa duyệt

- Vị trí: `client/src/controllers/payrollController.ts`, `getMatrix`, lọc `userAssignments`.
- Chỉ loại `REJECTED`, nên `PENDING` có `dailyPay = 500` vẫn cộng 500 vào tổng lương.
- Không nhất quán với phần thu nhập đã duyệt ở EmployeePortal và điều kiện chỉnh thù lao của MatrixPayroll.
- Test: `BUG-01` trong `payrollController.test.ts`.
- Đề xuất: giữ công chờ duyệt để hiển thị nếu cần, nhưng chỉ cộng tiền của `APPROVED`.

### BUG-02 — Cao: lỗi truy vấn biến thành bảng lương thiếu dữ liệu

- Vị trí: `client/src/controllers/payrollController.ts`, `getMatrix`, hai `.catch(() => [])`.
- Lỗi danh sách nhân sự trả bảng rỗng; lỗi danh sách job trả lương biến đổi bằng 0, không báo lỗi.
- Test: `BUG-02a`, `BUG-02b` trong `payrollController.test.ts`.
- Các repository còn nuốt lỗi tương tự: `jobRepository.findJobs` và các hàm đọc dữ liệu lương
  `findPeriodByMonthYear`, `findPeriodUserSalaries`, `findDirectPayouts`, `findPayoutRoutings`.
  Các nhánh repository này được ghi nhận qua đọc mã, chưa có test trực tiếp.
- Đề xuất: truyền lỗi lên giao diện, không cho duyệt/xuất bảng lương khi dữ liệu tải không đầy đủ.

### BUG-03 — Cao: assignment ngừng hoạt động vẫn được map và có thể tính lương

- Vị trí: `client/src/models/mappers/index.ts`, `mapJob`.
- `assignments` không lọc `is_active = false`, trong khi `deliverables` có lọc.
- `jobRepository.findJobs` lấy cả nested assignments; `getMatrix` cũng không kiểm tra `isActive`.
- Test: `BUG-03` trong `models/mappers/index.test.ts` xác nhận mapper giữ assignment đã ngừng hoạt động.
- Đề xuất: lọc nested assignment ở query/mapper và phòng vệ ở bước tính lương.

### BUG-04 — Vừa: cập nhật một phần thiết bị xóa liên kết không liên quan

- Vị trí: `client/src/controllers/deviceController.ts`, `update`.
- Gọi `update('d1', { name: 'New name' })` vẫn gửi `owner_id: null`, `category_id: null`.
- Có thể làm mất chủ sở hữu thiết bị cá nhân và liên kết danh mục khi chỉ đổi tên.
- Test: `BUG-04` trong `deviceController.test.ts`.
- Đề xuất: chỉ thêm khóa vào payload khi đầu vào khác `undefined`; vẫn cho phép truyền `null` để xóa có chủ ý.

### BUG-05 — Vừa: hoàn tất bảo trì có thể đổi trạng thái nhầm thiết bị

- Vị trí: `client/src/controllers/deviceController.ts`, `updateMaintenanceLog`.
- `payload.deviceId` được ưu tiên hơn `updated.deviceId` của biên bản vừa lưu.
- Nếu đầu vào sai, biên bản thiết bị A được đóng nhưng thiết bị B trở thành `AVAILABLE`.
- Test: `BUG-05` trong `deviceController.test.ts`.
- Đề xuất: dùng ID của bản ghi đã lưu hoặc từ chối khi hai ID khác nhau.

### BUG-06 — Cao: báo bảo trì thành công dù thiết bị chưa chuyển sang bảo trì

- Vị trí: `client/src/controllers/deviceController.ts`, `reportMaintenance`.
- Tạo log thành công rồi cập nhật trạng thái thất bại bị `.catch(() => {})` bỏ qua.
- Thiết bị có thể vẫn `AVAILABLE` và tiếp tục được bàn giao dù vừa báo hỏng.
- Test: `BUG-06` trong `deviceController.test.ts`.
- Đề xuất: đưa tạo log và đổi trạng thái vào một transaction/RPC hoặc trigger phía database;
  chỉ bỏ catch không giải quyết việc ghi dữ liệu một phần.
- Các luồng trả thiết bị/hoàn tất bảo trì cũng có catch bỏ qua; cần kiểm thử tích hợp,
  vì database đã có trigger đồng bộ trạng thái cho `device_assignments`.

## Ghi chú kỹ thuật

- Không sửa logic nghiệp vụ hoặc migration trong đợt rà soát này.
- Thêm Vitest 5 và nâng Vite lên 6.4.6 để dùng runner đã vá, vẫn tương thích plugin React hiện tại.
- `npm audit` sau cập nhật còn cảnh báo mức cao của dependency có sẵn `xlsx`;
  npm không cung cấp bản vá cho package này. Chưa thay thư viện xuất Excel.
- Build có cảnh báo bundle lớn; đây không phải lỗi logic.
