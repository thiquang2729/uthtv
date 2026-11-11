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
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#eb4d38] text-white">
            Admin
          </span>
        );
      case 'TEAM_LEAD':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#00a299] text-white">
            Lead
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-200 text-zinc-800">
            CTV
          </span>
        );
    }
  };

  const handleChangePassword = async () => {
    try {
      const values = await formPassword.validateFields();
      setLoadingPassword(true);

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
    <header className="bg-white/95 backdrop-blur-md border-b border-zinc-200 sticky top-0 z-50 w-full transition-all">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 w-full">
        <div className="flex items-center justify-between h-16">
          <div
            className="flex items-center space-x-3 cursor-pointer group"
            onClick={() => setActiveTab('matrix')}
          >
            <img
              src="/assets/logo-uthtv.png"
              alt="UTH-TV"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-editorial-title font-bold text-lg text-zinc-900 tracking-tight leading-tight">
                UTH-TV
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
                Media Hub System
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            <div className="flex items-center space-x-2 bg-zinc-100/80 px-3 py-1.5 rounded-full border border-zinc-200">
              <span className="font-bold text-zinc-800 text-xs sm:text-sm">
                {currentUser?.name}
              </span>
              {getRoleBadge(currentUser?.role)}
            </div>

            <button
              type="button"
              onClick={() => setIsPasswordModalVisible(true)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 bg-transparent hover:bg-zinc-100 px-3 py-1.5 rounded-full transition-colors"
            >
              <KeyOutlined className="text-zinc-500" />
              <span>Đổi mật khẩu</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#eb4d38] bg-transparent hover:bg-red-50 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
              >
                <LogoutOutlined />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            )}
          </div>
        </div>

        <nav className="flex space-x-1 border-t border-zinc-100 pt-1.5 pb-2.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex items-center space-x-2 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#111215] text-white shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <span className={isActive ? 'text-white' : 'text-zinc-400'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <Modal
        title={
          <div className="flex items-center gap-2 text-zinc-900 font-editorial-title">
            <KeyOutlined className="text-[#111215]" />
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
        okButtonProps={{
          style: {
            background: '#111215',
            borderColor: '#111215',
            borderRadius: '9999px',
            fontWeight: 600,
          },
        }}
        cancelButtonProps={{
          style: {
            borderRadius: '9999px',
            fontWeight: 600,
          },
        }}
      >
        <Form form={formPassword} layout="vertical" className="mt-4">
          <Form.Item
            name="newPassword"
            label={<span className="font-semibold text-xs text-zinc-700">Mật khẩu mới</span>}
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <Input.Password
              placeholder="Nhập mật khẩu mới"
              prefix={<LockOutlined className="text-zinc-400 mr-1" />}
              size="large"
              className="rounded-xl"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label={<span className="font-semibold text-xs text-zinc-700">Xác nhận mật khẩu mới</span>}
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
              prefix={<LockOutlined className="text-zinc-400 mr-1" />}
              size="large"
              className="rounded-xl"
            />
          </Form.Item>
        </Form>
      </Modal>
    </header>
  );
};

export default Navbar;
