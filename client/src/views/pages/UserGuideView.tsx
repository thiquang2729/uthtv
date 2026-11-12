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
  DollarOutlined,
  HistoryOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  LockOutlined,
  ArrowRightOutlined,
  BellOutlined,
  DragOutlined,
} from '@ant-design/icons';
import { User } from '../../models/entities';
import './UserGuideView.css';

interface UserGuideViewProps {
  currentUser: User | null;
  onNavigateTab: (tab: string) => void;
}

type RoleGuideKey = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';

interface GuideSectionCard {
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  targetTab?: string;
  targetLabel?: string;
  steps: string[];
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

  // Phân quyền hiển thị hướng dẫn:
  // - Thống Trị (SUPER_ADMIN): thấy hết (Thống Trị, Admin, Người dùng)
  // - Admin (ADMIN): chỉ thấy Admin và Người dùng
  // - Người dùng (EMPLOYEE): chỉ thấy Người dùng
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

  const ROLE_META: Record<
    RoleGuideKey,
    {
      title: string;
      badgeLabel: string;
      bannerClass: string;
      badgeColor: string;
      summary: string;
      highlights: string[];
      cards: GuideSectionCard[];
    }
  > = {
    SUPER_ADMIN: {
      title: 'Tài Khoản Thống Trị (Super Admin) — Quyền Giám Sát & Phê Duyệt Tối Cao',
      badgeLabel: 'THỐNG TRỊ (SUPER_ADMIN)',
      bannerClass: 'super',
      badgeColor: '#005f5a',
      summary:
        'Tài khoản Thống Trị đứng độc lập bên ngoài bảng lương (không xuất hiện trong hàng nhận lương), nắm toàn quyền điều chỉnh lương của cả Admin lẫn Nhân viên, mở khóa bảng lương đã chốt và giám sát Nhật Ký Audit toàn hệ thống.',
      highlights: [
        'Sửa được Lương cứng, Thù lao Job & Thưởng của cả Admin và Nhân viên',
        'Duy nhất có quyền Mở khóa (Chuyển về Chưa duyệt) khi Bảng Lương đã chốt sổ',
        'Độc quyền truy cập Nhật Ký Audit để kiểm tra mọi thao tác của Admin',
      ],
      cards: [
        {
          title: '1. Quản Trị Bảng Lương & Mở Khóa Sổ',
          subtitle: 'Kiểm soát toàn diện quỹ lương của Admin và Nhân viên',
          badge: 'Quyền tối cao',
          icon: <TableOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
          targetTab: 'matrix',
          targetLabel: 'Mở Bảng Lương Ma Trận',
          steps: [
            'Điều chỉnh Lương cứng (Fixed), Nguồn chi trả và Ghi chú ủy quyền cho cả Admin lẫn Nhân viên.',
            'Nhập hoặc sửa mức Thù lao Job cho cả Admin và Nhân viên sau khi ca làm việc đã xác nhận Hoàn thành (Xong).',
            'Khi Bảng Lương đã được duyệt và khóa sổ, chỉ Thống Trị mới có nút "Mở Lại (Chuyển Về Chưa Duyệt)" để mở khóa chỉnh sửa.',
          ],
        },
        {
          title: '2. Giám Sát Nhật Ký Audit (Độc Quyền)',
          subtitle: 'Theo dõi minh bạch mọi thay đổi dữ liệu của Admin',
          badge: 'Chỉ Thống Trị',
          icon: <HistoryOutlined />,
          iconBg: '#fef2f2',
          iconColor: '#dc2626',
          targetTab: 'audit',
          targetLabel: 'Mở Nhật Ký Audit',
          steps: [
            'Menu "Nhật Ký Audit" chỉ hiển thị duy nhất trên tài khoản Thống Trị.',
            'Tự động ghi lại chi tiết khi Admin chỉnh lương cứng, nhập thù lao Job, thêm thưởng, duyệt bảng lương, hoặc thêm/sửa/xóa thiết bị và nhân sự.',
            'So sánh trực tiếp giá trị Trước khi sửa ( Dữ liệu cũ ) và Sau khi sửa ( Dữ liệu mới ) theo thời gian thực.',
          ],
        },
        {
          title: '3. Quản Lý Hồ Sơ Nhân Sự & Cấp Quyền Admin',
          subtitle: 'Quản lý danh bạ thành viên, mật khẩu và phân quyền hệ thống',
          badge: 'Quản trị nhân sự',
          icon: <TeamOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
          targetTab: 'personnel',
          targetLabel: 'Mở Nhân Sự & Hồ Sơ',
          steps: [
            'Thêm nhân sự mới, phân bổ khối chuyên môn (Kỹ thuật, Content, MC, Thiết kế, Hậu cần).',
            'Cấp quyền Quản Trị Viên (Admin) hoặc chuyển về Thành Viên (Employee) và đặt lại mật khẩu khi cần thiết.',
            'Xem tổng quan số ca làm việc và thông tin tài khoản ngân hàng nhận lương của từng người.',
          ],
        },
        {
          title: '4. Điều Phối Lịch Quay, Job & Thiết Bị',
          subtitle: 'Toàn quyền tạo Job, phân công Ekip và quản lý kho máy móc',
          badge: 'Vận hành sản xuất',
          icon: <CalendarOutlined />,
          iconBg: '#fffbeb',
          iconColor: '#d97706',
          targetTab: 'jobs',
          targetLabel: 'Mở Lịch Quay & Job',
          steps: [
            'Tạo Chiến dịch truyền thông và tạo Job theo ngày.',
            'Phân công nhân sự vào Ekip (mỗi nhân sự chỉ phân công 1 lần trong 1 Job) và bàn giao thiết bị cho người trong Ekip.',
            'Bấm nút "Xong" khi nhân sự hoàn thành Job để mở khóa chức năng nhập thù lao bên Bảng Lương.',
          ],
        },
        {
          title: '5. Quản Lý Kho Thiết Bị & Bảo Trì',
          subtitle: 'Theo dõi tài sản Media UTH và máy cá nhân hỗ trợ',
          badge: 'Quản lý tài sản',
          icon: <VideoCameraOutlined />,
          iconBg: '#ecfdf5',
          iconColor: '#059669',
          targetTab: 'devices',
          targetLabel: 'Mở Kho Thiết Bị',
          steps: [
            'Thêm thiết bị mới: hệ thống tự động cấp Mã thiết bị tăng dần theo chủng loại (CAM-01, MIC-01, LED-01...).',
            'Theo dõi thiết bị đang nằm trong kho hay đang đi Job và ai đang phụ trách giữ máy.',
            'Xác nhận hoàn trả thiết bị sau ca quay hoặc tạo phiếu Báo cáo bảo trì / sửa chữa.',
          ],
        },
        {
          title: '6. Điều Phối Luồng Chi Trả (Payout Routing)',
          subtitle: 'Quản lý đầu mối đại diện nhận gom chuyển khoản',
          badge: 'Tài chính',
          icon: <DollarOutlined />,
          iconBg: '#f5f3ff',
          iconColor: '#7c3aed',
          targetTab: 'payout',
          targetLabel: 'Mở Luồng Chi Trả',
          steps: [
            'Thiết lập các luồng đại diện nhận chi trả (Tâm chuyển, Ngọc chuyển, Chủ nhiệm duyệt...).',
            'Đối chiếu tổng tiền theo từng nguồn chi và xuất báo cáo Excel bảng lương chuẩn định dạng.',
          ],
        },
      ],
    },
    ADMIN: {
      title: 'Tài Khoản Quản Trị Viên (Admin) — Điều Phối Sản Xuất & Chấm Công Nhân Viên',
      badgeLabel: 'QUẢN TRỊ VIÊN (ADMIN)',
      bannerClass: 'admin',
      badgeColor: '#be123c',
      summary:
        'Admin trực tiếp điều phối Lịch Quay & Job, quản lý Kho Thiết Bị, và chấm công / chỉnh lương cho Nhân viên (EMPLOYEE). Để đảm bảo minh bạch, Admin không thể tự sửa lương của chính mình hoặc của Admin khác, và không thể tự mở khóa bảng lương sau khi đã bấm Duyệt.',
      highlights: [
        'Chỉnh sửa Lương cứng, Thù lao Job & Thưởng của Nhân viên (không sửa được lương của Admin)',
        'Phân công Ekip, bàn giao thiết bị trong Job và xác nhận hoàn thành Job',
        'Khi đã bấm Duyệt Bảng Lương, bảng lương sẽ khóa hoàn toàn (chỉ Thống Trị mới mở lại được)',
      ],
      cards: [
        {
          title: '1. Tổ Chức Lịch Quay & Phân Công Ekip',
          subtitle: 'Tạo Job mới, gán nhân sự và xác nhận hoàn thành ca quay',
          badge: 'Nghiệp vụ chính',
          icon: <CalendarOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
          targetTab: 'jobs',
          targetLabel: 'Mở Lịch Quay & Job',
          steps: [
            'Bấm "+ Tạo Job Mới Theo Ngày" để lên lịch ca quay, địa điểm, khung giờ và gắn vào Chiến dịch.',
            'Bấm "+ Phân công Ekip nhân sự" để chọn thành viên tham gia (1 người chỉ được phân công 1 lần/Job; lúc phân công chưa nhập thù lao).',
            'Sau khi thành viên hoàn thành công việc, bấm nút "Xong" cạnh tên nhân sự để chuyển sang trạng thái "Đã xong" (mở khóa nhập lương).',
          ],
        },
        {
          title: '2. Bàn Giao Thiết Bị Theo Job & Quản Lý Kho',
          subtitle: 'Gán máy móc cho đúng thành viên trong Ekip của Job',
          badge: 'Quản lý máy móc',
          icon: <VideoCameraOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
          targetTab: 'devices',
          targetLabel: 'Mở Kho Thiết Bị',
          steps: [
            'Tại mỗi Job, bấm "Gán thiết bị & máy móc": hệ thống chỉ cho phép giao máy cho nhân sự đã có tên trong Ekip của Job đó.',
            'Mỗi thiết bị chỉ có thể giao cho 1 người phụ trách tại 1 thời điểm (chống trùng lịch mượn máy).',
            'Khi thêm thiết bị mới tại Kho Thiết Bị, hệ thống tự động sinh Mã thiết bị (CAM-01, MIC-01...) theo phân loại.',
          ],
        },
        {
          title: '3. Nhập Thù Lao Job & Chỉnh Lương Nhân Viên',
          subtitle: 'Nhập thù lao tại Bảng Lương sau khi Job đã hoàn thành',
          badge: 'Chấm công & Lương',
          icon: <TableOutlined />,
          iconBg: '#ecfdf5',
          iconColor: '#059669',
          targetTab: 'matrix',
          targetLabel: 'Mở Bảng Lương Ma Trận',
          steps: [
            'Sau khi xác nhận nhân sự hoàn thành Job ("Đã xong"), mở Bảng Lương Ma Trận và nhấn vào thẻ Job ("+ Nhập lương") hoặc mở Phiếu lương để nhập mức thù lao.',
            'Admin chỉ được phép nhập/sửa Lương cứng, Thù lao Job và Thưởng của Nhân viên (các hàng của Admin sẽ hiển thị biểu tượng khóa).',
            'Kiểm tra tổng thực lĩnh và bấm "Xuất Excel" để tải bảng lương tổng hợp.',
          ],
        },
        {
          title: '4. Duyệt & Khóa Sổ Bảng Lương Cuối Kỳ',
          subtitle: 'Chốt số liệu kỳ lương tháng sau khi đã kiểm tra đầy đủ',
          badge: 'Lưu ý quan trọng',
          icon: <LockOutlined />,
          iconBg: '#fffbeb',
          iconColor: '#d97706',
          targetTab: 'matrix',
          targetLabel: 'Đi tới Bảng Lương',
          steps: [
            'Khi toàn bộ lương cứng, thù lao Job và thưởng trong tháng đã chính xác, bấm nút "Duyệt Bảng Lương".',
            'Ngay sau khi duyệt, kỳ lương chuyển sang trạng thái "Đã duyệt & Khóa sổ" — mọi thao tác thêm/sửa công và lương trong tháng đó sẽ bị khóa.',
            'Admin không thể tự hủy duyệt. Nếu phát hiện sai sót cần sửa lại, vui lòng liên hệ tài khoản Thống Trị để mở khóa.',
          ],
        },
        {
          title: '5. Quản Lý Hồ Sơ Nhân Sự & Luồng Chi Trả',
          subtitle: 'Cập nhật danh bạ thành viên và điều phối nguồn chuyển khoản',
          badge: 'Quản lý đội ngũ',
          icon: <TeamOutlined />,
          iconBg: '#f5f3ff',
          iconColor: '#7c3aed',
          targetTab: 'personnel',
          targetLabel: 'Mở Nhân Sự & Hồ Sơ',
          steps: [
            'Cập nhật thông tin liên hệ, khối chuyên môn và ngân hàng nhận lương cho các thành viên.',
            'Thiết lập và theo dõi các khoản ủy quyền chi trả tại mục "Luồng Chi Trả".',
            'Mọi thao tác chỉnh sửa lương, thiết bị và nhân sự của Admin đều được hệ thống ghi nhận tự động vào Nhật Ký Audit của Thống Trị.',
          ],
        },
        {
          title: '6. Xem Phiếu Lương & Lịch Cá Nhân Của Admin',
          subtitle: 'Tra cứu thu nhập và cập nhật tài khoản nhận thanh toán cá nhân',
          badge: 'Cổng cá nhân',
          icon: <UserOutlined />,
          iconBg: '#fff1f2',
          iconColor: '#be123c',
          targetTab: 'portal',
          targetLabel: 'Mở Cổng Cá Nhân',
          steps: [
            'Mở "Cổng Cá Nhân" để xem tổng hợp thu nhập của riêng bạn theo từng tháng (có nút chuyển xem Tháng trước / Tháng sau / Tháng hiện tại).',
            'Cập nhật số tài khoản ngân hàng nhận lương (tích hợp danh sách ngân hàng VietQR) và đổi mật khẩu bảo mật.',
          ],
        },
      ],
    },
    EMPLOYEE: {
      title: 'Tài Khoản Thành Viên / CTV (Employee) — Tác Nghiệp, Nộp Sản Phẩm & Tra Cứu Lương',
      badgeLabel: 'THÀNH VIÊN / CTV (EMPLOYEE)',
      bannerClass: 'employee',
      badgeColor: '#0369a1',
      summary:
        'Thành viên và Cộng tác viên sử dụng hệ thống để nhận thông báo lịch quay mới, kiểm tra thiết bị được giao phụ trách, nộp link sản phẩm Media (Google Drive / bài đăng) và theo dõi minh bạch thu nhập cá nhân từng tháng.',
      highlights: [
        'Xem thu nhập cá nhân theo từng tháng (chuyển đổi linh hoạt Tháng trước / Tháng sau / Tháng hiện tại)',
        'Nhận thông báo lịch quay & thiết bị mới — nhấn vào thông báo để chuyển thẳng tới trang đó',
        'Nộp link sản phẩm Media (Drive / TikTok / Facebook) trực tiếp trên Job được phân công',
      ],
      cards: [
        {
          title: '1. Cổng Cá Nhân & Tra Cứu Phiếu Lương Tháng',
          subtitle: 'Theo dõi Lương cứng, Thù lao từng Job và Thưởng sự kiện',
          badge: 'Dành cho Thành viên',
          icon: <UserOutlined />,
          iconBg: '#f0fdfa',
          iconColor: '#007a73',
          targetTab: 'portal',
          targetLabel: 'Mở Cổng Cá Nhân',
          steps: [
            'Xem 4 thẻ tổng hợp: Lương cứng (Fixed), Thù lao Job (Variable), Thưởng / Chi khác và Tổng thu nhập thực lĩnh.',
            'Sử dụng cụm nút điều hướng (< Tháng trước | Chọn tháng | Tháng sau > | Tháng hiện tại) để xem lại thu nhập các kỳ trước và quay lại tháng hiện tại bất cứ lúc nào.',
            'Kiểm tra bảng "Lịch Làm Việc & Thù Lao Phát Sinh Theo Ngày" để biết trạng thái từng ca quay và mức thù lao được duyệt.',
          ],
        },
        {
          title: '2. Cập Nhật Tài Khoản Ngân Hàng & Mật Khẩu',
          subtitle: 'Đảm bảo nhận chuyển khoản lương chính xác 100%',
          badge: 'Thông tin cá nhân',
          icon: <SafetyCertificateOutlined />,
          iconBg: '#f0f9ff',
          iconColor: '#0284c7',
          targetTab: 'portal',
          targetLabel: 'Cập Nhật Tại Cổng Cá Nhân',
          steps: [
            'Tại góc phải thẻ Hồ sơ trong Cổng Cá Nhân, bấm nút "Chỉnh sửa" cạnh Tài khoản nhận thanh toán.',
            'Chọn đúng Ngân hàng (VietQR), nhập Số tài khoản và Tên chủ tài khoản in hoa không dấu.',
            'Bấm nút "Đổi MK" trên thanh công cụ hoặc trong Cổng Cá Nhân để thay đổi mật khẩu đăng nhập.',
          ],
        },
        {
          title: '3. Xem Lịch Quay & Nộp Sản Phẩm Media',
          subtitle: 'Bàn giao link Google Drive / bài đăng truyền thông cho Job',
          badge: 'Tác nghiệp Media',
          icon: <CalendarOutlined />,
          iconBg: '#ecfdf5',
          iconColor: '#059669',
          targetTab: 'jobs',
          targetLabel: 'Mở Lịch Quay & Job',
          steps: [
            'Mở mục "Lịch Quay & Job" để xem chi tiết khung giờ, địa điểm, kịch bản và danh sách Ekip cùng tham gia.',
            'Khi dựng xong ấn phẩm hoặc tải xong source quay của Job bạn tham gia, bấm nút "Nộp sản phẩm Media" ngay tại cột Sản Phẩm Bàn Giao.',
            'Dán đường dẫn Google Drive / Frame.io và link bài đăng thực tế (nếu có) để Ban Quản Lý nghiệm thu.',
          ],
        },
      ],
    },
  };

  const activeGuide = ROLE_META[effectiveSelectedRole];

  return (
    <div className="ug-container">
      {/* 1. Top Hero Header + Role Switcher (Filtered by current user's role visibility) */}
      <div className="ug-hero-card">
        <div className="ug-hero-left">
          <div className="ug-hero-icon">
            <ReadOutlined />
          </div>
          <div>
            <h2 className="ug-hero-title">
              Cẩm Nang & Hướng Dẫn Sử Dụng Hệ Thống UTH-TV Media Hub
            </h2>
            <p className="ug-hero-subtitle">
              {userRole === 'SUPER_ADMIN' && (
                <>
                  Hướng dẫn chi tiết quy trình vận hành, chấm công theo Job, quản lý thiết bị và phân quyền cho toàn bộ 3 vai trò: <strong>Thống Trị</strong> · <strong>Admin</strong> · <strong>Người Dùng</strong>.
                </>
              )}
              {userRole === 'ADMIN' && (
                <>
                  Hướng dẫn chi tiết quy trình điều phối sản xuất, quản lý thiết bị, chấm công theo Job cho <strong>Admin</strong> và <strong>Người Dùng</strong>.
                </>
              )}
              {userRole === 'EMPLOYEE' && (
                <>
                  Hướng dẫn sử dụng Cổng Cá Nhân, tra cứu thu nhập theo tháng, kiểm tra thiết bị phụ trách và nộp sản phẩm Media cho <strong>Người Dùng (Thành Viên / CTV)</strong>.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="ug-role-tabs">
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
              {userRole === 'SUPER_ADMIN' && (
                <span className="ug-role-current-tag">Bạn</span>
              )}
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
              <span>Admin</span>
              {userRole === 'ADMIN' && (
                <span className="ug-role-current-tag">Bạn</span>
              )}
            </button>
          )}

          {visibleRoles.includes('EMPLOYEE') && (
            <button
              type="button"
              onClick={() => setSelectedRole('EMPLOYEE')}
              className={`ug-role-btn ${
                effectiveSelectedRole === 'EMPLOYEE' ? 'active-employee' : ''
              }`}
            >
              <UserOutlined />
              <span>Người Dùng / CTV</span>
              {userRole === 'EMPLOYEE' && (
                <span className="ug-role-current-tag">Bạn</span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 2. Role Summary Banner */}
      <div className={`ug-role-banner ${activeGuide.bannerClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="ug-role-badge" style={{ color: activeGuide.badgeColor }}>
            {activeGuide.badgeLabel}
          </span>
          <span className="text-xs font-semibold text-slate-600">
            Vai trò hiện tại của bạn:{' '}
            <strong className="text-slate-900">
              {currentUser?.role === 'SUPER_ADMIN'
                ? 'Thống Trị (SUPER_ADMIN)'
                : currentUser?.role === 'ADMIN'
                ? 'Quản Trị Viên (ADMIN)'
                : 'Thành Viên / CTV (EMPLOYEE)'}
            </strong>
          </span>
        </div>

        <h3 className="text-base font-extrabold text-slate-900 m-0" style={{ fontFamily: 'var(--font-display)' }}>
          {activeGuide.title}
        </h3>
        <p className="text-xs text-slate-700 m-0 mt-1.5 leading-relaxed">
          {activeGuide.summary}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-200/80">
          {activeGuide.highlights.map((hl, idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 flex items-center gap-2"
            >
              <CheckCircleOutlined className="text-[#007a73] flex-shrink-0" />
              <span>{hl}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Detailed Feature Cards for Selected Role */}
      <div className="ug-cards-grid">
        {activeGuide.cards.map((card, idx) => (
          <div key={idx} className="ug-feature-card">
            <div>
              <div className="ug-card-head">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="ug-card-icon"
                    style={{
                      backgroundColor: card.iconBg,
                      color: card.iconColor,
                    }}
                  >
                    {card.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 text-sm leading-snug">
                      {card.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{card.subtitle}</div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 whitespace-nowrap flex-shrink-0">
                  {card.badge}
                </span>
              </div>

              <div className="ug-step-list">
                {card.steps.map((stepText, sIdx) => (
                  <div key={sIdx} className="ug-step-item">
                    <span className="ug-step-num">{sIdx + 1}</span>
                    <span>{stepText}</span>
                  </div>
                ))}
              </div>
            </div>

            {card.targetTab &&
              (card.targetTab !== 'audit' || currentUser?.role === 'SUPER_ADMIN') && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(card.targetTab!)}
                  className="ug-jump-btn"
                >
                  <span>{card.targetLabel || 'Chuyển đến trang này'}</span>
                  <ArrowRightOutlined style={{ fontSize: 11 }} />
                </button>
              )}
          </div>
        ))}
      </div>

      {/* 4. Standard 5-Step Production & Payroll Workflow */}
      <div className="ug-section-card">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
              Quy Trình Chuẩn 5 Bước: Từ Lên Lịch Job → Nhập Thù Lao → Chốt Bảng Lương
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
               Luồng nghiệp vụ bắt buộc áp dụng thống nhất trên toàn hệ thống UTH-TV
            </p>
          </div>
        </div>

        <div className="ug-pipeline-grid">
          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#e6f7f5] text-[#007a73] border border-[#99f6e4]">
                BƯỚC 1
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Lịch Quay & Job</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">
              Tạo Job & Phân Công Ekip
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Tạo sự kiện theo ngày và gán thành viên vào Ekip (1 người chỉ gán 1 lần/Job). Lúc này <strong>chưa nhập thù lao</strong> (trạng thái <em>Đang làm</em>).
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#f0f9ff] text-[#0369a1] border border-[#bae6fd]">
                BƯỚC 2
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Kho Thiết Bị</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">
              Bàn Giao Máy & Nộp File
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Chỉ thành viên nằm trong Ekip của Job đó mới được nhận bàn giao thiết bị. Sau ca quay, thành viên nộp link sản phẩm Media và hoàn trả máy.
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]">
                BƯỚC 3
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Lịch Quay & Job</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">
              Xác Nhận Hoàn Thành Job
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Khi nhân sự hoàn thành nhiệm vụ, Quản lý bấm nút <strong>&quot;Xong&quot;</strong> cạnh tên nhân sự để chuyển sang <em>Đã xong</em> (Chờ nhập lương).
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#fffbeb] text-[#b45309] border border-[#fde68a]">
                BƯỚC 4
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Bảng Lương Ma Trận</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">
              Nhập Thù Lao Tại Bảng Lương
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Tại Bảng Lương, bấm vào thẻ Job đã xong (<strong>+ Nhập lương</strong>). <strong>Thống Trị</strong> nhập được cho cả Admin & Nhân viên; <strong>Admin</strong> chỉ nhập được cho Nhân viên.
            </div>
          </div>

          <div className="ug-pipeline-step">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#fff1f2] text-[#be123c] border border-[#fecdd3]">
                BƯỚC 5
              </span>
              <span className="text-[11px] font-semibold text-slate-400">Chốt Sổ Cuối Kỳ</span>
            </div>
            <div className="font-bold text-slate-900 text-xs mt-1">
              Duyệt & Khóa Bảng Lương
            </div>
            <div className="text-xs text-slate-600 leading-relaxed">
              Bấm <strong>Duyệt Bảng Lương</strong> để khóa sổ kỳ lương. Sau khi duyệt, Admin không thể sửa nữa; chỉ <strong>Thống Trị</strong> mới mở khóa lại được.
            </div>
          </div>
        </div>
      </div>

      {/* 5. Role Permission Matrix Comparison Table + Quick Tips */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="ug-section-card xl:col-span-2 overflow-x-auto">
          <div className="pb-3 mb-3 border-b border-slate-200">
            <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
              {userRole === 'EMPLOYEE'
                ? 'Bảng Quyền Hạn Của Tài Khoản Người Dùng (Thành Viên / CTV)'
                : 'Bảng Đối Chiếu Phân Quyền Hệ Thống'}
            </h3>
          </div>

          <table className="ug-matrix-table">
            <thead>
              <tr>
                <th>Chức Năng / Nghiệp Vụ</th>
                {visibleRoles.includes('SUPER_ADMIN') && <th>Thống Trị (SUPER_ADMIN)</th>}
                {visibleRoles.includes('ADMIN') && <th>Quản Trị (ADMIN)</th>}
                {visibleRoles.includes('EMPLOYEE') && <th>Người Dùng (EMPLOYEE)</th>}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="font-semibold">Nằm trong danh sách nhận lương</td>
                {visibleRoles.includes('SUPER_ADMIN') && (
                  <td className="text-slate-500">Không (Độc lập)</td>
                )}
                {visibleRoles.includes('ADMIN') && (
                  <td className="text-emerald-700 font-semibold">Có</td>
                )}
                {visibleRoles.includes('EMPLOYEE') && (
                  <td className="text-emerald-700 font-semibold">Có</td>
                )}
              </tr>
              <tr>
                <td className="font-semibold">Sửa lương cứng / thù lao Job / thưởng của Người dùng</td>
                {visibleRoles.includes('SUPER_ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Toàn quyền
                  </td>
                )}
                {visibleRoles.includes('ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('EMPLOYEE') && (
                  <td className="text-rose-600">
                    <CloseCircleOutlined /> Chỉ xem lương cá nhân
                  </td>
                )}
              </tr>
              {visibleRoles.includes('ADMIN') && (
                <tr>
                  <td className="font-semibold">Sửa lương cứng / thù lao Job / thưởng của Admin</td>
                  {visibleRoles.includes('SUPER_ADMIN') && (
                    <td className="text-emerald-700 font-bold">
                      <CheckCircleOutlined /> Duy nhất Thống Trị
                    </td>
                  )}
                  {visibleRoles.includes('ADMIN') && (
                    <td className="text-rose-600 font-semibold">
                      <CloseCircleOutlined /> Bị khóa
                    </td>
                  )}
                  {visibleRoles.includes('EMPLOYEE') && (
                    <td className="text-rose-600">
                      <CloseCircleOutlined /> Không
                    </td>
                  )}
                </tr>
              )}
              <tr>
                <td className="font-semibold">Duyệt & khóa sổ Bảng Lương tháng</td>
                {visibleRoles.includes('SUPER_ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('EMPLOYEE') && (
                  <td className="text-rose-600">
                    <CloseCircleOutlined /> Không
                  </td>
                )}
              </tr>
              {visibleRoles.includes('ADMIN') && (
                <tr>
                  <td className="font-semibold">Mở khóa lại Bảng Lương đã duyệt (Hủy duyệt)</td>
                  {visibleRoles.includes('SUPER_ADMIN') && (
                    <td className="text-emerald-700 font-bold">
                      <CheckCircleOutlined /> Duy nhất Thống Trị
                    </td>
                  )}
                  {visibleRoles.includes('ADMIN') && (
                    <td className="text-rose-600 font-semibold">
                      <CloseCircleOutlined /> Không thể tự mở
                    </td>
                  )}
                  {visibleRoles.includes('EMPLOYEE') && (
                    <td className="text-rose-600">
                      <CloseCircleOutlined /> Không
                    </td>
                  )}
                </tr>
              )}
              {visibleRoles.includes('SUPER_ADMIN') && (
                <tr>
                  <td className="font-semibold">Xem Nhật Ký Audit (Giám sát thao tác của Admin)</td>
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Độc quyền truy cập
                  </td>
                  <td className="text-rose-600 font-semibold">
                    <CloseCircleOutlined /> Ẩn hoàn toàn
                  </td>
                  <td className="text-rose-600">
                    <CloseCircleOutlined /> Ẩn hoàn toàn
                  </td>
                </tr>
              )}
              <tr>
                <td className="font-semibold">Tạo Job, phân công Ekip, bàn giao thiết bị, thêm máy mới</td>
                {visibleRoles.includes('SUPER_ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Toàn quyền
                  </td>
                )}
                {visibleRoles.includes('ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('EMPLOYEE') && (
                  <td className="text-slate-600 font-medium">
                    Chỉ xem lịch & nộp sản phẩm
                  </td>
                )}
              </tr>
              <tr>
                <td className="font-semibold">Nộp link sản phẩm Media & cập nhật STK Ngân hàng cá nhân</td>
                {visibleRoles.includes('SUPER_ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('ADMIN') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
                {visibleRoles.includes('EMPLOYEE') && (
                  <td className="text-emerald-700 font-bold">
                    <CheckCircleOutlined /> Được phép
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Quick UI Tips Card */}
        <div className="ug-section-card flex flex-col justify-between gap-3">
          <div>
            <div className="pb-3 mb-3 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wide">
                Mẹo Thao Tác Nhanh Trên Giao Diện
              </h3>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <DragOutlined className="text-[#007a73]" />
                  1. Kéo di chuyển mọi hộp thoại (Modal)
                </div>
                <div className="text-slate-600 leading-relaxed">
                  Khi mở bất kỳ hộp thoại nào (Phân công Ekip, Bàn giao thiết bị, Nhập lương...), bạn có thể <strong>giữ chuột trái vào thanh tiêu đề</strong> của hộp thoại và kéo nó ra vị trí khác để dễ quan sát bảng dữ liệu bên dưới.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <BellOutlined className="text-amber-600" />
                  2. Nhấn vào Thông báo để chuyển thẳng tới trang
                </div>
                <div className="text-slate-600 leading-relaxed">
                  Khi nhấn vào biểu tượng chuông <strong>Thông Báo Nội Bộ</strong> ở góc phải trên cùng, bấm trực tiếp vào từng thông báo để hệ thống tự động chuyển bạn đến đúng trang Lịch Quay, Kho Thiết Bị hoặc Bảng Lương tương ứng.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <VideoCameraOutlined className="text-sky-600" />
                  3. Mã thiết bị được cấp tự động 100%
                </div>
                <div className="text-slate-600 leading-relaxed">
                  Khi thêm thiết bị mới, bạn chỉ cần chọn <strong>Phân loại thiết bị</strong> — hệ thống sẽ tự động sinh mã kế tiếp (VD: <code>CAM-04</code>, <code>MIC-02</code>) mà không cần nhập tay.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
