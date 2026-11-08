import React, { useState } from 'react';
import { Tag, Button, Modal, Form, Input, message } from 'antd';
import { User } from '../types';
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
} from '@ant-design/icons';
import { authApi } from '../services/supabaseApi';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
}) => {
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [formPassword] = Form.useForm();

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return <Tag color="error" className="font-semibold">Ban Quản Lý (Admin)</Tag>;
      case 'TEAM_LEAD':
        return <Tag color="processing" className="font-semibold">Trưởng Nhóm (Lead)</Tag>;
      default:
        return <Tag color="success" className="font-semibold">Thành Viên (CTV)</Tag>;
    }
  };

  const handleChangePassword = async () => {
    try {
      const values = await formPassword.validateFields();
      setLoadingPassword(true);
      
      // Get current user email for verification
      const currentPassword = values.currentPassword;
      const newPassword = values.newPassword;
      
      await authApi.changePassword(currentPassword, newPassword);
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

  const navItems = [
    { key: 'matrix', label: 'Bảng Chấm Công Ma Trận', icon: <TableOutlined /> },
    { key: 'personnel', label: 'Hồ Sơ Nhân Sự & Job', icon: <TeamOutlined /> },
    { key: 'jobs', label: 'Quản Lý Job Theo Ngày', icon: <CalendarOutlined /> },
    { key: 'devices', label: 'Quản Lý Thiết Bị', icon: <VideoCameraOutlined /> },
    { key: 'payout', label: 'Luồng Chi Trả (Routing)', icon: <DollarOutlined /> },
    { key: 'portal', label: 'Cổng Cá Nhân (CTV)', icon: <UserOutlined /> },
    { key: 'audit', label: 'Nhật Ký Hệ Thống', icon: <HistoryOutlined /> },
  ];

  return (
    <header className="bg-gradient-to-r from-[#002B49] via-[#003B64] to-[#00529B] text-white shadow-md sticky top-0 z-50 w-full">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 w-full">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('matrix')}>
            <img src="/assets/logo-uthtv.png" alt="UTH-TV" className="h-10 w-auto object-contain" />
            <div>
              <span className="font-bold text-lg text-white tracking-wide">UTH-TV</span>
            </div>
          </div>

          {/* User Info Display & Actions */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-3 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
              <span className="text-xs text-sky-200">Đang đăng nhập:</span>
              <span className="font-bold text-white text-sm">{currentUser?.name}</span>
              {getRoleBadge(currentUser?.role)}
            </div>

            {/* Change Password Button */}
            <Button
              type="text"
              icon={<KeyOutlined />}
              onClick={() => setIsPasswordModalVisible(true)}
              className="text-white hover:text-amber-300 hover:bg-white/10 border-0"
              size="small"
            >
              Đổi mật khẩu
            </Button>

            {/* Logout Button */}
            {onLogout && (
              <Button
                type="text"
                icon={<LogoutOutlined />}
                onClick={onLogout}
                className="text-white hover:text-orange-300 hover:bg-white/10 border-0"
                size="small"
              >
                Đăng xuất
              </Button>
            )}
          </div>
        </div>

        {/* Tab Navigation Menu */}
        <nav className="flex space-x-1.5 border-t border-white/10 pt-1.5 pb-2 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex items-center space-x-2 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#00529B] font-bold shadow-md'
                    : 'bg-white/10 text-white/90 hover:bg-white/20 hover:text-white border border-white/10'
                }`}
              >
                <span className={isActive ? 'text-[#00529B]' : 'text-sky-300'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modal Đổi Mật Khẩu */}
      <Modal
        title={
          <div className="flex items-center gap-2 text-slate-800">
            <KeyOutlined className="text-blue-600" />
            <span>Đổi Mật Khẩu Tài Khoản</span>
          </div>
        }
        open={isPasswordModalVisible}
        onOk={handleChangePassword}
        onCancel={() => {
          setIsPasswordModalVisible(false);
          formPassword.resetFields();
        }}
        confirmLoading={loadingPassword}
        okText="Cập Nhật Mật Khẩu"
        cancelText="Hủy"
        okButtonProps={{ style: { background: '#00529B', borderColor: '#00529B' } }}
      >
        <Form form={formPassword} layout="vertical" className="mt-4">
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <Input.Password
              placeholder="Nhập mật khẩu mới"
              prefix={<LockOutlined className="text-slate-400" />}
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận lại mật khẩu!' },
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
              placeholder="Nhập lại mật khẩu mới"
              prefix={<LockOutlined className="text-slate-400" />}
              size="large"
            />
          </Form.Item>
        </Form>
      </Modal>
    </header>
  );
};
