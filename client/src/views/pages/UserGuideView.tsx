import React, { useState } from 'react';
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
  CheckCircleOutlined,
  CloseCircleOutlined,
  ArrowRightOutlined,
  ClockCircleOutlined,
  CheckSquareOutlined,
  FileDoneOutlined,
  InfoCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { User } from '../../models/entities';
import './UserGuideView.css';

interface UserGuideViewProps {
  currentUser: User | null;
  onNavigateTab: (tab: string) => void;
}

type RoleGuideKey = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';

interface QuickStep {
  stepNum: number;
  title: string;
  desc: string;
  note?: string;
  targetTab?: string;
  targetLabel?: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
}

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
  const effectiveSelectedRole: RoleGuideKey = visibleRoles.includes(selectedRole)
    ? selectedRole
    : userRole;

  // Dữ liệu hướng dẫn ngắn gọn cho từng vai trò
  const ROLE_CONTENT: Record<
    RoleGuideKey,
    {
      badge: string;
      title: string;
      subtitle: string;
      badgeColor: string;
      bannerClass: string;
      steps: QuickStep[];
    }
  > = {
    EMPLOYEE: {
      badge: 'Dành Cho Thành Viên / CTV',
      title: 'Quy Trình 3 Bước Dành Cho Nhân Sự Tác Nghiệp',
      subtitle: 'Tự nhận Job, mượn thiết bị, nộp file bàn giao và theo dõi thu nhập hàng tháng.',
      badgeColor: '#0284c7',
      bannerClass: 'employee',
      steps: [
        {
          stepNum: 1,
          title: 'Đăng Ký Tham Gia Job & Chọn Thiết Bị',
          desc: 'Vào "Cổng Cá Nhân" hoặc "Lịch Quay & Job", chọn Job mở và bấm "Tham gia dự án". Bạn chọn chuyên môn (Quay/Dựng/MC...) và tích chọn thiết bị cần dùng trong kho.',
          note: 'Hệ thống tự lấy thông tin của bạn, không cho đăng ký hộ người khác.',
          targetTab: 'portal',
          targetLabel: 'Mở Cổng Cá Nhân',
          icon: <UserOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
        },
        {
          stepNum: 2,
          title: 'Tác Nghiệp & Nộp Sản Phẩm Media',
          desc: 'Sau khi quay dựng xong, bấm "Nộp sản phẩm Media" trên Job để dán link Google Drive hoặc link bài đăng mạng xã hội. Ban Quản Lý sẽ nghiệm thu và bấm "Xong".',
          note: 'Chỉ sau khi Quản lý xác nhận "Xong", thù lao mới được nhập vào Bảng Lương.',
          targetTab: 'jobs',
          targetLabel: 'Mở Lịch Quay & Job',
          icon: <FileDoneOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
        },
        {
          stepNum: 3,
          title: 'Cập Nhật STK Ngân Hàng & Tra Cứu Lương',
          desc: 'Tại Cổng Cá Nhân, cập nhật đúng Số Tài Khoản ngân hàng (VietQR). Kiểm tra chi tiết thù lao từng ca đã hoàn thành theo từng tháng.',
          note: 'Để đảm bảo bảo mật, bạn chỉ xem thù lao của chính mình (ẩn lương cứng).',
          targetTab: 'portal',
          targetLabel: 'Kiểm Tra Thù Lao Cá Nhân',
          icon: <CheckSquareOutlined />,
          iconBg: '#ecfdf5',
          iconColor: '#059669',
        },
      ],
    },
    ADMIN: {
      badge: 'Dành Cho Quản Trị Viên (Admin)',
      title: 'Quy Trình 4 Bước Điều Phối Sản Xuất & Chấm Công',
      subtitle: 'Lên lịch Job, giao thiết bị, nghiệm thu ca quay và nhập thù lao cho Nhân viên.',
      badgeColor: '#be123c',
      bannerClass: 'admin',
      steps: [
        {
          stepNum: 1,
          title: 'Lên Lịch Job & Phân Công Ekip',
          desc: 'Bấm "+ Tạo Job Mới": nhập tên, địa điểm, ngày (bắt đầu - kết thúc) và giờ bắt đầu. Sau đó bấm "Phân công Ekip" để nhập số lượng người và chọn nhân sự.',
          note: 'Không thể chọn ngày/giờ trong quá khứ. Giờ bắt đầu là bắt buộc.',
          targetTab: 'jobs',
          targetLabel: 'Quản Lý Lịch Quay & Job',
          icon: <CalendarOutlined />,
          iconBg: '#fff1f2',
          iconColor: '#be123c',
        },
        {
          stepNum: 2,
          title: 'Bàn Giao Thiết Bị Media',
          desc: 'Gán máy ảnh, mic, lens trong kho cho người trong Ekip của Job. Hệ thống tự động chống trùng máy nếu bị mượn cùng ngày; máy dùng khác ngày vẫn mượn bình thường.',
          note: 'Mã thiết bị được hệ thống cấp tự động (CAM-01, MIC-01...).',
          targetTab: 'devices',
          targetLabel: 'Quản Lý Kho Thiết Bị',
          icon: <VideoCameraOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
        },
        {
          stepNum: 3,
          title: 'Nghiệm Thu Job & Nhập Thù Lao',
          desc: 'Khi nhân sự hoàn thành công việc hoặc nộp xong link Drive, bấm nút "Xong" tại Job. Sau đó mở Bảng Lương Ma Trận, bấm vào Job để nhập mức thù lao cho Nhân viên.',
          note: 'Admin chỉ chấm công cho Nhân viên, không thể tự sửa lương của Admin.',
          targetTab: 'matrix',
          targetLabel: 'Mở Bảng Lương Ma Trận',
          icon: <TableOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
        },
        {
          stepNum: 4,
          title: 'Duyệt & Khóa Sổ Bảng Lương',
          desc: 'Kiểm tra tổng quỹ lương và luồng chuyển khoản (Tâm chuyển / Ngọc chuyển). Bấm "Duyệt Bảng Lương" để khóa sổ tháng và xuất file Excel gửi kế toán.',
          note: 'Sau khi duyệt, bảng lương sẽ khóa. Nếu cần mở lại, liên hệ Thống Trị.',
          targetTab: 'matrix',
          targetLabel: 'Xem Bảng Lương & Xuất Excel',
          icon: <SafetyCertificateOutlined />,
          iconBg: '#fffbeb',
          iconColor: '#d97706',
        },
      ],
    },
    SUPER_ADMIN: {
      badge: 'Dành Cho Thống Trị (Super Admin)',
      title: 'Quyền Hạn Tối Cao: Giám Sát, Điều Chỉnh Lương & Audit',
      subtitle: 'Đứng ngoài bảng nhận lương, kiểm soát toàn diện quỹ lương của cả Admin và Nhân viên.',
      badgeColor: '#005f5a',
      bannerClass: 'super',
      steps: [
        {
          stepNum: 1,
          title: 'Toàn Quyền Bảng Lương & Mở Khóa Sổ',
          desc: 'Tự do điều chỉnh Lương cứng, Thù lao Job và Thưởng cho cả Admin lẫn Nhân viên. Khi bảng lương đã duyệt, chỉ duy nhất Thống Trị có nút "Mở Lại (Chuyển Về Chưa Duyệt)".',
          note: 'Tài khoản Thống Trị độc lập, không nằm trong danh sách nhận tiền.',
          targetTab: 'matrix',
          targetLabel: 'Mở Bảng Lương Ma Trận',
          icon: <TableOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
        },
        {
          stepNum: 2,
          title: 'Giám Sát Nhật Ký Audit (Độc Quyền)',
          desc: 'Menu bảo mật chỉ Thống Trị nhìn thấy. Hệ thống tự động ghi lại chi tiết mọi thay đổi của Admin: so sánh giá trị Trước và Sau khi sửa theo thời gian thực.',
          note: 'Theo dõi minh bạch mọi thao tác sửa lương, sửa thiết bị, tạo/xóa Job.',
          targetTab: 'audit',
          targetLabel: 'Mở Nhật Ký Audit',
          icon: <HistoryOutlined />,
          iconBg: '#fef2f2',
          iconColor: '#dc2626',
        },
        {
          stepNum: 3,
          title: 'Quản Trị Nhân Sự & Cấp Quyền Admin',
          desc: 'Thêm mới nhân sự, phân bổ khối chuyên môn (Kỹ thuật, Content, MC, Hậu cần, Thiết kế), nâng cấp quyền Admin hoặc đặt lại mật khẩu thành viên.',
          note: 'Theo dõi tài khoản ngân hàng và lịch sử công việc của từng người.',
          targetTab: 'personnel',
          targetLabel: 'Mở Danh Bạ Nhân Sự',
          icon: <TeamOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
        },
      ],
    },
  };

  const activeContent = ROLE_CONTENT[effectiveSelectedRole];

  return (
    <div className="ug-container">
      {/* 1. Header Hero Card */}
      <div className="ug-hero-card">
        <div className="ug-hero-left">
          <div className="ug-hero-icon">
            <ReadOutlined />
          </div>
          <div>
            <h2 className="ug-hero-title">
              Hướng Dẫn Sử Dụng Nhanh UTH-TV Media Hub
            </h2>
            <p className="ug-hero-subtitle">
              Tài liệu tóm tắt ngắn gọn quy trình làm việc, phân công Job, mượn máy và chấm công lương.
            </p>
          </div>
        </div>

        {/* Nút chuyển nhanh vai trò */}
        <div className="ug-role-tabs">
          {visibleRoles.includes('EMPLOYEE') && (
            <button
              type="button"
              onClick={() => setSelectedRole('EMPLOYEE')}
              className={`ug-role-btn ${
                effectiveSelectedRole === 'EMPLOYEE' ? 'active-employee' : ''
              }`}
            >
              <UserOutlined />
              <span>Nhân Viên / CTV</span>
              {userRole === 'EMPLOYEE' && <span className="ug-role-current-tag">Bạn</span>}
            </button>
          )}

          {visibleRoles.includes('ADMIN') && (
            <button
              type="button"
              onClick={() => setSelectedRole('ADMIN')}
              className={`ug-role-btn ${
                effectiveSelectedRole === 'ADMIN' ? 'active-admin' : ''
              }`}
            >
              <UserSwitchOutlined />
              <span>Quản Trị Viên (Admin)</span>
              {userRole === 'ADMIN' && <span className="ug-role-current-tag">Bạn</span>}
            </button>
          )}

          {visibleRoles.includes('SUPER_ADMIN') && (
            <button
              type="button"
              onClick={() => setSelectedRole('SUPER_ADMIN')}
              className={`ug-role-btn ${
                effectiveSelectedRole === 'SUPER_ADMIN' ? 'active-super' : ''
              }`}
            >
              <SafetyCertificateOutlined />
              <span>Thống Trị</span>
              {userRole === 'SUPER_ADMIN' && <span className="ug-role-current-tag">Bạn</span>}
            </button>
          )}
        </div>
      </div>

      {/* 2. Quy Trình Tổng Quan 4 Bước Chuẩn (Pipeline trực quan) */}
      <div className="ug-section-card">
        <div className="flex items-center gap-2 mb-3">
          <ThunderboltOutlined className="text-[#007a73] text-base" />
          <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
            Luồng Nghiệp Vụ Chuẩn 4 Bước
          </h3>
        </div>

        <div className="ug-pipeline-grid">
          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="ug-step-badge bg-emerald-50 text-emerald-700 border-emerald-200">
                BƯỚC 1
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Lịch Quay</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">Lên Lịch & Đăng Ký Job</div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Admin tạo Job (ngày, giờ, địa điểm) ➔ Thành viên tự bấm tham gia và nhận chuyên môn.
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="ug-step-badge bg-sky-50 text-sky-700 border-sky-200">
                BƯỚC 2
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Kho Máy</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">Bàn Giao Thiết Bị</div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Chọn máy ảnh, mic cho người trong Ekip. Trùng ngày sẽ bị khóa; khác ngày mượn bình thường.
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="ug-step-badge bg-amber-50 text-amber-700 border-amber-200">
                BƯỚC 3
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Tác Nghiệp</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">Nộp File & Xác Nhận Xong</div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Thành viên dán link Drive nộp bài ➔ Quản lý kiểm tra và bấm nút <strong>&quot;Xong&quot;</strong>.
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="ug-step-badge bg-purple-50 text-purple-700 border-purple-200">
                BƯỚC 4
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Bảng Lương</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">Nhập Thù Lao & Chốt Sổ</div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Nhập thù lao vào thẻ Job ➔ Duyệt bảng lương ➔ Xuất file Excel gửi thanh toán.
            </div>
          </div>
        </div>
      </div>

      {/* 3. Chi Tiết Các Bước Theo Vai Trò Được Chọn */}
      <div className={`ug-role-banner ${activeContent.bannerClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="ug-role-badge" style={{ color: activeContent.badgeColor }}>
            {activeContent.badge}
          </span>
          <span className="text-xs text-slate-600">
            Tài khoản hiện tại:{' '}
            <strong className="text-slate-900">
              {currentUser?.name} ({currentUser?.role})
            </strong>
          </span>
        </div>

        <h3 className="text-base font-extrabold text-slate-900 m-0">
          {activeContent.title}
        </h3>
        <p className="text-xs text-slate-700 m-0 mt-1 leading-relaxed">
          {activeContent.subtitle}
        </p>
      </div>

      {/* Grid các thẻ bước ngắn gọn */}
      <div className="ug-cards-grid">
        {activeContent.steps.map((st) => (
          <div key={st.stepNum} className="ug-feature-card">
            <div>
              <div className="ug-card-head">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="ug-card-icon"
                    style={{ backgroundColor: st.iconBg, color: st.iconColor }}
                  >
                    {st.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 text-sm leading-snug">
                      Bước {st.stepNum}: {st.title}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-700 leading-relaxed mt-2.5">
                {st.desc}
              </div>

              {st.note && (
                <div className="mt-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11.5px] text-slate-600 flex items-start gap-1.5">
                  <InfoCircleOutlined className="text-[#007a73] flex-shrink-0 mt-0.5" />
                  <span>{st.note}</span>
                </div>
              )}
            </div>

            {st.targetTab && (
              <button
                type="button"
                onClick={() => onNavigateTab(st.targetTab!)}
                className="ug-jump-btn mt-3"
              >
                <span>{st.targetLabel}</span>
                <ArrowRightOutlined style={{ fontSize: 11 }} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* 4. Bảng "4 Điều Quan Trọng Cần Nhớ" */}
      <div className="ug-section-card">
        <div className="flex items-center gap-2 mb-3">
          <InfoCircleOutlined className="text-amber-600 text-base" />
          <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
            4 Quy Tắc Cốt Lõi Cần Ghi Nhớ
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200/80 text-xs">
            <div className="font-bold text-teal-900 flex items-center gap-1.5 mb-1">
              <ClockCircleOutlined className="text-[#007a73]" />
              1. Giờ & Ngày Tác Nghiệp
            </div>
            <div className="text-slate-600 leading-relaxed">
              Job bắt buộc có <strong>giờ bắt đầu</strong>. Không được chọn ngày hoặc giờ trong quá khứ.
            </div>
          </div>

          <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200/80 text-xs">
            <div className="font-bold text-sky-900 flex items-center gap-1.5 mb-1">
              <UserOutlined className="text-sky-600" />
              2. Đăng Ký Đúng Danh Tính
            </div>
            <div className="text-slate-600 leading-relaxed">
              Nhân viên <strong>tự đăng ký</strong> tham gia Job theo tài khoản cá nhân, tuyệt đối không cho phép đăng ký hộ.
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs">
            <div className="font-bold text-amber-900 flex items-center gap-1.5 mb-1">
              <VideoCameraOutlined className="text-amber-600" />
              3. Mượn Máy Khác Ngày
            </div>
            <div className="text-slate-600 leading-relaxed">
              Thiết bị đã đi Job trong ngày sẽ bị chặn. Tuy nhiên thiết bị đó cần cho <strong>ngày khác vẫn được mượn</strong> bình thường.
            </div>
          </div>

          <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-200/80 text-xs">
            <div className="font-bold text-purple-900 flex items-center gap-1.5 mb-1">
              <SafetyCertificateOutlined className="text-purple-600" />
              4. Bảo Mật & Minh Bạch Lương
            </div>
            <div className="text-slate-600 leading-relaxed">
              Nhân viên <strong>không nhìn thấy lương cứng</strong> của người khác. Admin không tự sửa lương của chính mình.
            </div>
          </div>
        </div>
      </div>

      {/* 5. Bảng Phân Quyền Siêu Gọn */}
      <div className="ug-section-card overflow-x-auto">
        <div className="mb-2">
          <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
            Bảng Đối Chiếu Quyền Hạn
          </h3>
        </div>

        <table className="ug-matrix-table">
          <thead>
            <tr>
              <th>Nghiệp Vụ Hệ Thống</th>
              <th>👑 Thống Trị</th>
              <th>🛡️ Quản Trị Viên (Admin)</th>
              <th>👤 Nhân Viên / CTV</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="font-semibold">Xuất hiện trong bảng nhận lương</td>
              <td className="text-slate-500">Không (Độc lập)</td>
              <td className="text-emerald-700 font-semibold">Có</td>
              <td className="text-emerald-700 font-semibold">Có</td>
            </tr>
            <tr>
              <td className="font-semibold">Nhập & sửa thù lao Job Nhân viên</td>
              <td className="text-emerald-700 font-bold"><CheckCircleOutlined /> Toàn quyền</td>
              <td className="text-emerald-700 font-bold"><CheckCircleOutlined /> Được phép</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Chỉ xem lương cá nhân</td>
            </tr>
            <tr>
              <td className="font-semibold">Sửa lương cứng / thù lao của Admin</td>
              <td className="text-emerald-700 font-bold"><CheckCircleOutlined /> Duy nhất Thống Trị</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Bị khóa</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Không</td>
            </tr>
            <tr>
              <td className="font-semibold">Mở khóa lại Bảng lương đã duyệt</td>
              <td className="text-emerald-700 font-bold"><CheckCircleOutlined /> Duy nhất Thống Trị</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Không thể mở lại</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Không</td>
            </tr>
            <tr>
              <td className="font-semibold">Xem Nhật Ký Audit hệ thống</td>
              <td className="text-emerald-700 font-bold"><CheckCircleOutlined /> Độc quyền</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Ẩn</td>
              <td className="text-rose-600"><CloseCircleOutlined /> Ẩn</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
