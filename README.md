# HỆ THỐNG CHẤM CÔNG THEO JOB VÀ QUẢN LÝ THIẾT BỊ UTH-TV

> **Phiên bản:** 2.1 (Tháng 09/2026)  
> **Đơn vị phát triển:** Ban Kỹ thuật & Sản xuất Truyền thông UTH-TV  
> **Trường Đại học Giao thông vận tải TP.HCM (UTH)**

---

## 1. TỔNG QUAN HỆ THỐNG
Dự án được xây dựng dựa trên đầy đủ các yêu cầu trong **Tài liệu Yêu cầu Kỹ thuật (SRS v2.1)** nhằm thay thế phương pháp quản lý bảng tính Excel thủ công, tập trung vào mô hình cốt lõi:
- **Daily Job-based Compensation & Dual-Salary:** Thu nhập hàng tháng gồm 2 thành phần:  
  $$\text{TỔNG LƯƠNG THÁNG} = \text{LƯƠNG CỨNG} + \sum (\text{PHÁT SINH JOB CÁC NGÀY}) + \text{THƯỞNG / CHI KHÁC}$$
- **Giao diện Chấm công Ma trận (Matrix Timesheet):** Ma trận Nhân sự $\times$ Các ngày trong tháng (Ngày 1..31).
- **Ghi nhận Job theo ngày (Daily Job Entry):** Quản lý Chiến dịch lớn, Job sự kiện theo ngày, phân công chuyên môn (Biên tập, MC, Quay phim, Dựng hopecore/recap, Hậu cần, Thiết kế).
- **Luồng chi trả ủy quyền (Payout Routing):** Gom tiền thanh toán qua đại diện (*Tâm chuyển 19.920.000 VNĐ*, *Ngọc chuyển 4.000.000 VNĐ*...).
- **Quản lý thiết bị sản xuất Media:** Phân loại nguồn gốc **CÔNG TY / MEDIA UTH** vs **CÁ NHÂN**, phân công phụ trách máy theo Job (*Device Operator*) và tự động cảnh báo trùng lịch.
- **Phân quyền RBAC:** Ban Quản lý (Admin), Trưởng nhóm (Team Lead), Thành viên/Cộng tác viên (Employee).
- **Xuất báo cáo Excel:** Xuất file Excel chuẩn định dạng ma trận và luồng ủy quyền UTH-TV bằng `ExcelJS`.
- **Hỗ trợ Desktop App:** Cấu hình Tauri sẵn sàng đóng gói ứng dụng Windows cho Kế toán/Quản lý.

---

## 2. DỮ LIỆU MẪU CHUẨN SRS (THÁNG 09/2026)
Hệ thống đã được nạp sẵn toàn bộ dữ liệu mẫu thực tế trong tài liệu:
| Nhân sự | Lương cứng | Ngày làm | Nội dung Job trong ngày | Thù lao phát sinh | Tổng phát sinh tháng | TỔNG LƯƠNG THÁNG | Ghi chú chi trả |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Trịnh Đình Tuyến** | 1.500.000 VNĐ | 04/09<br>04/09 | Họp nghiệm thu cấp bộ<br>Lễ phát động / Sự kiện B | 200.000 VNĐ<br>400.000 VNĐ | 800.000 VNĐ | **2.300.000 VNĐ** | Tâm chuyển 19.920.000 VNĐ |
| **Trần Đăng Khoa** | 1.000.000 VNĐ | 04/09<br>05/09<br>17/09... | Không khí đầu buổi Honda<br>Recap ngang IEC - Sân bay<br>Hopecore 4 năm đại học... | 200.000 VNĐ<br>100.000 VNĐ<br>300.000 VNĐ... | 2.200.000 VNĐ *(13 ngày làm)* | **3.200.000 VNĐ** | Tâm chuyển |
| **Hồng Phan Gia Bảo** | 0 VNĐ | 04/09<br>17/09... | Báo cáo viên SHCD<br>Họp mặt lớp 8411... | 500.000 VNĐ<br>250.000 VNĐ... | 2.170.000 VNĐ *(9 ngày làm)* | **2.170.000 VNĐ** | Tâm chuyển |

**Khoản chi trực tiếp / Thưởng sự kiện:**
- Thù lao Khai giảng Hải Yến: 500.000 VNĐ
- Tiền phòng Bảo Trân: 500.000 VNĐ
- Gia Tiên: 300.000 VNĐ
- Thiện Nhân: 300.000 VNĐ

---

## 3. HƯỚNG DẪN CÀI ĐẶT & KHỞI CHẠY

### Khởi chạy một lệnh duy nhất:
```bash
npm run dev
```
Hệ thống sẽ đồng thời khởi chạy:
- **Backend API:** `http://localhost:3001/api`
- **Frontend Web UI:** `http://localhost:5173`

### Khởi chạy thủ công từng phần (nếu muốn):
```bash
# Backend (Server)
cd server
npm run start:dev

# Frontend (Client)
cd client
npm run dev
```

### Reset hoặc Re-seed Dữ liệu:
```bash
cd server
npx ts-node prisma/seed.ts
```

---

## 4. KIẾN TRÚC KỸ THUẬT
- **Frontend:** React 18 + TypeScript + Ant Design v5 + Tailwind CSS + Lucide Icons + DayJS.
- **Backend API:** NestJS (Modular Monolith) + TypeScript + Prisma ORM + SQLite/PostgreSQL.
- **Báo cáo & Export:** ExcelJS (định dạng màu sắc, border, format tiền tệ VNĐ và 2 sheet ma trận).
- **Desktop Packaging:** Cấu hình Tauri Windows App trong `client/src-tauri`.
