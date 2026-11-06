import React from 'react';
import { Tag, Select, Avatar } from 'antd';
import { User } from '../types';
import {
  CalendarOutlined,
  TableOutlined,
  VideoCameraOutlined,
  DollarOutlined,
  UserOutlined,
  HistoryOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  users: User[];
  onSwitchUser: (user: User) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  users,
  onSwitchUser,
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
    <header className="bg-gradient-to-r from-[#002B49] via-[#003B64] to-[#00529B] text-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('matrix')}>
            <div className="w-10 h-10 rounded-lg bg-orange-500 flex items-center justify-center font-black text-xl shadow-inner text-white tracking-wider">
              UTH
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg text-white tracking-wide">UTH-TV MEDIA</span>
                <span className="text-xs px-2 py-0.5 bg-orange-500/20 text-orange-300 border border-orange-400/40 rounded-full font-medium">
                  v2.1
                </span>
              </div>
              <div className="text-xs text-sky-200">Hệ thống Chấm Công Theo Job & Quản Lý Thiết Bị</div>
            </div>
          </div>

          {/* User Persona Switcher */}
          <div className="flex items-center space-x-3 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
            <span className="text-xs text-sky-200 flex items-center gap-1">
              <SafetyCertificateOutlined className="text-orange-400" /> Vai trò Demo:
            </span>
            <Select
              value={currentUser?.id}
              onChange={(userId) => {
                const target = users.find((u) => u.id === userId);
                if (target) onSwitchUser(target);
              }}
              className="w-52"
              size="small"
              options={users.map((u) => ({
                value: u.id,
                label: (
                  <div className="flex items-center justify-between text-xs py-0.5">
                    <span className="font-medium text-slate-800">{u.name}</span>
                    <span className="text-[10px] text-slate-500 ml-1">
                      {u.role === 'ADMIN' ? 'Admin' : u.role === 'TEAM_LEAD' ? 'Lead' : 'CTV'}
                    </span>
                  </div>
                ),
              }))}
            />
            {getRoleBadge(currentUser?.role)}
          </div>
        </div>

        {/* Tab Navigation Menu */}
        <nav className="flex space-x-1 border-t border-white/10 pt-1 pb-1 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex items-center space-x-2 px-3 py-2 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#00529B] shadow-sm font-semibold'
                    : 'text-sky-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
