# UTH-TV Media System

<div align="center">

  <img src="client/public/assets/logo-uthtv.png" alt="UTH-TV Logo" width="130"/>

  # UTH-TV MEDIA SYSTEM

  **Hệ thống quản lý chấm công, tiền lương & thiết bị**

  Trường Đại học Giao thông Vận tải TP.HCM

  ![React](https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB)
  ![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)
  ![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?logo=supabase&logoColor=white)
  ![Tailwind](https://img.shields.io/badge/TailwindCSS-38B2AC?logo=tailwindcss&logoColor=white)
  ![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)

</div>

---

## ✦ Giới thiệu

**UTH-TV Media System** là nền tảng quản lý hoạt động của đội ngũ UTH-TV Media Hub, giúp số hóa quy trình chấm công, tính lương, phân công công việc và quản lý thiết bị trên cùng một hệ thống.

## ✦ Tính năng nổi bật

| Module | Chức năng |
|---|---|
| **Matrix Payroll** | Chấm công theo Job, tính lương và xuất Excel |
| **Job Management** | Tạo sự kiện, phân công nhân sự, thiết lập thù lao |
| **Device Management** | Quản lý, bàn giao và theo dõi thiết bị |
| **Employee Portal** | Tra cứu lương, cập nhật thông tin cá nhân và ngân hàng |
| **User Management** | Quản lý hồ sơ và phân quyền người dùng |
| **Reports** | Thống kê công việc và tổng hợp thu nhập |

## ✦ Công nghệ

- **Frontend:** React 18, TypeScript, Vite
- **UI:** Tailwind CSS, Ant Design
- **Backend:** Supabase, PostgreSQL, Edge Functions
- **Authentication:** Supabase Auth, JWT, RLS
- **Deployment:** Vercel

## ✦ Phân quyền hệ thống

- **Admin:** Quản lý toàn bộ hệ thống, nhân sự, thiết bị và kỳ lương.
- **Team Lead:** Quản lý Job, phân công nhân sự và theo dõi báo cáo.
- **Employee:** Theo dõi công việc, thu nhập và thông tin cá nhân.

## ✦ Cài đặt

**1. Clone dự án**

```bash
git clone https://github.com/phuocem/UTH_TV.git
cd UTH_TV/client
```

**2. Cài đặt dependencies**

```bash
npm install
```

**3. Cấu hình `.env.local`**

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**4. Khởi chạy**

```bash
npm run dev
```

**5. Build production**

```bash
npm run build
```

## ✦ Bảo mật

- Xác thực tài khoản bằng Supabase Auth.
- Phân quyền truy cập bằng Row Level Security (RLS).
- Quản lý phiên đăng nhập trên từng thiết bị.
- Bảo vệ dữ liệu nhân sự và thông tin thanh toán.

---

<div align="center">

  **UTH-TV MEDIA HUB**

  *One Platform. Better Management. Smarter Workflow.*

  [Website](https://uthmedia.edu.vn) · [Email](mailto:media@uth.edu.vn)

  © 2026 UTH-TV Media System · Version 2.1

</div>