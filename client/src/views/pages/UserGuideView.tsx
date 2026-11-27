import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ReadOutlined,
  SafetyCertificateOutlined,
  UserSwitchOutlined,
  UserOutlined,
  TableOutlined,
  CalendarOutlined,
  VideoCameraOutlined,
  TeamOutlined,
  HistoryOutlined,
  ArrowRightOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  FileDoneOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { User } from '../../models/entities';
import './UserGuideView.css';

interface UserGuideViewProps {
  currentUser: User | null;
  onNavigateTab: (tab: string) => void;
}

type RoleGuideKey = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';

export const UserGuideView: React.FC<UserGuideViewProps> = ({
  currentUser,
  onNavigateTab,
}) => {
  const userRole: RoleGuideKey =
    currentUser?.role === 'SUPER_ADMIN'
      ? 'SUPER_ADMIN'
      : currentUser?.role === 'ADMIN'
      ? 'ADMIN'
      : 'EMPLOYEE';

  const visibleRoles: RoleGuideKey[] =
    userRole === 'SUPER_ADMIN'
      ? ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE']
      : userRole === 'ADMIN'
      ? ['ADMIN', 'EMPLOYEE']
      : ['EMPLOYEE'];

  const [selectedRole, setSelectedRole] = useState<RoleGuideKey>(userRole);
  const activeRole: RoleGuideKey = visibleRoles.includes(selectedRole)
    ? selectedRole
    : userRole;

  return (
    <div className="ug-compact-container">
      {/* Header gọn gàng */}
      <div className="ug-compact-header">
        <div className="flex items-center gap-2.5">
          <div className="ug-compact-icon">
            <ReadOutlined />
          </div>
          <div>
            <h2 className="ug-compact-title">Hướng Dẫn Nhanh UTH-TV Media Hub</h2>
            <p className="ug-compact-subtitle">
              Quy trình làm việc và ghi nhớ cốt lõi — súc tích, dễ nhớ trong 30 giây.
            </p>
          </div>
        </div>

        {/* Chuyển vai trò */}
        <Tabs
          value={activeRole}
          onValueChange={(val) => setSelectedRole(val as RoleGuideKey)}
        >
          <TabsList className="flex-wrap h-auto">
            {visibleRoles.includes('EMPLOYEE') && (
              <TabsTrigger value="EMPLOYEE" className="text-xs font-semibold">
                <UserOutlined />
                <span>Nhân Viên / CTV</span>
                {userRole === 'EMPLOYEE' && <Badge variant="teal" className="text-[10px] py-0 px-1.5">Bạn</Badge>}
              </TabsTrigger>
            )}

            {visibleRoles.includes('ADMIN') && (
              <TabsTrigger value="ADMIN" className="text-xs font-semibold">
                <UserSwitchOutlined />
                <span>Quản Trị Viên (Admin)</span>
                {userRole === 'ADMIN' && <Badge variant="error" className="text-[10px] py-0 px-1.5">Bạn</Badge>}
              </TabsTrigger>
            )}

            {visibleRoles.includes('SUPER_ADMIN') && (
              <TabsTrigger value="SUPER_ADMIN" className="text-xs font-semibold">
                <SafetyCertificateOutlined />
                <span>Thống Trị</span>
                {userRole === 'SUPER_ADMIN' && <Badge variant="teal" className="text-[10px] py-0 px-1.5">Bạn</Badge>}
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>
      </div>

      {/* Nội dung 3 bước theo vai trò */}
      <div className="ug-compact-card">
        {activeRole === 'EMPLOYEE' && (
          <>
            <div className="ug-role-intro emp">
              <span className="font-extrabold text-[#0284c7]">👤 VAI TRÒ NHÂN VIÊN / CỘNG TÁC VIÊN</span>
              <span className="text-slate-500 text-xs"> — 3 Bước tác nghiệp & ghi nhận hoàn thành</span>
            </div>

            <div className="ug-steps-row">
              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num emp">1</span>
                  <div className="font-bold text-slate-900 text-sm">Đăng Ký Tham Gia Job</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Vào <strong>Cổng Cá Nhân</strong> hoặc <strong>Lịch Quay</strong> ➔ Bấm <strong>&quot;Tham gia dự án&quot;</strong> ➔ Chọn chuyên môn (Quay/Dựng/MC...) và tích chọn thiết bị cần dùng trong kho.
                </div>
                <div className="text-[11px] text-teal-700 bg-teal-50 p-1.5 rounded mt-2 border border-teal-100">
                  ✓ Hệ thống tự lấy thông tin của bạn, không cho đăng ký hộ.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('portal')}
                  className="ug-btn-action emp"
                >
                  <span>Mở Cổng Cá Nhân</span>
                  <ArrowRightOutlined />
                </button>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num emp">2</span>
                  <div className="font-bold text-slate-900 text-sm">Tác Nghiệp & Nộp File</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Quay dựng xong, bấm <strong>&quot;Nộp sản phẩm Media&quot;</strong> trên Job để dán link <strong>Google Drive</strong> hoặc bài đăng. Ban Quản Lý nghiệm thu và bấm <strong>&quot;Xong&quot;</strong>.
                </div>
                <div className="text-[11px] text-sky-700 bg-sky-50 p-1.5 rounded mt-2 border border-sky-100">
                  ✓ Sau khi Quản lý nghiệm thu và bấm &quot;Xong&quot;, ca tác nghiệp của bạn mới được tính là hoàn thành hợp lệ.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('jobs')}
                  className="ug-btn-action emp"
                >
                  <span>Mở Lịch Quay & Job</span>
                  <ArrowRightOutlined />
                </button>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num emp">3</span>
                  <div className="font-bold text-slate-900 text-sm">Cập Nhật STK Ngân Hàng</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Cập nhật đúng <strong>Số Tài Khoản VietQR</strong> tại Cổng Cá Nhân để Ban Quản Lý thực hiện chuyển khoản quyết toán định kỳ.
                </div>
                <div className="text-[11px] text-emerald-700 bg-emerald-50 p-1.5 rounded mt-2 border border-emerald-100">
                  ✓ Quy định bảo mật: Mức thù lao và quyết toán lương được bảo mật tuyệt đối bởi Ban Quản Lý và chi trả trực tiếp qua ngân hàng.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('portal')}
                  className="ug-btn-action emp"
                >
                  <span>Mở Cổng Cá Nhân</span>
                  <ArrowRightOutlined />
                </button>
              </div>
            </div>
          </>
        )}

        {activeRole === 'ADMIN' && (
          <>
            <div className="ug-role-intro adm">
              <span className="font-extrabold text-[#be123c]">🛡️ VAI TRÒ QUẢN TRỊ VIÊN (ADMIN)</span>
              <span className="text-slate-500 text-xs"> — 3 Bước điều phối, giao máy & chấm công</span>
            </div>

            <div className="ug-steps-row">
              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num adm">1</span>
                  <div className="font-bold text-slate-900 text-sm">Lên Lịch Job & Giao Máy</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Bấm <strong>&quot;+ Tạo Job Mới&quot;</strong> (nhập địa điểm, ngày, giờ bắt đầu) ➔ Phân công Ekip ➔ Vào <strong>Kho Thiết Bị</strong> giao máy cho người trong Ekip (hệ thống tự chống trùng máy cùng ngày).
                </div>
                <div className="text-[11px] text-rose-700 bg-rose-50 p-1.5 rounded mt-2 border border-rose-100">
                  ✓ Giờ bắt đầu là bắt buộc; không thể chọn ngày/giờ trong quá khứ.
                </div>
                <div className="flex gap-2 mt-auto pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('jobs')}
                    className="ug-btn-action adm flex-1"
                  >
                    <span>Lịch Job</span>
                    <ArrowRightOutlined />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('devices')}
                    className="ug-btn-action adm flex-1"
                  >
                    <span>Kho Máy</span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num adm">2</span>
                  <div className="font-bold text-slate-900 text-sm">Nghiệm Thu Ca Quay</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Kiểm tra link Drive nộp bài của nhân sự. Khi ca quay hoàn tất, bấm nút <strong>&quot;Xong&quot;</strong> cạnh tên nhân sự để mở khóa nhập lương.
                </div>
                <div className="text-[11px] text-amber-700 bg-amber-50 p-1.5 rounded mt-2 border border-amber-100">
                  ✓ Chỉ Job ở trạng thái &quot;Đã xong&quot; mới nhập được thù lao.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('jobs')}
                  className="ug-btn-action adm mt-auto"
                >
                  <span>Mở Lịch Quay & Job</span>
                  <ArrowRightOutlined />
                </button>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num adm">3</span>
                  <div className="font-bold text-slate-900 text-sm">Chấm Công & Khóa Sổ</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Mở <strong>Bảng Lương</strong> ➔ Nhấp vào Job để nhập thù lao cho Nhân viên ➔ Kiểm tra tổng quỹ lương ➔ Bấm <strong>&quot;Duyệt Bảng Lương&quot;</strong> để chốt sổ tháng và xuất file Excel.
                </div>
                <div className="text-[11px] text-purple-700 bg-purple-50 p-1.5 rounded mt-2 border border-purple-100">
                  ✓ Admin chỉ chấm lương cho Nhân viên; không tự sửa lương Admin.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('matrix')}
                  className="ug-btn-action adm mt-auto"
                >
                  <span>Mở Bảng Lương Ma Trận</span>
                  <ArrowRightOutlined />
                </button>
              </div>
            </div>
          </>
        )}

        {activeRole === 'SUPER_ADMIN' && (
          <>
            <div className="ug-role-intro sup">
              <span className="font-extrabold text-[#005f5a]">👑 VAI TRÒ THỐNG TRỊ (SUPER ADMIN)</span>
              <span className="text-slate-500 text-xs"> — Giám sát tối cao, điều chỉnh lương & Audit</span>
            </div>

            <div className="ug-steps-row">
              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num sup">1</span>
                  <div className="font-bold text-slate-900 text-sm">Toàn Quyền Lương & Mở Khóa</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Tự do sửa lương cứng & thù lao của cả Admin và Nhân viên. Khi bảng lương đã chốt sổ, chỉ duy nhất Thống Trị có nút <strong>&quot;Mở Lại (Chuyển Về Chưa Duyệt)&quot;</strong>.
                </div>
                <div className="text-[11px] text-teal-700 bg-teal-50 p-1.5 rounded mt-2 border border-teal-100">
                  ✓ Thống Trị đứng độc lập, không xuất hiện trong bảng nhận tiền.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('matrix')}
                  className="ug-btn-action sup mt-auto"
                >
                  <span>Quản Lý Bảng Lương</span>
                  <ArrowRightOutlined />
                </button>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num sup">2</span>
                  <div className="font-bold text-slate-900 text-sm">Nhật Ký Audit Độc Quyền</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Menu bảo mật chỉ hiển thị riêng cho Thống Trị. Tự động ghi lại và so sánh giá trị <strong>Trước (Cũ) ➔ Sau (Mới)</strong> của mọi thao tác sửa lương, sửa thiết bị từ Admin.
                </div>
                <div className="text-[11px] text-rose-700 bg-rose-50 p-1.5 rounded mt-2 border border-rose-100">
                  ✓ Kiểm soát minh bạch tuyệt đối toàn bộ hệ thống UTH-TV.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('audit')}
                  className="ug-btn-action sup mt-auto"
                >
                  <span>Mở Nhật Ký Audit</span>
                  <ArrowRightOutlined />
                </button>
              </div>

              <div className="ug-step-box">
                <div className="ug-step-header">
                  <span className="ug-num sup">3</span>
                  <div className="font-bold text-slate-900 text-sm">Phân Quyền & Nhân Sự</div>
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Thêm thành viên mới, phân bổ khối chuyên môn, cấp quyền Quản Trị Viên (Admin) hoặc đặt lại mật khẩu cho bất kỳ ai khi cần thiết.
                </div>
                <div className="text-[11px] text-sky-700 bg-sky-50 p-1.5 rounded mt-2 border border-sky-100">
                  ✓ Kiểm soát tài khoản ngân hàng và lịch sử công việc của đội ngũ.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('personnel')}
                  className="ug-btn-action sup mt-auto"
                >
                  <span>Mở Danh Bạ Nhân Sự</span>
                  <ArrowRightOutlined />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 3 Lưu Ý Cốt Lõi Siêu Ngắn */}
      <div className="ug-compact-notes">
        <div className="ug-note-pill">
          <ClockCircleOutlined className="text-[#007a73]" />
          <span><strong>Giờ & Ngày:</strong> Bắt buộc có giờ bắt đầu; không chọn ngày/giờ quá khứ.</span>
        </div>
        <div className="ug-note-pill">
          <UserOutlined className="text-sky-600" />
          <span><strong>Đăng Ký Job:</strong> Nhân viên tự bấm tham gia bằng tài khoản của mình, không nhập hộ.</span>
        </div>
        <div className="ug-note-pill">
          <VideoCameraOutlined className="text-amber-600" />
          <span><strong>Mượn Thiết Bị:</strong> Máy bận cùng ngày thì chặn; khác ngày vẫn mượn bình thường.</span>
        </div>
      </div>
    </div>
  );
};
