# Tính Năng Phát Hiện Đăng Nhập Đa Thiết Bị

## Tổng Quan

Hệ thống đã được bổ sung tính năng **phát hiện và ngăn chặn đăng nhập đồng thời từ nhiều thiết bị**. Khi một tài khoản đăng nhập ở thiết bị mới, tất cả các session cũ sẽ bị đăng xuất tự động.

## Cơ Chế Hoạt Động

### 1. Khi Đăng Nhập
- Hệ thống tạo một `session_token` duy nhất cho mỗi phiên đăng nhập
- Lưu thông tin thiết bị (device info, user agent) vào bảng `user_sessions`
- Kiểm tra xem user có session active khác không:
  - **Có**: Xóa tất cả session cũ, chỉ giữ session mới
  - **Không**: Tạo session mới bình thường

### 2. Trong Quá Trình Sử Dụng
- Mỗi **30 giây**, hệ thống tự động kiểm tra:
  - Session hiện tại có còn hợp lệ không
  - Có session khác của cùng user được tạo sau đó không
- Nếu phát hiện session khác:
  - Hiển thị thông báo: *"Tài khoản của bạn đang được đăng nhập ở thiết bị khác!"*
  - Tự động đăng xuất ngay lập tức
  - Xóa session token khỏi localStorage

### 3. Khi Đăng Xuất
- Xóa session record khỏi database
- Xóa token khỏi localStorage
- Dừng interval check session

## Database Schema

### Bảng `user_sessions`

```sql
CREATE TABLE user_sessions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),      -- User sở hữu session này
  session_token TEXT UNIQUE,              -- JWT access token hoặc UUID
  device_info TEXT,                       -- Loại thiết bị (iPhone, Windows PC, v.v.)
  ip_address TEXT,                        -- IP address (tùy chọn)
  user_agent TEXT,                        -- User agent string đầy đủ
  last_activity TIMESTAMP,                -- Lần hoạt động cuối cùng
  created_at TIMESTAMP,                   -- Thời gian tạo session
  expires_at TIMESTAMP DEFAULT NOW() + 7 DAYS  -- Thời gian hết hạn
);
```

### Indexes
- `idx_user_sessions_user_id`: Tìm session theo user
- `idx_user_sessions_token`: Tìm session theo token
- `idx_user_sessions_expires`: Lọc session hết hạn

## API Methods

### `authApi.getDeviceInfo()`
Phát hiện loại thiết bị từ User Agent:
- iPhone, iPad, Android (mobile)
- Windows PC, Mac, Linux (desktop)

### `authApi.checkActiveSession(userId, currentToken)`
Kiểm tra xem user có session khác đang active không (trừ session hiện tại)

### `authApi.createSession(userId, sessionToken)`
Tạo session record mới trong database

### `authApi.updateSessionActivity(sessionToken)`
Cập nhật `last_activity` để tracking hoạt động

### `authApi.deleteSession(sessionToken)`
Xóa một session cụ thể

### `authApi.deleteAllUserSessions(userId)`
Xóa tất cả sessions của một user (dùng khi force logout)

## Flow Chart

```
User đăng nhập
    ↓
Tạo session_token
    ↓
Kiểm tra sessions active khác? ──Yes──> Xóa tất cả sessions cũ
    ↓ No
Tạo session mới
    ↓
Lưu vào database
    ↓
Start interval check (30s)
    ↓
┌─────────────────────────────────┐
│ Mỗi 30 giây:                    │
│ - Check session còn hợp lệ?     │
│ - Có session khác mới hơn?      │
│ - Update last_activity          │
└─────────────────────────────────┘
    ↓
Session khác phát hiện? ──Yes──> Force logout + Thông báo
    ↓ No
Tiếp tục sử dụng
```

## Cách Test

### Test 1: Đăng nhập cùng tài khoản trên 2 thiết bị
1. Đăng nhập tài khoản A trên Chrome
2. Đăng nhập tài khoản A trên Firefox (hoặc máy khác)
3. **Kết quả**: Session trên Chrome bị logout tự động trong vòng 30 giây

### Test 2: Đăng xuất thủ công
1. Đăng nhập tài khoản A
2. Click "Đăng xuất"
3. **Kết quả**: Session bị xóa khỏi database, không thể sử dụng tiếp

### Test 3: Session hết hạn
1. Đăng nhập và để yên 7 ngày
2. **Kết quả**: Session tự động hết hạn, bị đăng xuất

## Migration

Nếu database đã tồn tại, chạy file `SESSION_MANAGEMENT_MIGRATION.sql` để thêm bảng `user_sessions`.

```bash
# Copy SQL và paste vào Supabase SQL Editor
cat SESSION_MANAGEMENT_MIGRATION.sql
```

## Cấu Hình

### Thay đổi thời gian check
Trong `App.tsx`, thay đổi interval time (mặc định 30000ms = 30s):

```typescript
const interval = setInterval(async () => {
  // Check logic...
}, 30000); // <- Thay đổi số này (đơn vị: milliseconds)
```

### Thay đổi thời gian hết hạn session
Trong database schema hoặc migration, thay đổi `expires_at`:

```sql
expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '7 days')
                                        -- ^ Thay '7 days' thành '1 hour', '3 days', v.v.
```

## Security Notes

1. **Session Token**: Sử dụng JWT access token từ Supabase Auth làm session identifier
2. **Auto Cleanup**: Session hết hạn sau 7 ngày tự động
3. **Force Logout**: Khi đăng nhập mới, sessions cũ bị xóa ngay lập tức
4. **Activity Tracking**: `last_activity` được update mỗi 30s để tracking

## Troubleshooting

### Session check không hoạt động
- Kiểm tra console có lỗi không
- Verify bảng `user_sessions` đã được tạo trong Supabase
- Check RLS policy đã enable chưa

### Bị logout liên tục
- Kiểm tra session token có được lưu đúng không
- Verify logic `checkActiveSession` không bị lỗi

### Session không bị xóa khi đăng nhập ở thiết bị khác
- Check API `deleteAllUserSessions` có được gọi không
- Verify database có record sessions không

## Future Improvements

1. **Cho phép giới hạn số thiết bị**: Thay vì xóa hết, cho phép max 2-3 thiết bị
2. **Notification**: Gửi email/SMS khi có đăng nhập mới
3. **Session Management UI**: Trang quản lý danh sách thiết bị đang đăng nhập
4. **IP Tracking**: Lưu và hiển thị IP address của mỗi session
5. **Trusted Devices**: Cho phép đánh dấu thiết bị tin cậy

---

**Version**: 1.0  
**Date**: 2026-01-08  
**Author**: UTH-TV Media System
