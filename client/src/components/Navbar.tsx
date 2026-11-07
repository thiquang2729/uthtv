import React from 'react';
import { Tag, Avatar, Button } from 'antd';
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
} from '@ant-design/icons';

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

          {/* User Info Display */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-3 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
              <span className="text-xs text-sky-200">Đang đăng nhập:</span>
              <span className="font-bold text-white text-sm">{currentUser?.name}</span>
              {getRoleBadge(currentUser?.role)}
            </div>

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
    </header>
  );
};
