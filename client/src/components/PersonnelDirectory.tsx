import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Tag,
  Button,
  Modal,
  Drawer,
  Select,
  Input,
  Avatar,
  Badge,
  Spin,
  Tooltip,
  Segmented,
  Divider,
} from 'antd';
import {
  TeamOutlined,
  UserOutlined,
  CalendarOutlined,
  DollarOutlined,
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
  ArrowRightOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { User, Job, MatrixResponse } from '../types';
import { jobsApi } from '../services/api';

interface PersonnelDirectoryProps {
  users: User[];
  matrixData: MatrixResponse | null;
  onRefresh: () => void;
}

export const PersonnelDirectory: React.FC<PersonnelDirectoryProps> = ({
  users,
  matrixData,
  onRefresh,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(9);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Selected Employee for Details Drawer
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userJobs, setUserJobs] = useState<Job[]>([]);
  const [loadingUserJobs, setLoadingUserJobs] = useState<boolean>(false);

  // Selected Job for Crew Details Modal
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isJobModalVisible, setIsJobModalVisible] = useState<boolean>(false);

  // All jobs in the current month to compute quick stats for users
  const [monthJobs, setMonthJobs] = useState<Job[]>([]);

  useEffect(() => {
    // Load all jobs for the selected month to show quick job count and earnings per employee
    jobsApi.getJobs({ month: selectedMonth, year: selectedYear }).then((jobs) => {
      setMonthJobs(jobs);
    });
  }, [selectedMonth, selectedYear]);

  // Load jobs of the selected user whenever selectedUser or month changes
  useEffect(() => {
    if (selectedUser) {
      setLoadingUserJobs(true);
      jobsApi
        .getJobs({
          month: selectedMonth,
          year: selectedYear,
          userId: selectedUser.id,
        })
        .then((jobs) => {
          setUserJobs(jobs);
        })
        .finally(() => {
          setLoadingUserJobs(false);
        });
    }
  }, [selectedUser, selectedMonth, selectedYear]);

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const getRoleTag = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return <Tag color="error">Ban Quản Lý (Admin)</Tag>;
      case 'TEAM_LEAD':
        return <Tag color="processing">Trưởng Nhóm (Lead)</Tag>;
      default:
        return <Tag color="success">Thành Viên (CTV)</Tag>;
    }
  };

  const getDepartmentColor = (dept?: string) => {
    switch (dept) {
      case 'CONTENT':
        return 'from-amber-500 to-orange-500';
      case 'MC':
        return 'from-pink-500 to-rose-500';
      case 'TECHNICAL':
        return 'from-blue-600 to-indigo-600';
      case 'LOGISTICS':
        return 'from-emerald-500 to-teal-600';
      case 'DESIGN':
        return 'from-purple-500 to-violet-600';
      default:
        return 'from-slate-600 to-slate-700';
    }
  };

  // Filter users list
  const filteredUsers = users.filter((u) => {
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

  // Calculate quick stats for a given user from monthJobs & matrixData
  const getUserMonthStats = (userId: string) => {
    // Count jobs where user is assigned
    const userJobCount = monthJobs.filter((j) =>
      j.assignments.some((a) => a.userId === userId)
    ).length;

    // Sum dailyPay from jobs
    let totalVariable = 0;
    monthJobs.forEach((j) => {
      j.assignments.forEach((a) => {
        if (a.userId === userId && a.status === 'APPROVED') {
          totalVariable += a.dailyPay;
        }
      });
    });

    // Check fixed salary in matrix
    const matrixRow = matrixData?.rows.find((r) => r.userId === userId);
    const fixedSalary = matrixRow ? matrixRow.fixedSalary : 0;
    const directPayout = matrixRow ? matrixRow.totalDirectPayout : 0;
    const totalMonthIncome = fixedSalary + totalVariable + directPayout;

    return {
      userJobCount,
      totalVariable,
      fixedSalary,
      directPayout,
      totalMonthIncome,
    };
  };

  // Open Job Details Modal
  const handleOpenJobDetails = (job: Job) => {
    setSelectedJob(job);
    setIsJobModalVisible(true);
  };

  // When clicking a crew member in the Job detail modal, switch directly to their profile!
  const handleSwitchToMember = (memberUser: User) => {
    setSelectedUser(memberUser);
    setIsJobModalVisible(false);
  };

  // Columns for Table View mode
  const tableColumns = [
    {
      title: 'Nhân Sự',
      key: 'name',
      render: (_: any, record: User) => {
        const stats = getUserMonthStats(record.id);
        return (
          <div
            className="flex items-center space-x-3 cursor-pointer py-1"
            onClick={() => setSelectedUser(record)}
          >
            <div
              className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getDepartmentColor(
                record.department
              )} text-white flex items-center justify-center font-bold text-sm shadow-sm`}
            >
              {record.name.charAt(0)}
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm hover:text-blue-600 transition-colors">
                {record.name}
              </div>
              <div className="text-xs text-slate-500">
                {record.department} • {record.email}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Vai Trò',
      dataIndex: 'role',
      key: 'role',
      width: 140,
      render: (role: string) => getRoleTag(role),
    },
    {
      title: 'Số Tài Khoản Ngân Hàng',
      key: 'bank',
      width: 180,
      render: (_: any, record: User) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-700">
            {record.bankName || 'Ngân hàng'}
          </div>
          <div className="text-slate-500 font-mono">
            {record.bankNumber || 'Chưa cập nhật'}
          </div>
        </div>
      ),
    },
    {
      title: 'Lương Cứng',
      dataIndex: 'baseSalary',
      key: 'baseSalary',
      width: 130,
      align: 'right' as const,
      render: (_: any, record: User) => {
        const stats = getUserMonthStats(record.id);
        return (
          <span className="font-semibold text-xs text-indigo-700">
            {formatVND(stats.fixedSalary || record.baseSalary)}
          </span>
        );
      },
    },
    {
      title: `Số Job (T${selectedMonth})`,
      key: 'jobCount',
      width: 120,
      align: 'center' as const,
      render: (_: any, record: User) => {
        const stats = getUserMonthStats(record.id);
        return (
          <Badge
            count={stats.userJobCount}
            showZero
            style={{
              backgroundColor: stats.userJobCount > 0 ? '#10b981' : '#cbd5e1',
              fontWeight: 'bold',
            }}
          />
        );
      },
    },
    {
      title: `Thù Lao Phát Sinh (T${selectedMonth})`,
      key: 'variablePay',
      width: 170,
      align: 'right' as const,
      render: (_: any, record: User) => {
        const stats = getUserMonthStats(record.id);
        return (
          <span className="font-bold text-xs text-emerald-700">
            +{formatVND(stats.totalVariable)}
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'action',
      width: 130,
      align: 'center' as const,
      render: (_: any, record: User) => (
        <Button
          type="primary"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedUser(record)}
          className="bg-blue-600 text-xs"
        >
          Xem Jobs
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Banner & Header */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
                <TeamOutlined className="text-xl" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800 m-0">
                  Hồ Sơ Nhân Sự & Lịch Sử Tham Gia Job
                </h2>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Theo dõi danh mục toàn bộ thành viên, tra cứu chi tiết các Job theo tháng và xem đầy đủ ekip cùng chạy trong từng sự kiện.
                </p>
              </div>
            </div>
          </div>

          {/* Controls: Month Select & View Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-600">
              <CalendarOutlined className="text-blue-600" />
              <span>Kỳ thống kê:</span>
              <Select
                value={`${selectedMonth}-${selectedYear}`}
                onChange={(val) => {
                  const [m, y] = val.split('-').map(Number);
                  setSelectedMonth(m);
                  setSelectedYear(y);
                }}
                className="w-36"
                size="small"
                options={[
                  { value: '9-2026', label: 'Tháng 09/2026' },
                  { value: '10-2026', label: 'Tháng 10/2026' },
                  { value: '8-2026', label: 'Tháng 08/2026' },
                ]}
              />
            </div>

            <Segmented
              value={viewMode}
              onChange={(val) => setViewMode(val as 'grid' | 'table')}
              options={[
                { value: 'grid', icon: <AppstoreOutlined />, label: 'Dạng Thẻ' },
                { value: 'table', icon: <UnorderedListOutlined />, label: 'Dạng Bảng' },
              ]}
              size="middle"
            />
          </div>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={filterDepartment}
              onChange={setFilterDepartment}
              size="small"
              className="w-44"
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
              size="small"
              className="w-36"
              options={[
                { value: 'ALL', label: 'Tất cả vai trò' },
                { value: 'ADMIN', label: 'Ban Quản Lý' },
                { value: 'TEAM_LEAD', label: 'Trưởng Nhóm' },
                { value: 'EMPLOYEE', label: 'Thành viên / CTV' },
              ]}
            />
          </div>

          <div className="w-72">
            <Input
              placeholder="Tìm theo tên, email, SĐT, số TK..."
              prefix={<SearchOutlined className="text-slate-400 text-xs" />}
              size="small"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
        </div>
      </div>

      {/* Main Content: Grid or Table */}
      {viewMode === 'table' ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          <Table
            dataSource={filteredUsers}
            columns={tableColumns}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            size="middle"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map((user) => {
            const stats = getUserMonthStats(user.id);
            return (
              <div
                key={user.id}
                onClick={() => setSelectedUser(user)}
                className="bg-white rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all duration-200 cursor-pointer p-4 flex flex-col justify-between group"
              >
                <div>
                  {/* Top user row */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div
                        className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${getDepartmentColor(
                          user.department
                        )} text-white flex items-center justify-center font-bold text-lg shadow-sm`}
                      >
                        {user.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800 text-sm group-hover:text-blue-600 transition-colors m-0">
                          {user.name}
                        </h3>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {user.department}
                        </div>
                      </div>
                    </div>
                    {getRoleTag(user.role)}
                  </div>

                  {/* Contact & Banking preview */}
                  <div className="mt-3.5 space-y-1 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-1.5 truncate">
                      <MailOutlined className="text-slate-400 text-[11px]" />
                      <span className="truncate">{user.email}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <PhoneOutlined className="text-slate-400 text-[11px]" />
                        <span>{user.phone || 'Chưa có SĐT'}</span>
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-600 font-mono">
                        <BankOutlined className="text-blue-500" />
                        <span>{user.bankName}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom stats in selected month */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-emerald-50/60 p-2 rounded-lg border border-emerald-100">
                      <div className="text-[10px] text-emerald-700 font-semibold uppercase">
                        Job Tháng {selectedMonth}
                      </div>
                      <div className="text-sm font-black text-emerald-800 mt-0.5">
                        {stats.userJobCount} sự kiện
                      </div>
                    </div>
                    <div className="bg-blue-50/60 p-2 rounded-lg border border-blue-100">
                      <div className="text-[10px] text-blue-700 font-semibold uppercase">
                        Thù lao phát sinh
                      </div>
                      <div className="text-sm font-black text-blue-900 mt-0.5">
                        +{formatVND(stats.totalVariable)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-blue-600 font-semibold group-hover:translate-x-0.5 transition-transform">
                    <span>Xem các Job đã tham gia</span>
                    <ArrowRightOutlined />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DRAWER: Chi tiết nhân sự & các Job người đó tham gia theo tháng */}
      <Drawer
        title={
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getDepartmentColor(
                selectedUser?.department
              )} text-white flex items-center justify-center font-bold text-sm shadow-sm`}
            >
              {selectedUser?.name.charAt(0) || 'U'}
            </div>
            <div>
              <div className="text-base font-bold text-slate-800">
                {selectedUser?.name}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                {selectedUser?.department} • {selectedUser?.email}
              </div>
            </div>
          </div>
        }
        placement="right"
        width={680}
        onClose={() => setSelectedUser(null)}
        open={Boolean(selectedUser)}
      >
        {selectedUser && (
          <div className="space-y-5">
            {/* Employee Profile Header & Monthly Selector */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">Kỳ chấm công:</div>
                  <Select
                    value={`${selectedMonth}-${selectedYear}`}
                    onChange={(val) => {
                      const [m, y] = val.split('-').map(Number);
                      setSelectedMonth(m);
                      setSelectedYear(y);
                    }}
                    className="w-40 font-semibold mt-1"
                    options={[
                      { value: '9-2026', label: 'Tháng 09/2026' },
                      { value: '10-2026', label: 'Tháng 10/2026' },
                      { value: '8-2026', label: 'Tháng 08/2026' },
                    ]}
                  />
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-500">Tài khoản ngân hàng:</div>
                  <div className="font-bold text-xs text-slate-800 mt-0.5">
                    {selectedUser.bankNumber
                      ? `${selectedUser.bankName} - ${selectedUser.bankNumber}`
                      : 'Chưa cập nhật tài khoản'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Chủ TK: {selectedUser.bankHolder || selectedUser.name.toUpperCase()}
                  </div>
                </div>
              </div>

              {/* 3 Metrics Cards for this Month */}
              {(() => {
                const stats = getUserMonthStats(selectedUser.id);
                return (
                  <div className="grid grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-slate-200">
                    <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center">
                      <div className="text-[10px] text-slate-500 font-semibold uppercase">
                        Lương Cứng (Fixed)
                      </div>
                      <div className="text-sm font-bold text-indigo-700 mt-0.5">
                        {formatVND(stats.fixedSalary || selectedUser.baseSalary)}
                      </div>
                    </div>

                    <div className="bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200 text-center">
                      <div className="text-[10px] text-emerald-700 font-semibold uppercase">
                        ∑ Phát Sinh ({userJobs.length} Job)
                      </div>
                      <div className="text-sm font-black text-emerald-800 mt-0.5">
                        +{formatVND(stats.totalVariable)}
                      </div>
                    </div>

                    <div className="bg-blue-50/70 p-2.5 rounded-lg border border-blue-200 text-center">
                      <div className="text-[10px] text-blue-700 font-semibold uppercase">
                        Tổng Thu Nhập Tháng
                      </div>
                      <div className="text-sm font-black text-blue-900 mt-0.5">
                        {formatVND(stats.totalMonthIncome)}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Section: List of Jobs Participated */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-slate-800 m-0 flex items-center gap-1.5">
                  <CalendarOutlined className="text-blue-600" />
                  Danh Sách Job Đã Chạy Trong Tháng {selectedMonth}/{selectedYear}
                </h4>
                <Tag color="blue">{userJobs.length} sự kiện</Tag>
              </div>

              {loadingUserJobs ? (
                <div className="py-12 text-center">
                  <Spin tip="Đang tải lịch sử công việc..." />
                </div>
              ) : userJobs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Nhân sự này không tham gia Job nào trong tháng {selectedMonth}/{selectedYear}.
                </div>
              ) : (
                <div className="space-y-3">
                  {userJobs.map((job) => {
                    // Find assignment of selectedUser in this job
                    const myAssign = job.assignments.find(
                      (a) => a.userId === selectedUser.id
                    );
                    const crewCount = job.assignments.length;

                    return (
                      <div
                        key={job.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-800 text-sm">
                                {job.title}
                              </span>
                              <Tag color={job.status === 'COMPLETED' ? 'green' : 'blue'}>
                                {job.status === 'COMPLETED' ? 'Nghiệm thu' : job.status}
                              </Tag>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                              <span className="font-medium text-slate-700">
                                📅 {dayjs(job.date).format('DD/MM/YYYY')}
                              </span>
                              {job.shiftTime && (
                                <span>⏰ {job.shiftTime}</span>
                              )}
                              {job.location && (
                                <span>📍 {job.location}</span>
                              )}
                            </div>
                          </div>

                          {/* Daily pay for this person in this job */}
                          <div className="text-right">
                            <div className="text-[10px] text-slate-400">Thù lao Job:</div>
                            <span className="font-black text-emerald-700 text-sm bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                              +{formatVND(myAssign?.dailyPay || 0)}
                            </span>
                          </div>
                        </div>

                        {/* Role in this job */}
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div>
                            <span className="text-slate-500">Vai trò: </span>
                            <Tag color="cyan" className="font-semibold text-xs">
                              {myAssign?.roleTitle || myAssign?.role}
                            </Tag>
                          </div>

                          {/* LINK TO SEE WHO ELSE WORKED ON THIS JOB! */}
                          <Button
                            type="link"
                            size="small"
                            icon={<TeamOutlined />}
                            onClick={() => handleOpenJobDetails(job)}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-800 p-0 flex items-center gap-1"
                          >
                            <span>Xem Ekip chạy Job này ({crewCount} người)</span>
                            <RightOutlined className="text-[10px]" />
                          </Button>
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

      {/* MODAL: Chi tiết Job & Danh Sách Ekip Cùng Chạy (Những ai chạy job này) */}
      <Modal
        title={
          <div className="flex items-center space-x-2">
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <CalendarOutlined />
            </span>
            <div>
              <div className="font-bold text-base text-slate-800">
                Chi Tiết Job: {selectedJob?.title}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                Ngày tác nghiệp: {selectedJob ? dayjs(selectedJob.date).format('DD/MM/YYYY') : ''}
              </div>
            </div>
          </div>
        }
        open={isJobModalVisible}
        onCancel={() => setIsJobModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setIsJobModalVisible(false)}>
            Đóng
          </Button>,
        ]}
        width={720}
      >
        {selectedJob && (
          <div className="space-y-4 py-1">
            {/* Job Summary Banner */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400">Chiến dịch / Dự án:</span>
                  <div className="font-semibold text-slate-700 mt-0.5">
                    {selectedJob.campaign?.name || 'Sự kiện thường quy UTH-TV'}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400">Khung giờ tác nghiệp:</span>
                  <div className="font-semibold text-slate-700 mt-0.5 flex items-center gap-1">
                    <ClockCircleOutlined className="text-slate-400" />
                    <span>{selectedJob.shiftTime || 'Cả ngày'}</span>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400">Địa điểm thực hiện:</span>
                  <div className="font-semibold text-slate-700 mt-0.5 flex items-center gap-1">
                    <EnvironmentOutlined className="text-slate-400" />
                    <span>{selectedJob.location || 'Khuôn viên UTH'}</span>
                  </div>
                </div>
              </div>

              {selectedJob.description && (
                <div className="mt-2.5 pt-2 border-t border-slate-200/60 text-xs text-slate-600 italic">
                  Ghi chú: {selectedJob.description}
                </div>
              )}
            </div>

            {/* CREW MEMBERS: NHỮNG AI CHẠY JOB ĐÓ */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-slate-800 m-0 flex items-center gap-1.5">
                  <TeamOutlined className="text-blue-600" />
                  Ekip Cùng Chạy Job Này ({selectedJob.assignments.length} thành viên)
                </h4>
                <span className="text-xs font-semibold text-emerald-700">
                  Tổng quỹ thù lao Job: {formatVND(selectedJob.assignments.reduce((sum, a) => sum + a.dailyPay, 0))}
                </span>
              </div>

              <div className="space-y-2">
                {selectedJob.assignments.map((assignment) => {
                  const assignedUser = assignment.user;
                  const isCurrentSelected = assignedUser?.id === selectedUser?.id;

                  return (
                    <div
                      key={assignment.id}
                      className={`p-3 rounded-lg border transition-all flex items-center justify-between ${
                        isCurrentSelected
                          ? 'bg-blue-50/80 border-blue-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-9 h-9 rounded-full bg-gradient-to-tr ${getDepartmentColor(
                            assignedUser?.department
                          )} text-white flex items-center justify-center font-bold text-xs shadow-sm`}
                        >
                          {assignedUser?.name.charAt(0)}
                        </div>

                        <div>
                          <div className="font-bold text-slate-800 text-xs flex items-center gap-2">
                            <span>{assignedUser?.name}</span>
                            {isCurrentSelected && (
                              <Tag color="blue" className="text-[10px] m-0">Đang xem</Tag>
                            )}
                            <Tag color="default" className="text-[10px] m-0">
                              {assignedUser?.department}
                            </Tag>
                          </div>
                          <div className="text-[11px] text-blue-600 font-medium mt-0.5">
                            Nhiệm vụ: <span className="font-semibold">{assignment.roleTitle || assignment.role}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="text-right">
                          <div className="text-[10px] text-slate-400">Thù lao nhận:</div>
                          <span className="font-black text-xs text-emerald-700">
                            +{formatVND(assignment.dailyPay)}
                          </span>
                        </div>

                        {/* Interactive link to jump to this member's profile! */}
                        {!isCurrentSelected && assignedUser && (
                          <Tooltip title={`Xem hồ sơ và các Job khác của ${assignedUser.name}`}>
                            <Button
                              type="default"
                              size="small"
                              icon={<UserOutlined />}
                              onClick={() => {
                                const fullUser = users.find((u) => u.id === assignedUser.id);
                                if (fullUser) {
                                  handleSwitchToMember(fullUser);
                                }
                              }}
                              className="text-xs text-slate-600 hover:text-blue-600"
                            >
                              Xem Hồ Sơ
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* EQUIPMENT USED IN THIS JOB */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-slate-800 m-0 flex items-center gap-1.5">
                  <VideoCameraOutlined className="text-amber-600" />
                  Thiết Bị Sản Xuất Media Điều Phối ({selectedJob.deviceAssignments?.length || 0} máy)
                </h4>
              </div>

              {selectedJob.deviceAssignments && selectedJob.deviceAssignments.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedJob.deviceAssignments.map((da) => (
                    <div
                      key={da.id}
                      className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/50 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">
                          📷 [{da.device?.code}] {da.device?.name}
                        </span>
                        <Tag
                          color={da.device?.ownership === 'PERSONAL' ? 'orange' : 'cyan'}
                          className="text-[9px] m-0"
                        >
                          {da.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
                        </Tag>
                      </div>
                      <div className="text-slate-600 mt-1">
                        Người phụ trách: <span className="font-semibold text-slate-800">{da.operator?.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic p-2 bg-slate-50 rounded-lg">
                  Không phân công thiết bị media trong Job này.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
