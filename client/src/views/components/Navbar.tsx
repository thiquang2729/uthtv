import React, { useState } from 'react';
import { Modal, Form, Input, Popover, Badge, Tooltip, message } from 'antd';
import dayjs from 'dayjs';
import { User, NotificationItem } from '../../models/entities';
import './Navbar.css';
import {
  CalendarOutlined,
  TableOutlined,
  VideoCameraOutlined,
  DollarOutlined,
  UserOutlined,
  HistoryOutlined,
  TeamOutlined,
  LogoutOutlined,
  KeyOutlined,
  LockOutlined,
  BellOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  CheckOutlined,
  ReadOutlined,
  GoldOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { authApi } from '../../controllers';
import { useNotifications } from '../../hooks';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  onLogout?: () => void;
  children?: React.ReactNode;
}

interface NavSection {
  key: string;
  title: string;
}

const NAV_SECTIONS: NavSection[] = [
  { key: 'OPERATIONS', title: 'Tác Nghiệp & Sản Xuất' },
  { key: 'FINANCE', title: 'Tài Chính & Thù Lao' },
  { key: 'MANAGEMENT', title: 'Quản Trị & Hệ Thống' },
];

const NAV_ITEMS = [
  // 1. TÁC NGHIỆP & SẢN XUẤT (Vận hành hàng ngày)
  {
    key: 'jobs',
    section: 'OPERATIONS',
    label: 'Quản Lý Job Theo Ngày',
    shortLabel: 'Lịch Quay & Job',
    subtitle: 'Phân công ekip sản xuất, chấm công ca quay & bàn giao thiết bị',
    icon: <CalendarOutlined />,
  },
  {
    key: 'devices',
    section: 'OPERATIONS',
    label: 'Quản Lý Thiết Bị',
    shortLabel: 'Kho Thiết Bị',
    subtitle: 'Theo dõi tình trạng máy quay, ống kính, đèn & phiếu mượn trả',
    icon: <VideoCameraOutlined />,
  },
  {
    key: 'leaderboard',
    section: 'OPERATIONS',
    label: 'Bảng Xếp Hạng Chuyên Môn',
    shortLabel: 'Bảng Xếp Hạng',
    subtitle: 'Vinh danh thành viên tác nghiệp xuất sắc & dẫn đầu số lượng Job theo chuyên môn',
    icon: <TrophyOutlined />,
  },
  {
    key: 'portal',
    section: 'OPERATIONS',
    label: 'Cổng Cá Nhân (CTV)',
    shortLabel: 'Cổng Cá Nhân',
    subtitle: 'Xem lịch quay cá nhân, phiếu lương, thiết bị đang giữ & thông tin ngân hàng',
    icon: <UserOutlined />,
  },

  // 2. TÀI CHÍNH & THÙ LAO (Bảng lương & Định mức - Chỉ Admin / Thống Trị)
  {
    key: 'matrix',
    section: 'FINANCE',
    label: 'Bảng Chấm Công Ma Trận',
    shortLabel: 'Bảng Lương Ma Trận',
    subtitle: 'Tổng hợp lương cứng, thù lao theo Job & thưởng kỳ lương',
    icon: <TableOutlined />,
  },
  {
    key: 'payout',
    section: 'FINANCE',
    label: 'Luồng Chi Trả (Routing)',
    shortLabel: 'Luồng Chi Trả',
    subtitle: 'Điều phối nguồn tiền và đại diện nhận gom chuyển khoản',
    icon: <DollarOutlined />,
  },
  {
    key: 'job-rates',
    section: 'FINANCE',
    label: 'Cấu Hình Đơn Giá Job Level',
    shortLabel: 'Định Mức Job',
    subtitle: 'Thiết lập định mức thù lao tự động cho từng cấp độ Job',
    icon: <GoldOutlined />,
  },

  // 3. QUẢN TRỊ & HỆ THỐNG
  {
    key: 'personnel',
    section: 'MANAGEMENT',
    label: 'Hồ Sơ Nhân Sự & Job',
    shortLabel: 'Nhân Sự & Hồ Sơ',
    subtitle: 'Quản lý danh bạ thành viên, chuyên môn & lịch sử tham gia Job',
    icon: <TeamOutlined />,
  },
  {
    key: 'audit',
    section: 'MANAGEMENT',
    label: 'Nhật Ký Hệ Thống',
    shortLabel: 'Nhật Ký Audit',
    subtitle: 'Lịch sử thao tác và kiểm toán bảo mật toàn hệ thống',
    icon: <HistoryOutlined />,
  },
  {
    key: 'guide',
    section: 'MANAGEMENT',
    label: 'Cẩm Nang & Hướng Dẫn Sử Dụng Hệ Thống',
    shortLabel: 'Hướng Dẫn Sử Dụng',
    subtitle: 'Quy trình nghiệp vụ chuẩn & phân quyền chi tiết cho Thống Trị, Admin và Nhân Viên',
    icon: <ReadOutlined />,
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [formPassword] = Form.useForm();

  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  } = useNotifications(currentUser?.id);

  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.key === 'audit') {
      return currentUser?.role === 'SUPER_ADMIN';
    }
    if (item.key === 'payout' || item.key === 'job-rates' || item.key === 'matrix') {
      return isLeadOrAdmin;
    }
    return true;
  });

  const currentNav = visibleNavItems.find((item) => item.key === activeTab) || visibleNavItems[0];

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return (
          <span className="atrium-pill-badge atrium-pill-badge-teal">
            Thống Trị
          </span>
        );
      case 'ADMIN':
        return (
          <span className="atrium-pill-badge atrium-pill-badge-coral">
            Admin
          </span>
        );
      default:
        return (
          <span className="atrium-pill-badge atrium-pill-badge-gray">
            Thành Viên
          </span>
        );
    }
  };

  const handleChangePassword = async () => {
    try {
      const values = await formPassword.validateFields();
      setLoadingPassword(true);

      await authApi.changePassword(values.currentPassword, values.newPassword);
      message.success('Đổi mật khẩu thành công! Vui lòng ghi nhớ mật khẩu mới.');
      setIsPasswordModalVisible(false);
      formPassword.resetFields();
    } catch (error: any) {
      if (error?.message) {
        message.error(`Đổi mật khẩu thất bại: ${error.message}`);
      }
    } finally {
      setLoadingPassword(false);
    }
  };

  const resolveNotificationTarget = (
    item: NotificationItem
  ): { tab: string; subTab?: string; label: string } => {
    const text = `${item.title || ''} ${item.content || ''}`.toLowerCase();
    const url = (item.actionUrl || '').replace(/^\//, '').toLowerCase();

    if (
      item.type === 'DEVICE_ALERT' ||
      url.includes('device') ||
      text.includes('thiết bị') ||
      text.includes('bàn giao') ||
      text.includes('bảo trì')
    ) {
      return {
        tab: 'devices',
        subTab: text.includes('bảo trì') ? 'maintenance' : 'assignments',
        label: 'Kho Thiết Bị',
      };
    }

    if (
      item.type === 'JOB_ASSIGNED' ||
      url.includes('job') ||
      text.includes('lịch làm việc') ||
      text.includes('phân công') ||
      text.includes('ca quay') ||
      text.includes('job')
    ) {
      return {
        tab: 'jobs',
        label: 'Lịch Quay & Job',
      };
    }

    if (
      item.type === 'SALARY' ||
      url.includes('matrix') ||
      url.includes('payroll') ||
      text.includes('lương') ||
      text.includes('thù lao') ||
      text.includes('thưởng')
    ) {
      return {
        tab: 'matrix',
        label: 'Bảng Lương Ma Trận',
      };
    }

    if (url && NAV_ITEMS.some((n) => n.key === url)) {
      const matched = NAV_ITEMS.find((n) => n.key === url)!;
      return { tab: matched.key, label: matched.shortLabel };
    }

    return { tab: 'portal', label: 'Cổng Cá Nhân' };
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.isRead) {
      markAsRead(item.id);
    }
    const target = resolveNotificationTarget(item);
    setActiveTab(target.tab);
    setIsNotifOpen(false);
    setMobileOpen(false);

    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('uth-notification-navigate', {
          detail: {
            tab: target.tab,
            subTab: target.subTab,
            item,
          },
        })
      );
    }, 60);
  };

  const notificationContent = (
    <div className="w-[calc(100vw-48px)] sm:w-96 max-w-[384px] max-h-96 flex flex-col">
      <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-zinc-200">
        <div className="flex items-center gap-2">
          <span className="font-editorial-title text-sm text-zinc-900">Thông Báo Nội Bộ</span>
          {unreadCount > 0 && (
            <span className="atrium-pill-badge atrium-pill-badge-coral">{unreadCount} mới</span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllAsRead()}
            className="text-xs font-semibold text-[#00a299] hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-0"
          >
            <CheckOutlined /> Đọc tất cả
          </button>
        )}
      </div>

      <div className="overflow-y-auto space-y-1.5 pr-1" style={{ maxHeight: 320 }}>
        {notifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-400">
            Chưa có thông báo mới nào
          </div>
        ) : (
          notifications.map((item) => {
            const target = resolveNotificationTarget(item);
            return (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  item.isRead
                    ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-[#fffbeb] hover:bg-[#fef3c7] border-[#fde68a] text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-xs leading-snug">{item.title}</span>
                  {!item.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#eb4d38] flex-shrink-0 mt-1" />
                  )}
                </div>
                <p className="text-xs text-zinc-600 m-0 mt-1 leading-relaxed">{item.content}</p>
                <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-slate-100">
                  <span className="text-[10px] text-zinc-400">
                    {dayjs(item.createdAt).format('HH:mm · DD/MM/YYYY')}
                  </span>
                  <span className="text-[10px] font-bold text-[#007a73]">
                    → Mở {target.label}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="ed-shell">

      {mobileOpen && (
        <div
          className="ed-mobile-backdrop lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`ed-sidebar ${collapsed ? 'collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
      >
        
        <div
          className="ed-sidebar-brand"
          onClick={() => {
            setActiveTab(currentUser?.role === 'EMPLOYEE' ? 'portal' : 'jobs');
            setMobileOpen(false);
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/logo-uthtv.png"
              alt="UTH-TV"
              className="h-9 w-9 object-contain rounded-lg bg-white border border-[#005f5a] p-1 flex-shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-editorial-title text-base text-white tracking-tight truncate">
                  UTH-TV
                </div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#ccfbf1]">
                  Media Hub v2.1
                </div>
              </div>
            )}
          </div>
        </div>

        <nav className="ed-sidebar-nav">
          {NAV_SECTIONS.map((sec, secIdx) => {
            const secItems = visibleNavItems.filter((item) => (item as any).section === sec.key);
            if (secItems.length === 0) return null;

            return (
              <div key={sec.key} className={secIdx > 0 ? 'mt-2 pt-2 border-t border-slate-200/60' : ''}>
                {!collapsed && (
                  <div className="ed-sidebar-section-label">{sec.title}</div>
                )}
                {collapsed && secIdx > 0 && (
                  <div className="my-1 border-t border-slate-200" />
                )}
                <div className="flex flex-col gap-1">
                  {secItems.map((item) => {
                    const isActive = activeTab === item.key;
                    const btn = (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileOpen(false);
                        }}
                        className={`ed-nav-item ${isActive ? 'active' : ''}`}
                      >
                        <span className="ed-nav-icon">{item.icon}</span>
                        {!collapsed && <span className="truncate">{item.shortLabel}</span>}
                      </button>
                    );

                    return collapsed ? (
                      <Tooltip key={item.key} title={item.label} placement="right">
                        {btn}
                      </Tooltip>
                    ) : (
                      btn
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="ed-sidebar-footer">
          {!collapsed && currentUser && (
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 mb-1">
              <div className="text-xs font-bold text-slate-800 truncate">{currentUser.name}</div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">{currentUser.email}</div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="ed-nav-item hidden lg:flex"
            title={collapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
          >
            <span className="ed-nav-icon">
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </span>
            {!collapsed && <span>Thu gọn menu</span>}
          </button>
        </div>
      </aside>

      <div className="ed-main-column">
        <header className="ed-topbar">
          <div className="flex items-center gap-3 min-w-0">
            
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer"
              aria-label="Mở menu"
            >
              <MenuUnfoldOutlined />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer transition-colors"
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            >
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </button>

            <div className="min-w-0">
              <h1 className="font-editorial-title text-base sm:text-lg text-zinc-900 m-0 truncate">
                {currentNav.label}
              </h1>
              <p className="hidden md:block text-xs text-zinc-500 m-0 truncate">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            
            <Popover
              content={notificationContent}
              trigger="click"
              placement="bottomRight"
              open={isNotifOpen}
              onOpenChange={setIsNotifOpen}
              overlayClassName="ed-notification-popover"
            >
              <button
                type="button"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                title="Thông báo"
              >
                <Badge count={unreadCount} size="small" offset={[2, -2]}>
                  <BellOutlined className="text-base text-slate-700" />
                </Badge>
              </button>
            </Popover>

            <div className="hidden sm:flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg">
              <span className="font-bold text-slate-900 text-xs max-w-[140px] truncate">
                {currentUser?.name}
              </span>
              {getRoleBadge(currentUser?.role)}
            </div>

            <button
              type="button"
              onClick={() => setIsPasswordModalVisible(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
              title="Đổi mật khẩu"
            >
              <KeyOutlined />
              <span className="hidden xl:inline">Đổi mật khẩu</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c] border border-[#b91c1c] px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                title="Đăng xuất"
              >
                <LogoutOutlined />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            )}
          </div>
        </header>

        <div className="ed-main-scroll">
          <main className="ed-content-area">{children}</main>
        </div>
      </div>

      <Modal
        title="🔐 Đổi Mật Khẩu Tài Khoản"
        open={isPasswordModalVisible}
        onOk={handleChangePassword}
        onCancel={() => {
          setIsPasswordModalVisible(false);
          formPassword.resetFields();
        }}
        okText="Cập Nhật Mật Khẩu"
        cancelText="Hủy"
        confirmLoading={loadingPassword}
      >
        <div className="mb-4 p-3 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-600">
          💡 <strong>Lưu ý:</strong> Mật khẩu mới phải có tối thiểu 6 ký tự. Sau khi đổi mật khẩu, bạn sẽ sử dụng mật khẩu mới cho lần đăng nhập tiếp theo.
        </div>

        <Form form={formPassword} layout="vertical">
          <Form.Item
            name="currentPassword"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu hiện tại"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined />}
              placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp!'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined />}
              placeholder="Nhập lại mật khẩu mới"
              size="large"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
