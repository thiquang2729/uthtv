<div align="center">
  <img src="client/public/assets/logo-uthtv.png" alt="UTH-TV Logo" width="140"/>
  
  # UTH-TV Media System
  
  **Hệ thống quản lý chấm công · Tiền lương · Thiết bị**
  
  [![Website](https://www.phuocem.info/)](https://www.phuocem.info/)
</div>

---

## Giới thiệu

**UTH-TV Media System** là nền tảng quản lý hoạt động của đội ngũ **UTH-TV Media Hub**, hỗ trợ số hóa toàn bộ quy trình:

- Chấm công
- Tính lương
- Phân công công việc
- Quản lý thiết bị

Tất cả được tích hợp trên **một hệ thống duy nhất**.

---

## Kiểm thử

```sh
npm test
npm run build
```

Test dùng Node.js 22.12+ hoặc 24+. Chi tiết lỗi logic đã tìm thấy và cách đọc
các test lỗi đã biết (`it.fails`): [docs/logic-review.md](docs/logic-review.md).

## Công nghệ sử dụng

| Thành phần          | Công nghệ                              |
|---------------------|----------------------------------------|
| Frontend            | React 18 · TypeScript · Vite           |
| UI                  | Tailwind CSS · Ant Design              |
| Backend             | Supabase · PostgreSQL · Edge Functions |
| Authentication      | Supabase Auth · JWT · RLS              |
| Deployment          | Vercel                                 |

---

## Phân quyền hệ thống

| Vai trò     | Quyền hạn                                                      |
|-------------|----------------------------------------------------------------|
| Admin       | Quản lý toàn bộ hệ thống, nhân sự, thiết bị và kỳ lương       |
| Team Lead   | Quản lý Job, phân công nhân sự và theo dõi báo cáo            |
| Employee    | Theo dõi công việc, thu nhập và thông tin cá nhân             |

---

<div align="center">

### UTH-TV MEDIA HUB

**One Platform. Better Management. Smarter Workflow.**
<br>

© 2026 UTH-TV Media System ·

</div>
