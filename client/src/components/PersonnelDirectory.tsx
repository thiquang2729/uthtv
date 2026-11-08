import React, { useState, useEffect } from 'react';
import {
  Image,
  Table,
  Tag,
  Button,
  Modal,
  Drawer,
  Select,
  Input,
  Badge,
  Spin,
  Tooltip,
  Segmented,
  Statistic,
  Form,
  message,
} from 'antd';
import {
  TeamOutlined,
  UserOutlined,
  CalendarOutlined,
  SearchOutlined,
  EyeOutlined,
  RightOutlined,
  VideoCameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  BankOutlined,
  PhoneOutlined,
  MailOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  FireOutlined,
  TrophyOutlined,
  StarOutlined,
  WalletOutlined,
  PlusOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { User, Job, MatrixResponse } from '../types';
import { jobsApi, authApi } from '../services/supabaseApi';
import './PersonnelDirectory.css';
import './PersonnelDirectory-override.css';

interface PersonnelDirectoryProps {
  users: User[];
  matrixData: MatrixResponse | null;
  onRefresh: () => void;
  currentUser: User | null;
}

// 8 color palettes for job cards
const JOB_PALETTES = [
  { borderL: '#3b82f6', bg: '#eff6ff', dateBg: '#dbeafe', dateText: '#1d4ed8', payBg: '#dbeafe', payText: '#1e40af', divider: '#bfdbfe', roleColor: 'blue' as const },
  { borderL: '#10b981', bg: '#f0fdf4', dateBg: '#d1fae5', dateText: '#065f46', payBg: '#d1fae5', payText: '#065f46', divider: '#a7f3d0', roleColor: 'green' as const },
  { borderL: '#8b5cf6', bg: '#faf5ff', dateBg: '#ede9fe', dateText: '#5b21b6', payBg: '#ede9fe', payText: '#4c1d95', divider: '#ddd6fe', roleColor: 'purple' as const },
  { borderL: '#f59e0b', bg: '#fffbeb', dateBg: '#fef3c7', dateText: '#92400e', payBg: '#fef3c7', payText: '#78350f', divider: '#fde68a', roleColor: 'orange' as const },
  { borderL: '#ef4444', bg: '#fff1f2', dateBg: '#fecdd3', dateText: '#9f1239', payBg: '#fecdd3', payText: '#881337', divider: '#fda4af', roleColor: 'red' as const },
  { borderL: '#06b6d4', bg: '#ecfeff', dateBg: '#cffafe', dateText: '#164e63', payBg: '#cffafe', payText: '#155e75', divider: '#a5f3fc', roleColor: 'cyan' as const },
  { borderL: '#f97316', bg: '#fff7ed', dateBg: '#fed7aa', dateText: '#7c2d12', payBg: '#fed7aa', payText: '#6c2311', divider: '#fdba74', roleColor: 'gold' as const },
  { borderL: '#6366f1', bg: '#eef2ff', dateBg: '#e0e7ff', dateText: '#3730a3', payBg: '#e0e7ff', payText: '#312e81', divider: '#c7d2fe', roleColor: 'geekblue' as const },
];

export const PersonnelDirectory: React.FC<PersonnelDirectoryProps> = ({
  users,
  matrixData,
  onRefresh,
  currentUser,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userJobs, setUserJobs] = useState<Job[]>([]);
  const [loadingUserJobs, setLoadingUserJobs] = useState<boolean>(false);

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isJobModalVisible, setIsJobModalVisible] = useState<boolean>(false);

  const [monthJobs, setMonthJobs] = useState<Job[]>([]);
  
  // Add user modal
  const [isAddUserModalVisible, setIsAddUserModalVisible] = useState<boolean>(false);
  const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
  const [formAddUser] = Form.useForm();

  useEffect(() => {
    jobsApi.getJobs({ month: selectedMonth, year: selectedYear }).then((jobs) => {
      setMonthJobs(jobs);
    });
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    if (selectedUser) {
      setLoadingUserJobs(true);
      jobsApi
        .getJobs({ month: selectedMonth, year: selectedYear, userId: selectedUser.id })
        .then((jobs) => setUserJobs(jobs))
        .finally(() => setLoadingUserJobs(false));
    }
  }, [selectedUser, selectedMonth, selectedYear]);

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const getRoleInfo = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return { label: 'Ban Quản Lý', color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' };
      case 'TEAM_LEAD':
        return { label: 'Trưởng Nhóm', color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd' };
      default:
        return { label: 'Thành Viên (CTV)', color: '#475569', bg: '#f8fafc', border: '#e2e8f0' };
    }
  };

  const getDeptColor = (dept?: string) => {
    switch (dept) {
      case 'CONTENT': return '#d97706';
      case 'MC': return '#c026d3';
      case 'TECHNICAL': return '#2563eb';
      case 'LOGISTICS': return '#059669';
      case 'DESIGN': return '#7c3aed';
      default: return '#64748b';
    }
  };

  const getDeptLabel = (dept?: string) => {
    const map: Record<string, string> = {
      CONTENT: 'Biên Tập / Content',
      MC: 'Dẫn Chương Trình',
      TECHNICAL: 'Kỹ Thuật / Quay Dựng',
      LOGISTICS: 'Hậu Cần / Sản Xuất',
      DESIGN: 'Thiết Kế Ấn Phẩm',
    };
    return dept ? (map[dept] || dept) : 'Tổng Hợp';
  };

  const filteredUsers = users.filter((u) => {
    // If EMPLOYEE role, only show themselves
    if (currentUser?.role === 'EMPLOYEE' && u.id !== currentUser.id) {
      return false;
    }
    
    const matchesDept = filterDepartment === 'ALL' || u.department === filterDepartment;
    const matchesRole = filterRole === 'ALL' || u.role === filterRole;
    const term = searchText.toLowerCase();
    const matchesSearch =
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      (u.phone && u.phone.includes(term)) ||
      (u.bankNumber && u.bankNumber.includes(term));
    return matchesDept && matchesRole && matchesSearch;
  });

  const getUserMonthStats = (userId: string) => {
    const userJobCount = monthJobs.filter((j) =>
      j.assignments.some((a) => a.userId === userId)
    ).length;
    let totalVariable = 0;
    monthJobs.forEach((j) => {
      j.assignments.forEach((a) => {
        if (a.userId === userId && a.status === 'APPROVED') totalVariable += a.dailyPay;
      });
    });
    const matrixRow = matrixData?.rows.find((r) => r.userId === userId);
    const fixedSalary = matrixRow ? matrixRow.fixedSalary : 0;
    const directPayout = matrixRow ? matrixRow.totalDirectPayout : 0;
    const totalMonthIncome = fixedSalary + totalVariable + directPayout;
    return { userJobCount, totalVariable, fixedSalary, directPayout, totalMonthIncome };
  };

  const handleOpenJobDetails = (job: Job) => {
    setSelectedJob(job);
    setIsJobModalVisible(true);
  };

  const handleSwitchToMember = (memberUser: User) => {
    setSelectedUser(memberUser);
    setIsJobModalVisible(false);
  };

  const handleAddUser = async () => {
    try {
      const values = await formAddUser.validateFields();
      setIsAddingUser(true);
      
      await authApi.createUser({
        email: values.email,
        password: values.password,
        name: values.name,
        role: values.role,
        department: values.department,
        phone: values.phone || null,
        bankName: values.bankName || null,
        bankNumber: values.bankNumber || null,
        bankHolder: values.bankHolder || null,
        baseSalary: values.baseSalary || 0,
      });
      
      message.success(`Đã thêm nhân viên ${values.name} thành công!`);
      setIsAddUserModalVisible(false);
      formAddUser.resetFields();
      onRefresh(); // Reload users list
    } catch (error: any) {
      if (error?.response?.data?.message) {
        message.error(error.response.data.message);
      } else if (error?.errorFields) {
        message.error('Vui lòng điền đầy đủ thông tin bắt buộc!');
      } else {
        message.error('Thêm nhân viên thất bại!');
      }
    } finally {
      setIsAddingUser(false);
    }
  };

  // ── Summary stats for hero banner ──
  const totalPayroll = users.reduce((s, u) => s + getUserMonthStats(u.id).totalMonthIncome, 0);
  const totalJobs = monthJobs.length;
  const activeMembers = users.filter((u) => getUserMonthStats(u.id).userJobCount > 0).length;
  const topEarner = users.reduce(
    (top, u) => {
      const v = getUserMonthStats(u.id).totalVariable;
      return v > top.val ? { name: u.name, val: v } : top;
    },
    { name: '', val: 0 }
  );

  // Table columns
  const tableColumns = [
    {
      title: 'Nhân Sự',
      key: 'name',
      render: (_: any, record: User) => {
        const roleInfo = getRoleInfo(record.role);
        return (
          <div className="flex items-center gap-3 cursor-pointer py-1" onClick={() => setSelectedUser(record)}>
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-sm flex-shrink-0 overflow-hidden">
              {record.avatarUrl ? (
                <img src={record.avatarUrl} alt={record.name} className="w-full h-full object-cover" />
              ) : (
                record.name.charAt(0)
              )}
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm hover:text-blue-600 transition-colors">{record.name}</div>
              <div className="text-xs text-slate-400">{getDeptLabel(record.department)}</div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Vai Trò',
      dataIndex: 'role',
      key: 'role',
      width: 150,
      render: (role: string) => {
        const r = getRoleInfo(role);
        return (
          <span className="text-xs font-semibold px-2 py-1 rounded-full border" style={{ color: r.color, background: r.bg, borderColor: r.border }}>
            {r.label}
          </span>
        );
      },
    },
    {
      title: 'Ngân Hàng',
      key: 'bank',
      width: 170,
      render: (_: any, record: User) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-700">{record.bankName || '—'}</div>
          <div className="text-slate-400 font-mono">{record.bankNumber || 'Chưa cập nhật'}</div>
        </div>
      ),
    },
    {
      title: `Job T${selectedMonth}`,
      key: 'jobCount',
      width: 100,
      align: 'center' as const,
      render: (_: any, record: User) => {
        const { userJobCount } = getUserMonthStats(record.id);
        return (
          <span className="font-black text-sm" style={{ color: userJobCount > 0 ? '#10b981' : '#94a3b8' }}>
            {userJobCount}
          </span>
        );
      },
    },
    {
      title: 'Thù Lao Phát Sinh',
      key: 'variablePay',
      width: 160,
      align: 'right' as const,
      render: (_: any, record: User) => {
        const { totalVariable } = getUserMonthStats(record.id);
        return (
          <span className="font-bold text-xs" style={{ color: totalVariable > 0 ? '#059669' : '#94a3b8' }}>
            {totalVariable > 0 ? '+' : ''}{formatVND(totalVariable)}
          </span>
        );
      },
    },
    {
      title: '',
      key: 'action',
      width: 100,
      render: (_: any, record: User) => (
        <Button
          type="primary"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedUser(record)}
          style={{ background: '#00529b', borderColor: '#00529b', fontSize: 11 }}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">

      {/* ══════════ HERO HEADER (Thiết kế thanh lịch, nền trắng clean, không màu mè chói mắt) ══════════ */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
              <TeamOutlined className="text-lg" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 m-0 leading-none">Hồ Sơ Nhân Sự & Lịch Sử Job</h2>
              <p className="text-slate-400 text-xs m-0 mt-1">
                UTH-TV Media · Kỳ thống kê Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Add User Button - Only for Admin */}
            {currentUser?.role === 'ADMIN' && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setIsAddUserModalVisible(true)}
                style={{ background: '#10b981', borderColor: '#10b981' }}
              >
                Thêm Nhân Viên
              </Button>
            )}

            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-600">
              <CalendarOutlined className="text-slate-400" />
              <span className="text-slate-500">Kỳ:</span>
              <Select
                value={`${selectedMonth}-${selectedYear}`}
                onChange={(val) => {
                  const [m, y] = val.split('-').map(Number);
                  setSelectedMonth(m);
                  setSelectedYear(y);
                }}
                size="small"
                variant="borderless"
                className="w-32 font-semibold text-slate-700"
                options={[
                  { value: '11-2026', label: 'Tháng 11/2026' },
                  { value: '10-2026', label: 'Tháng 10/2026' },
                  { value: '9-2026', label: 'Tháng 09/2026' },
                  { value: '8-2026', label: 'Tháng 08/2026' },
                ]}
                popupMatchSelectWidth={false}
              />
            </div>

            <Segmented
              value={viewMode}
              onChange={(val) => setViewMode(val as 'grid' | 'table')}
              options={[
                { value: 'grid', icon: <AppstoreOutlined />, label: 'Thẻ' },
                { value: 'table', icon: <UnorderedListOutlined />, label: 'Bảng' },
              ]}
              size="small"
            />
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
          {[
            {
              icon: <TeamOutlined />,
              label: 'Tổng Nhân Sự',
              value: `${users.length} người`,
              sub: `${activeMembers} đã phát sinh job`,
            },
            {
              icon: <CalendarOutlined />,
              label: `Job Tháng ${selectedMonth}`,
              value: `${totalJobs} sự kiện`,
              sub: 'Đã được ghi nhận',
            },
            {
              icon: <WalletOutlined />,
              label: 'Tổng Thù Lao Phát Sinh',
              value: formatVND(totalPayroll),
              sub: `Toàn bộ ekip T${selectedMonth}`,
            },
            {
              icon: <TrophyOutlined />,
              label: 'Top Thù Lao',
              value: topEarner.name || '—',
              sub: topEarner.val > 0 ? `+${formatVND(topEarner.val)}` : 'Chưa có dữ liệu',
            },
          ].map((item, i) => (
            <div
              key={i}
              className="rounded-lg p-3 bg-slate-50 border border-slate-200"
            >
              <div className="flex items-center gap-1.5 mb-1.5 text-slate-500">
                <span className="text-slate-600 text-sm">{item.icon}</span>
                <span className="text-[11px] font-semibold uppercase tracking-wide">{item.label}</span>
              </div>
              <div className="text-slate-800 font-bold text-base leading-none mb-1 truncate">{item.value}</div>
              <div className="text-slate-400 text-[11px] truncate">{item.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════ FILTER BAR ══════════ */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filterDepartment}
            onChange={setFilterDepartment}
            size="middle"
            className="w-48"
            options={[
              { value: 'ALL', label: 'Tất cả khối chuyên môn' },
              { value: 'CONTENT', label: 'Biên tập / Content' },
              { value: 'MC', label: 'Dẫn chương trình (MC)' },
              { value: 'TECHNICAL', label: 'Kỹ thuật / Quay dựng' },
              { value: 'LOGISTICS', label: 'Hậu cần / Sản xuất' },
              { value: 'DESIGN', label: 'Thiết kế ấn phẩm' },
            ]}
          />
          <Select
            value={filterRole}
            onChange={setFilterRole}
            size="middle"
            className="w-40"
            options={[
              { value: 'ALL', label: 'Tất cả vai trò' },
              { value: 'ADMIN', label: 'Ban Quản Lý' },
              { value: 'TEAM_LEAD', label: 'Trưởng Nhóm' },
              { value: 'EMPLOYEE', label: 'Thành viên / CTV' },
            ]}
          />
          {(filterDepartment !== 'ALL' || filterRole !== 'ALL' || searchText) && (
            <Button
              size="middle"
              onClick={() => { setFilterDepartment('ALL'); setFilterRole('ALL'); setSearchText(''); }}
              className="text-xs text-slate-500"
            >
              Xoá bộ lọc
            </Button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">
            Hiển thị <strong className="text-slate-700">{filteredUsers.length}</strong>/{users.length} nhân sự
          </span>
          <Input
            placeholder="Tìm theo tên, email, SĐT, số TK..."
            prefix={<SearchOutlined className="text-slate-400" />}
            size="middle"
            className="w-72"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
          />
        </div>
      </div>

      {/* ══════════ MAIN CONTENT ══════════ */}
      {viewMode === 'table' ? (
        <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
          <Table
            dataSource={filteredUsers}
            columns={tableColumns}
            rowKey="id"
            pagination={{ pageSize: 10, size: 'small' }}
            size="middle"
            rowClassName="hover:bg-slate-50 cursor-pointer"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredUsers.map((user) => {
            const stats = getUserMonthStats(user.id);
            const roleInfo = getRoleInfo(user.role);
            const initials = user.name.split(' ').slice(-2).map((w: string) => w[0]).join('').toUpperCase();

            return (
              <div
                key={user.id}
                onClick={() => setSelectedUser(user)}
                className="group cursor-pointer rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
              >
                <div className="p-4 flex flex-col flex-1">
                  {/* Header Row */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-sm flex-shrink-0 overflow-hidden">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          initials
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 text-sm group-hover:text-[#00529b] transition-colors leading-tight">
                          {user.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{getDeptLabel(user.department)}</div>
                        {/* Role Badge */}
                        <span
                          className="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded border leading-none"
                          style={{ color: roleInfo.color, background: roleInfo.bg, borderColor: roleInfo.border }}
                        >
                          {roleInfo.label}
                        </span>
                      </div>
                    </div>

                    {/* Job count badge */}
                    {stats.userJobCount > 0 && (
                      <div className="text-center px-2 py-1 rounded-md bg-slate-50 border border-slate-200 flex-shrink-0">
                        <div className="text-sm font-bold text-slate-700 leading-none">
                          {stats.userJobCount}
                        </div>
                        <div className="text-[9px] font-medium text-slate-400 uppercase mt-0.5">job</div>
                      </div>
                    )}
                  </div>

                  {/* Contact Strip */}
                  <div className="rounded-lg p-2.5 mb-3 space-y-1 bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center gap-2 text-slate-500 truncate">
                      <MailOutlined className="text-slate-400 text-xs" />
                      <span className="truncate">{user.email}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="flex items-center gap-2">
                        <PhoneOutlined className="text-slate-400 text-xs" />
                        <span>{user.phone || 'Chưa có SĐT'}</span>
                      </span>
                      {user.bankName && (
                        <span className="flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                          <BankOutlined className="text-slate-400 text-[10px]" />
                          {user.bankName}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stats Row */}
                  <div className="grid grid-cols-2 gap-2 mt-auto">
                    <div className="rounded-lg p-2 text-center bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-medium text-slate-500 mb-0.5">
                        Job Tháng {selectedMonth}
                      </div>
                      <div className="font-bold text-xs text-slate-800">
                        {stats.userJobCount} <span className="font-normal text-[11px] text-slate-400">sự kiện</span>
                      </div>
                    </div>
                    <div className="rounded-lg p-2 text-center bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-medium text-slate-500 mb-0.5">
                        Thù Lao Phát Sinh
                      </div>
                      <div className="font-bold text-xs truncate text-slate-800">
                        {stats.totalVariable > 0 ? `+${formatVND(stats.totalVariable)}` : '0 đ'}
                      </div>
                    </div>
                  </div>

                  {/* CTA */}
                  <div className="mt-3 pt-2.5 flex items-center justify-between text-xs font-semibold text-slate-500 group-hover:text-[#00529b] transition-colors border-t border-slate-100">
                    <span>Xem các Job đã tham gia</span>
                    <RightOutlined className="text-[10px] text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════════ DRAWER: Hồ sơ nhân sự & job list ══════════ */}
      <Drawer
        title={
          selectedUser && (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-sm flex-shrink-0 overflow-hidden">
                {selectedUser.avatarUrl ? (
                  <img src={selectedUser.avatarUrl} alt={selectedUser.name} className="w-full h-full object-cover" />
                ) : (
                  selectedUser.name.split(' ').slice(-2).map((w: string) => w[0]).join('').toUpperCase()
                )}
              </div>
              <div>
                <div className="font-bold text-slate-800 text-base leading-none">{selectedUser.name}</div>
                <div className="text-xs text-slate-400 font-normal mt-1">
                  {getDeptLabel(selectedUser.department)} · {selectedUser.email}
                </div>
              </div>
            </div>
          )
        }
        placement="right"
        width={700}
        onClose={() => setSelectedUser(null)}
        open={Boolean(selectedUser)}
        styles={{
          header: { borderBottom: '1px solid #e2e8f0', paddingBottom: 14 },
          body: { padding: 18, background: '#f8fafc' },
        }}
      >
        {selectedUser && (
          <div className="space-y-4">

            {/* Profile Info Card */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {/* Month selector */}
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1 font-semibold uppercase tracking-wide">Kỳ Chấm Công</div>
                    <Select
                      value={`${selectedMonth}-${selectedYear}`}
                      onChange={(val) => {
                        const [m, y] = val.split('-').map(Number);
                        setSelectedMonth(m);
                        setSelectedYear(y);
                      }}
                      size="middle"
                      className="w-44 font-bold"
                      options={[
                        { value: '11-2026', label: 'Tháng 11/2026' },
                        { value: '10-2026', label: 'Tháng 10/2026' },
                        { value: '9-2026', label: 'Tháng 09/2026' },
                        { value: '8-2026', label: 'Tháng 08/2026' },
                      ]}
                    />
                  </div>

                  {/* Bank info & QR Code */}
                  <div className="flex items-center gap-3">
                    {selectedUser.bankQRCode ? (
                      <div className="bg-white p-1 rounded-lg border border-slate-200 shadow-sm flex flex-col items-center flex-shrink-0">
                        <Image
                          src={selectedUser.bankQRCode}
                          alt="Mã QR Pay"
                          width={72}
                          height={72}
                          className="rounded object-contain"
                          preview={{ mask: <div className="text-[10px] font-bold">Phóng to</div> }}
                        />
                        <span className="text-[9px] font-bold text-blue-700 mt-1 flex items-center gap-0.5">
                          <QrcodeOutlined /> QR Pay
                        </span>
                      </div>
                    ) : (
                      <div className="border border-dashed border-slate-200 rounded-lg p-2 text-center text-[10px] text-slate-400 w-18 h-18 flex flex-col items-center justify-center flex-shrink-0">
                        <QrcodeOutlined className="text-base text-slate-300 mb-1" />
                        Chưa có QR
                      </div>
                    )}

                    <div className="text-right">
                      <div className="text-[11px] text-slate-400 mb-1 font-semibold uppercase tracking-wide">Tài Khoản Ngân Hàng</div>
                      <div className="font-bold text-slate-800 text-sm">
                        {selectedUser.bankNumber
                          ? `${selectedUser.bankName} · ${selectedUser.bankNumber}`
                          : "Chưa cập nhật tài khoản"}
                      </div>
                      <div className="text-[11px] text-slate-600 font-mono mt-0.5 font-bold">
                        {selectedUser.bankHolder || selectedUser.name.toUpperCase()}
                      </div>
                      {selectedUser.phone && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          SĐT: {selectedUser.phone}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3 Metric boxes */}
                {(() => {
                  const stats = getUserMonthStats(selectedUser.id);
                  return (
                    <div className="grid grid-cols-3 gap-2.5 mt-4">
                      {[
                        {
                          label: 'Lương Cứng (Fixed)',
                          value: formatVND(stats.fixedSalary || selectedUser.baseSalary),
                        },
                        {
                          label: `∑ Phát Sinh (${userJobs.length} Job)`,
                          value: `+${formatVND(stats.totalVariable)}`,
                        },
                        {
                          label: 'Tổng Thu Nhập T' + selectedMonth,
                          value: formatVND(stats.totalMonthIncome),
                        },
                      ].map((m, i) => (
                        <div
                          key={i}
                          className="rounded-lg p-2.5 text-center bg-slate-50 border border-slate-200"
                        >
                          <div className="text-[10px] font-medium text-slate-500 mb-1">{m.label}</div>
                          <div className="font-bold text-sm text-slate-800">{m.value}</div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Job List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CalendarOutlined style={{ color: '#00529b', fontSize: 15 }} />
                  <span className="font-black text-slate-800 text-sm">
                    Danh Sách Job Đã Chạy — Tháng {selectedMonth}/{selectedYear}
                  </span>
                </div>
                <span
                  className="text-xs font-bold px-2.5 py-1 rounded-full"
                  style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}
                >
                  {userJobs.length} sự kiện
                </span>
              </div>

              {loadingUserJobs ? (
                <div className="py-16 text-center bg-white rounded-2xl border border-slate-100">
                  <Spin tip="Đang tải lịch sử công việc..." />
                </div>
              ) : userJobs.length === 0 ? (
                <div className="py-14 text-center bg-white rounded-2xl border border-dashed border-slate-200">
                  <CalendarOutlined style={{ fontSize: 32, color: '#cbd5e1', marginBottom: 10 }} />
                  <div className="text-slate-400 text-sm">Không có Job nào trong tháng {selectedMonth}/{selectedYear}</div>
                </div>
              ) : (
                <div className="space-y-3">
                  {userJobs.map((job, jobIdx) => {
                    const myAssign = job.assignments.find((a) => a.userId === selectedUser.id);
                    const crewCount = job.assignments.length;
                    const pal = JOB_PALETTES[jobIdx % JOB_PALETTES.length];

                    return (
                      <div
                        key={job.id}
                        className="rounded-2xl overflow-hidden hover:shadow-md transition-all"
                        style={{
                          background: pal.bg,
                          borderLeft: `5px solid ${pal.borderL}`,
                          borderTop: `1px solid ${pal.divider}`,
                          borderRight: `1px solid ${pal.divider}`,
                          borderBottom: `1px solid ${pal.divider}`,
                        }}
                      >
                        <div className="p-4">
                          {/* Top row */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              {/* Job number */}
                              <div className="flex items-center gap-2 mb-1.5">
                                <span
                                  className="text-[10px] font-black px-2 py-0.5 rounded-full"
                                  style={{ background: pal.borderL, color: 'white' }}
                                >
                                  #{jobIdx + 1}
                                </span>
                                <span
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                  style={{ background: pal.dateBg, color: pal.dateText }}
                                >
                                  {job.status === 'COMPLETED' ? '✓ Nghiệm thu' : job.status}
                                </span>
                              </div>

                              <div className="font-black text-slate-800 text-sm leading-snug mb-2">
                                {job.title}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                <span
                                  className="font-semibold px-2 py-0.5 rounded-lg"
                                  style={{ background: pal.dateBg, color: pal.dateText }}
                                >
                                  📅 {dayjs(job.date).format('DD/MM/YYYY')}
                                </span>
                                {job.shiftTime && (
                                  <span className="text-slate-500">⏰ {job.shiftTime}</span>
                                )}
                                {job.location && (
                                  <span className="text-slate-500 truncate max-w-[180px]">📍 {job.location}</span>
                                )}
                              </div>
                            </div>

                            {/* Pay badge */}
                            <div
                              className="text-center px-3 py-2 rounded-xl flex-shrink-0"
                              style={{ background: pal.payBg, border: `1px solid ${pal.divider}` }}
                            >
                              <div className="text-[9px] font-semibold mb-0.5" style={{ color: pal.payText, opacity: 0.7 }}>
                                THÙ LAO
                              </div>
                              <div className="font-black text-sm leading-none" style={{ color: pal.payText }}>
                                +{formatVND(myAssign?.dailyPay || 0)}
                              </div>
                            </div>
                          </div>

                          {/* Footer row */}
                          <div
                            className="mt-3 pt-3 flex items-center justify-between"
                            style={{ borderTop: `1px dashed ${pal.divider}` }}
                          >
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-slate-500">Vai trò:</span>
                              <span
                                className="font-bold px-2 py-0.5 rounded-full text-[11px]"
                                style={{ background: pal.dateBg, color: pal.dateText, border: `1px solid ${pal.divider}` }}
                              >
                                {myAssign?.roleTitle || myAssign?.role}
                              </span>
                            </div>

                            <button
                              onClick={(e) => { e.stopPropagation(); handleOpenJobDetails(job); }}
                              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-all hover:shadow-sm active:scale-95"
                              style={{ background: pal.borderL, color: 'white' }}
                            >
                              <TeamOutlined style={{ fontSize: 11 }} />
                              <span>Ekip ({crewCount} người)</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* ══════════ MODAL: Chi tiết Job & Ekip ══════════ */}
      <Modal
        title={
          selectedJob && (
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #00529b, #0369a1)' }}
              >
                <CalendarOutlined style={{ fontSize: 18 }} />
              </div>
              <div>
                <div className="font-black text-slate-800 text-base leading-tight">{selectedJob.title}</div>
                <div className="text-xs text-slate-400 font-normal mt-0.5">
                  📅 {dayjs(selectedJob.date).format('DD/MM/YYYY')}
                  {selectedJob.shiftTime && ` · ⏰ ${selectedJob.shiftTime}`}
                </div>
              </div>
            </div>
          )
        }
        open={isJobModalVisible}
        onCancel={() => setIsJobModalVisible(false)}
        footer={
          <Button
            type="primary"
            onClick={() => setIsJobModalVisible(false)}
            style={{ background: '#00529b', borderColor: '#00529b' }}
          >
            Đóng
          </Button>
        }
        width={740}
      >
        {selectedJob && (
          <div className="space-y-5 py-1">
            {/* Job Info Summary */}
            <div
              className="rounded-2xl p-4"
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
            >
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-slate-400 mb-1">Chiến dịch / Dự án</div>
                  <div className="font-bold text-slate-700">{selectedJob.campaign?.name || 'Sự kiện thường quy UTH-TV'}</div>
                </div>
                <div>
                  <div className="text-slate-400 mb-1">Khung giờ tác nghiệp</div>
                  <div className="font-bold text-slate-700 flex items-center gap-1">
                    <ClockCircleOutlined className="text-slate-400" />
                    {selectedJob.shiftTime || 'Cả ngày'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 mb-1">Địa điểm</div>
                  <div className="font-bold text-slate-700 flex items-center gap-1">
                    <EnvironmentOutlined className="text-slate-400" />
                    {selectedJob.location || 'Khuôn viên UTH'}
                  </div>
                </div>
              </div>
              {selectedJob.description && (
                <div
                  className="mt-3 pt-3 text-xs text-slate-500 italic"
                  style={{ borderTop: '1px solid #e2e8f0' }}
                >
                  💬 {selectedJob.description}
                </div>
              )}
            </div>

            {/* Crew List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TeamOutlined style={{ color: '#00529b', fontSize: 15 }} />
                  <span className="font-black text-slate-800 text-sm">
                    Ekip Cùng Chạy ({selectedJob.assignments.length} thành viên)
                  </span>
                </div>
                <span className="text-xs font-bold" style={{ color: '#059669' }}>
                  Tổng quỹ: {formatVND(selectedJob.assignments.reduce((s, a) => s + a.dailyPay, 0))}
                </span>
              </div>

              <div className="space-y-2">
                {selectedJob.assignments.map((assignment, idx) => {
                  const assignedUser = assignment.user;
                  const isMe = assignedUser?.id === selectedUser?.id;
                  const pal = JOB_PALETTES[idx % JOB_PALETTES.length];

                  return (
                    <div
                      key={assignment.id}
                      className="rounded-xl p-3 flex items-center justify-between transition-all"
                      style={
                        isMe
                          ? { background: '#eff6ff', border: '1.5px solid #93c5fd' }
                          : { background: 'white', border: '1px solid #f1f5f9' }
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-xs flex-shrink-0">
                          {assignedUser?.name.split(' ').slice(-1)[0]?.[0] || '?'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                            {assignedUser?.name}
                            {isMe && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: '#1d4ed8', color: 'white' }}>
                                Bạn
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] mt-0.5 flex items-center gap-1.5">
                            <span className="text-slate-400">{getDeptLabel(assignedUser?.department)}</span>
                            <span style={{ color: '#94a3b8' }}>·</span>
                            <span
                              className="font-semibold"
                              style={{ color: pal.borderL }}
                            >
                              {assignment.roleTitle || assignment.role}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[9px] text-slate-400 mb-0.5">Thù lao</div>
                          <div className="font-black text-xs" style={{ color: '#059669' }}>
                            +{formatVND(assignment.dailyPay)}
                          </div>
                        </div>

                        {!isMe && assignedUser && (
                          <Tooltip title={`Xem hồ sơ ${assignedUser.name}`}>
                            <Button
                              size="small"
                              icon={<UserOutlined />}
                              onClick={() => {
                                const full = users.find((u) => u.id === assignedUser.id);
                                if (full) handleSwitchToMember(full);
                              }}
                              style={{ fontSize: 11, borderColor: '#e2e8f0', color: '#475569' }}
                            >
                              Hồ Sơ
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Equipment */}
            {selectedJob.deviceAssignments && selectedJob.deviceAssignments.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <VideoCameraOutlined style={{ color: '#d97706', fontSize: 15 }} />
                  <span className="font-black text-slate-800 text-sm">
                    Thiết Bị Điều Phối ({selectedJob.deviceAssignments.length} máy)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {selectedJob.deviceAssignments.map((da) => (
                    <div
                      key={da.id}
                      className="p-3 rounded-xl text-xs"
                      style={{ background: '#fffbeb', border: '1px solid #fde68a' }}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-800">📷 {da.device?.code}</span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={
                            da.device?.ownership === 'PERSONAL'
                              ? { background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }
                              : { background: '#ecfeff', color: '#0e7490', border: '1px solid #a5f3fc' }
                          }
                        >
                          {da.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
                        </span>
                      </div>
                      <div className="text-slate-600 truncate">{da.device?.name}</div>
                      <div className="text-slate-400 mt-0.5">
                        P/T: <span className="font-semibold text-slate-700">{da.operator?.name || '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ══════════ MODAL: Thêm Nhân Viên Mới ══════════ */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <PlusOutlined className="text-green-600" />
            <span>Thêm Nhân Viên Mới</span>
          </div>
        }
        open={isAddUserModalVisible}
        onOk={handleAddUser}
        onCancel={() => {
          setIsAddUserModalVisible(false);
          formAddUser.resetFields();
        }}
        okText="Thêm Nhân Viên"
        cancelText="Hủy"
        confirmLoading={isAddingUser}
        width={700}
      >
        <Form
          form={formAddUser}
          layout="vertical"
          className="mt-4"
        >
          <div className="grid grid-cols-2 gap-4">
            {/* Cột trái */}
            <div className="space-y-4">
              <Form.Item
                name="name"
                label="Họ và Tên"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
              >
                <Input placeholder="VD: Nguyễn Văn A" />
              </Form.Item>

              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { required: true, message: 'Vui lòng nhập email!' },
                  { type: 'email', message: 'Email không hợp lệ!' }
                ]}
              >
                <Input placeholder="VD: nguyenvana@uth.edu.vn" />
              </Form.Item>

              <Form.Item
                name="password"
                label="Mật khẩu"
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
              >
                <Input.Password placeholder="Mật khẩu đăng nhập" />
              </Form.Item>

              <Form.Item
                name="phone"
                label="Số Điện Thoại"
              >
                <Input placeholder="VD: 0901234567" />
              </Form.Item>
            </div>

            {/* Cột phải */}
            <div className="space-y-4">
              <Form.Item
                name="role"
                label="Vai Trò"
                rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
              >
                <Select
                  placeholder="Chọn vai trò"
                  options={[
                    { value: 'ADMIN', label: 'Ban Quản Lý (Admin)' },
                    { value: 'TEAM_LEAD', label: 'Trưởng Nhóm (Team Lead)' },
                    { value: 'EMPLOYEE', label: 'Nhân Viên / CTV' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="department"
                label="Khối Chuyên Môn"
                rules={[{ required: true, message: 'Vui lòng chọn khối!' }]}
              >
                <Select
                  placeholder="Chọn khối chuyên môn"
                  options={[
                    { value: 'CONTENT', label: 'Biên Tập / Content' },
                    { value: 'MC', label: 'Dẫn Chương Trình (MC)' },
                    { value: 'TECHNICAL', label: 'Kỹ Thuật / Quay Dựng' },
                    { value: 'LOGISTICS', label: 'Hậu Cần / Sản Xuất' },
                    { value: 'DESIGN', label: 'Thiết Kế Ấn Phẩm' },
                    { value: 'MANAGEMENT', label: 'Quản Lý' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="baseSalary"
                label="Lương Cứng (VNĐ)"
                initialValue={0}
              >
                <Input type="number" placeholder="VD: 1500000" />
              </Form.Item>
            </div>
          </div>

          {/* Thông tin ngân hàng - Full width */}
          <div className="border-t pt-4 mt-2">
            <div className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <BankOutlined className="text-blue-600" />
              Thông Tin Ngân Hàng (Tùy chọn)
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Form.Item
                name="bankName"
                label="Ngân Hàng"
              >
                <Input placeholder="VD: Vietcombank" />
              </Form.Item>

              <Form.Item
                name="bankNumber"
                label="Số Tài Khoản"
              >
                <Input placeholder="VD: 0123456789" />
              </Form.Item>

              <Form.Item
                name="bankHolder"
                label="Tên Chủ TK"
              >
                <Input placeholder="VD: NGUYEN VAN A" />
              </Form.Item>
            </div>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
