# UTH-TV Media System

<div align="center">
  <img src="client/public/assets/logo-uthtv.png" alt="UTH-TV Logo" width="150"/>
  
  **Hệ Thống Quản Lý Chấm Công, Lương & Thiết Bị**
  
  Trường Đại Học Giao Thông Vận Tải TP.HCM
  
  [![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
  [![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
  [![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
</div>

---

## 📋 Tổng Quan

**UTH-TV Media System** là hệ thống quản lý toàn diện cho đội ngũ sản xuất nội dung truyền hình, bao gồm:

- ✅ **Chấm công theo Job** - Ghi nhận công việc hàng ngày theo từng sự kiện
- 💰 **Tính lương ma trận** - Lương cứng + Lương theo job + Thưởng
- 📹 **Quản lý thiết bị** - Camera, máy quay, thiết bị âm thanh
- 👥 **Hồ sơ nhân sự** - Thông tin chi tiết, ngân hàng, QR code
- 🔐 **Phân quyền an toàn** - Admin, Team Lead, Employee
- 📊 **Báo cáo chi tiết** - Xuất Excel, theo dõi lương theo tháng

---

## 🚀 Tính Năng Chính

### 1. Bảng Chấm Công Ma Trận (Matrix Payroll)
- Hiển thị lương của tất cả nhân viên theo tháng
- Tính toán tự động: `Lương cứng + Tiền công job + Thưởng`
- Phân loại nguồn chi: Tâm chuyển, Đơn vị, v.v.
- Xuất file Excel báo cáo

### 2. Quản Lý Job Theo Ngày
- Tạo job cho từng sự kiện (quay phim, livestream, v.v.)
- Phân công nhân viên theo vai trò
- Thiết lập thù lao cho từng vai trò
- Timeline hiển thị job theo ngày

### 3. Quản Lý Thiết Bị
- Danh sách thiết bị: Camera, Gimbal, Mic, v.v.
- Giao thiết bị cho operator theo job
- Theo dõi tình trạng: Đang dùng, Bảo trì, Sẵn sàng
- Lịch sử mượn/trả thiết bị

### 4. Employee Portal
- Xem lương cá nhân chi tiết
- Cập nhật thông tin ngân hàng & QR code
- Đổi mật khẩu bảo mật
- Lịch sử làm việc & thiết bị được giao

### 5. Bảo Mật & Session
- JWT Authentication với Supabase
- Một tài khoản chỉ đăng nhập 1 thiết bị
- Row Level Security (RLS)
- Auto logout khi phát hiện đăng nhập ở nơi khác

---

## 🛠️ Công Nghệ Sử Dụng

### Frontend
- **React 18** - UI Library
- **TypeScript** - Type Safety
- **Vite** - Build Tool
- **TailwindCSS** - Styling
- **Ant Design** - UI Components
- **Day.js** - Date Manipulation

### Backend
- **Supabase** - Backend as a Service
  - PostgreSQL Database
  - Authentication
  - Row Level Security
  - Real-time subscriptions
- **Supabase Edge Functions** - Serverless Functions

### Deployment
- **Vercel** - Frontend Hosting
- **Supabase Cloud** - Database & Auth

---

## 📦 Cài Đặt & Chạy Dự Án

### Yêu Cầu Hệ Thống
- Node.js >= 18.x
- npm hoặc yarn
- Supabase Account

### 1. Clone Repository
```bash
git clone https://github.com/phuocem/UTH_TV.git
cd UTH_TV
```

### 2. Cài Đặt Dependencies
```bash
cd client
npm install
```

### 3. Cấu Hình Environment Variables

Tạo file `client/.env.local`:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 4. Setup Database

Chạy file `supabase-schema.sql` trong Supabase SQL Editor:

```bash
# Copy nội dung file supabase-schema.sql
# Paste vào Supabase Dashboard → SQL Editor → Run
```

### 5. Chạy Development Server
```bash
npm run dev
```

Truy cập: `http://localhost:5173`

### 6. Build Production
```bash
npm run build
npm run preview
```

---

## 🗄️ Database Schema

### Core Tables

#### `users`
Thông tin nhân viên
- `id`, `name`, `email`, `password`
- `role`: ADMIN | TEAM_LEAD | EMPLOYEE
- `department`, `phone`, `avatar_url`
- `base_salary`, `bank_number`, `bank_name`, `bank_holder`, `bank_qr_code`

#### `jobs`
Công việc theo ngày
- `id`, `date`, `title`, `location`, `shift_time`
- `campaign_id` (FK)

#### `job_assignments`
Phân công nhân viên vào job
- `id`, `job_id` (FK), `user_id` (FK)
- `role`, `role_title`, `daily_pay`
- `status`: PENDING | APPROVED | REJECTED

#### `devices`
Thiết bị media
- `id`, `code`, `name`, `type`
- `ownership`: COMPANY | PERSONAL
- `condition`: AVAILABLE | BORROWED | MAINTENANCE

#### `device_assignments`
Giao thiết bị cho operator
- `id`, `device_id` (FK), `operator_id` (FK), `job_id` (FK)
- `borrow_date`, `return_date`, `status`

#### `salary_periods`
Kỳ lương theo tháng
- `id`, `month`, `year`, `title`
- `is_approved`, `approved_by`, `is_locked`

#### `user_sessions`
Session tracking (1 user = 1 device)
- `id`, `user_id` (FK), `session_token`
- `device_info`, `user_agent`, `expires_at`

---

## 👥 Phân Quyền

### Admin
- ✅ Toàn quyền quản lý hệ thống
- ✅ Tạo/sửa/xóa users
- ✅ Duyệt và khóa kỳ lương
- ✅ Quản lý tất cả thiết bị

### Team Lead
- ✅ Tạo và quản lý jobs
- ✅ Phân công nhân viên
- ✅ Xem báo cáo lương
- ⛔ Không thể xóa users

### Employee
- ✅ Xem lương cá nhân
- ✅ Cập nhật thông tin cá nhân
- ✅ Báo cáo trả thiết bị
- ⛔ Không thể tạo jobs

---

## 🔐 Bảo Mật

### Authentication
- JWT tokens từ Supabase Auth
- Password hashing với bcrypt
- Session expires sau 7 ngày

### Session Management
- Một tài khoản chỉ đăng nhập 1 thiết bị cùng lúc
- Tự động logout session cũ khi đăng nhập mới
- Kiểm tra session mỗi 30 giây

### Row Level Security (RLS)
- Policies kiểm soát quyền truy cập database
- Users chỉ xem/sửa dữ liệu của mình
- Admin có full access

---

## 📱 Screenshots

### Dashboard - Bảng Chấm Công Ma Trận
Hiển thị lương tất cả nhân viên theo tháng với 3 nguồn thu nhập.

### Employee Portal
Nhân viên xem lương, cập nhật thông tin ngân hàng & QR code.

### Quản Lý Job
Timeline jobs theo ngày, phân công operator.

### Quản Lý Thiết Bị
Danh sách thiết bị, giao máy cho operator theo job.

---

## 📝 API Endpoints

### Authentication
```typescript
POST   /auth/login              // Đăng nhập
POST   /auth/users              // Tạo user mới (Admin)
PUT    /auth/users/:id          // Cập nhật user
GET    /auth/users              // Lấy danh sách users
```

### Payroll
```typescript
GET    /payroll/matrix?month=X&year=Y    // Bảng lương ma trận
POST   /payroll/periods                  // Tạo kỳ lương
PUT    /payroll/periods/:id/approve      // Duyệt kỳ lương
POST   /payroll/direct-payout            // Thêm khoản chi trực tiếp
```

### Jobs
```typescript
GET    /jobs?month=X&year=Y     // Lấy jobs theo tháng
POST   /jobs                    // Tạo job mới
PUT    /jobs/:id                // Cập nhật job
POST   /jobs/:id/assignments    // Phân công nhân viên
```

### Devices
```typescript
GET    /devices                        // Danh sách thiết bị
POST   /devices/assign                 // Giao thiết bị
PUT    /devices/assignments/:id/return // Trả thiết bị
```

---

## 🐛 Troubleshooting

### Lỗi kết nối Supabase
```bash
# Kiểm tra .env.local có đúng không
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...

# Clear cache và rebuild
rm -rf node_modules dist
npm install
npm run dev
```

### Lỗi "Cannot find table"
```sql
-- Chạy lại schema trong Supabase SQL Editor
-- Copy nội dung supabase-schema.sql và Run
```

### Bị logout liên tục
```sql
-- Xóa tất cả sessions cũ
TRUNCATE TABLE user_sessions;
```

---

## 🤝 Đóng Góp

Mọi đóng góp đều được chào đón! Vui lòng:

1. Fork repository
2. Tạo branch mới: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Mở Pull Request

---

## 📄 License

Dự án này thuộc về **UTH-TV Media Hub** - Trường Đại Học Giao Thông Vận Tải TP.HCM.

Chỉ sử dụng cho mục đích nội bộ.

---

## 👨‍💻 Tác Giả

**UTH-TV Media Hub**  
Trường Đại Học Giao Thông Vận Tải TP.HCM

📧 Email: media@uth.edu.vn  
🌐 Website: https://uthmedia.edu.vn

---

## 🙏 Cảm Ơn

- React Team
- Supabase Team
- Ant Design Team
- Tailwind CSS Team
- Tất cả contributors

---

<div align="center">
  Made with ❤️ by UTH-TV Media Hub
  
  © 2026 UTH-TV Media System v2.1
</div>
