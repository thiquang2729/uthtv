import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Input,
  Avatar,
  Progress,
  Modal,
  Tooltip,
  Row,
  Col,
  Statistic,
  Empty,
  Alert,
} from 'antd';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { Badge, mapColorToBadgeVariant } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  TrophyOutlined,
  CrownOutlined,
  FireOutlined,
  StarOutlined,
  VideoCameraOutlined,
  EditOutlined,
  AudioOutlined,
  FormatPainterOutlined,
  ToolOutlined,
  UserOutlined,
  CalendarOutlined,
  DollarOutlined,
  SearchOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  RiseOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  ThunderboltOutlined,
  LaptopOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { User, Job, Specialization, JobAssignment, DeviceAssignment } from '../../models/entities';
import { jobsApi, authApi, checkUserUsesPersonalDevice } from '../../controllers';
import { useCatalogs } from '../../hooks';

interface SpecializationLeaderboardViewProps {
  currentUser: User | null;
  users?: User[];
}

export interface SpecLeaderboardRow {
  userId: string;
  user?: User;
  name: string;
  email: string;
  avatarUrl?: string;
  department: string;
  specCode: string;
  specName: string;
  completedJobs: number;
  totalJobs: number;
  pendingJobs: number;
  rejectedJobs: number;
  completionRate: number;
  totalEarnings: number;
  personalDeviceCount: number;
  honorTitle: string;
  honorBadgeColor: string;
  jobsList: Array<{
    jobId: string;
    jobTitle: string;
    jobDate: string;
    shiftTime?: string;
    location?: string;
    level?: string;
    role: string;
    roleTitle?: string;
    status: string;
    dailyPay: number;
    hasPersonalDevice: boolean;
  }>;
}

// Danh mục 3 khối chuyên môn chính và cấu hình hiển thị
const SPEC_CONFIG: Record<
  string,
  {
    name: string;
    icon: React.ReactNode;
    color: string;
    gradient: string;
    titleMvp: string;
  }
> = {
  TECHNICAL: {
    name: 'Khối Kỹ Thuật (Quay Dựng & Thiết Kế)',
    icon: <VideoCameraOutlined />,
    color: '#0284c7', // Sky blue
    gradient: 'from-sky-500 to-blue-600',
    titleMvp: 'Thủ Lĩnh Kỹ Thuật & Đồ Họa',
  },
  CONTENT: {
    name: 'Khối Biên Tập (Content & MC)',
    icon: <EditOutlined />,
    color: '#8b5cf6', // Violet
    gradient: 'from-purple-500 to-indigo-600',
    titleMvp: 'Bậc Thầy Biên Tập & MC',
  },
  LOGISTICS: {
    name: 'Khối Hậu Cần (Sản Xuất & Đạo Cụ)',
    icon: <ToolOutlined />,
    color: '#10b981', // Emerald
    gradient: 'from-emerald-500 to-teal-600',
    titleMvp: 'Trụ Cột Hậu Cần Vững Vàng',
  },
  OTHER: {
    name: 'Khối Khác',
    icon: <StarOutlined />,
    color: '#64748b', // Slate
    gradient: 'from-slate-500 to-slate-700',
    titleMvp: 'Chiến Thần Đa Nhiệm',
  },
};

export const normalizeSpecCode = (role?: string): string => {
  if (!role) return 'OTHER';
  const upper = role.trim().toUpperCase();

  // 1. Khối Biên Tập (Bao gồm Biên tập, Content, Kịch bản và Dẫn chương trình / MC)
  if (
    upper === 'CONTENT' ||
    upper === 'MC' ||
    upper.includes('BIÊN TẬP') ||
    upper.includes('BIEN TAP') ||
    upper.includes('NỘI DUNG') ||
    upper.includes('NOI DUNG') ||
    upper.includes('KỊCH BẢN') ||
    upper.includes('KICH BAN') ||
    upper.includes('DẪN') ||
    upper.includes('DAN') ||
    upper.includes('HOST') ||
    upper.includes('MC')
  ) {
    return 'CONTENT';
  }

  // 2. Khối Kỹ Thuật (Bao gồm Kỹ thuật, Quay, Dựng phim và Thiết kế ấn phẩm / Đồ họa)
  if (
    upper === 'TECHNICAL' ||
    upper === 'DESIGN' ||
    upper.includes('QUAY') ||
    upper.includes('DỰNG') ||
    upper.includes('QUAY DUNG') ||
    upper.includes('DUNG CLIP') ||
    upper.includes('DUNG VIDEO') ||
    upper.includes('DUNG PHIM') ||
    upper.includes('KỸ THUẬT') ||
    upper.includes('KY THUAT') ||
    upper.includes('CAMERA') ||
    upper.includes('THIẾT KẾ') ||
    upper.includes('THIET KE') ||
    upper.includes('ĐỒ HỌA') ||
    upper.includes('DO HOA') ||
    upper.includes('POSTER') ||
    upper.includes('BANNER')
  ) {
    return 'TECHNICAL';
  }

  // 3. Khối Hậu Cần (Bao gồm Hậu cần, Sản xuất, Đạo cụ, Hiện trường)
  if (
    upper === 'LOGISTICS' ||
    upper.includes('HẬU CẦN') ||
    upper.includes('HAU CAN') ||
    upper.includes('SẢN XUẤT') ||
    upper.includes('SAN XUAT') ||
    upper.includes('ĐẠO CỤ') ||
    upper.includes('DAO CU')
  ) {
    return 'LOGISTICS';
  }

  return 'OTHER';
};

export const getHonorTitle = (
  rank: number,
  specCode: string,
  completedJobs: number,
  completionRate: number
): { title: string; color: string } => {
  const spec = SPEC_CONFIG[specCode] || SPEC_CONFIG.OTHER;
  if (rank === 1 && completedJobs > 0) {
    return { title: spec.titleMvp, color: 'gold' };
  }
  if (rank === 2 && completedJobs > 0) {
    return { title: 'Á Quân Năng Nổ', color: 'cyan' };
  }
  if (rank === 3 && completedJobs > 0) {
    return { title: 'Top 3 Bền Bỉ', color: 'blue' };
  }
  if (completedJobs >= 10) {
    return { title: 'Chiến Thần Tác Nghiệp', color: 'volcano' };
  }
  if (completionRate === 100 && completedJobs >= 3) {
    return { title: 'Hiệu Suất Tuyệt Đối 100%', color: 'green' };
  }
  if (completedJobs >= 5) {
    return { title: 'Thành Viên Tích Cực', color: 'purple' };
  }
  if (completedJobs > 0) {
    return { title: 'Cộng Tác Nhiệt Huyết', color: 'default' };
  }
  return { title: 'Thành Viên Dự Bị', color: 'default' };
};

export const SpecializationLeaderboardView: React.FC<SpecializationLeaderboardViewProps> = ({
  currentUser,
  users: propUsers,
}) => {
  const isEmployee = currentUser?.role === 'EMPLOYEE';
  const { specializations: catalogSpecs } = useCatalogs();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [usersList, setUsersList] = useState<User[]>(propUsers || []);
  const [loading, setLoading] = useState<boolean>(true);

  // Bộ lọc
  const [selectedSpec, setSelectedSpec] = useState<string>('ALL');
  const [timeRangeType, setTimeRangeType] = useState<'MONTH' | 'YEAR' | 'ALL'>('MONTH');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [sortMetric, setSortMetric] = useState<'COMPLETED_JOBS' | 'TOTAL_JOBS' | 'COMPLETION_RATE' | 'EARNINGS'>('COMPLETED_JOBS');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'TABLE' | 'PODIUM'>('TABLE');

  // Modal chi tiết lịch sử Job của cá nhân
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [selectedDetail, setSelectedDetail] = useState<SpecLeaderboardRow | null>(null);

  useEffect(() => {
    if (isEmployee && sortMetric === 'EARNINGS') {
      setSortMetric('COMPLETED_JOBS');
    }
  }, [isEmployee, sortMetric]);

  // Tải dữ liệu Job
  const loadData = async () => {
    setLoading(true);
    try {
      // Tải song song danh sách Jobs và danh sách Users (nếu chưa có)
      const [fetchedJobs, fetchedUsers] = await Promise.all([
        jobsApi.getJobs({}), // Tải tất cả Job để hỗ trợ lọc tháng/năm/toàn thời gian mượt mà
        propUsers && propUsers.length > 0 ? Promise.resolve(propUsers) : authApi.getUsers().catch(() => []),
      ]);
      setJobs(fetchedJobs || []);
      if (fetchedUsers && fetchedUsers.length > 0) {
        setUsersList(fetchedUsers);
      }
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu bảng xếp hạng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (propUsers && propUsers.length > 0) {
      setUsersList(propUsers);
    }
  }, [propUsers]);

  // Map users theo id để tra cứu nhanh thông tin
  const usersMap = useMemo(() => {
    const map = new Map<string, User>();
    usersList.forEach((u) => {
      map.set(u.id, u);
    });
    return map;
  }, [usersList]);

  // Lọc Job theo khoảng thời gian đã chọn
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (!job.date) return false;
      const jobDate = dayjs(job.date);
      if (!jobDate.isValid()) return false;

      if (timeRangeType === 'MONTH') {
        return jobDate.month() + 1 === selectedMonth && jobDate.year() === selectedYear;
      }
      if (timeRangeType === 'YEAR') {
        return jobDate.year() === selectedYear;
      }
      // 'ALL': Toàn thời gian
      return true;
    });
  }, [jobs, timeRangeType, selectedMonth, selectedYear]);

  // Tổng hợp dữ liệu xếp hạng theo từng chuyên môn
  // Cấu trúc map: `${userId}__${specCode}` -> SpecLeaderboardRow
  const aggregatedStats = useMemo(() => {
    const map = new Map<string, SpecLeaderboardRow>();

    filteredJobs.forEach((job) => {
      const jobDevices = job.deviceAssignments || [];

      (job.assignments || []).forEach((assignment) => {
        if (!assignment || !assignment.userId || assignment.isActive === false) return;

        const specCode = normalizeSpecCode(assignment.role);
        const key = `${assignment.userId}__${specCode}`;

        const existing = map.get(key);
        const userObj = assignment.user || usersMap.get(assignment.userId);
        const name = userObj?.name || 'Thành viên';
        const email = userObj?.email || '';
        const department = userObj?.department || '';
        const avatarUrl = userObj?.avatarUrl;

        const isApproved = assignment.status === 'APPROVED';
        const isPending = assignment.status === 'PENDING';
        const isRejected = assignment.status === 'REJECTED';

        const hasPersonalDevice = checkUserUsesPersonalDevice(assignment.userId, jobDevices);
        const pay = isApproved ? (Number(assignment.dailyPay) || 0) : 0;

        const jobEntry = {
          jobId: job.id,
          jobTitle: job.title,
          jobDate: job.date,
          shiftTime: job.shiftTime,
          location: job.location,
          level: job.level,
          role: assignment.role,
          roleTitle: assignment.roleTitle,
          status: assignment.status,
          dailyPay: Number(assignment.dailyPay) || 0,
          hasPersonalDevice,
        };

        if (!existing) {
          map.set(key, {
            userId: assignment.userId,
            user: userObj,
            name,
            email,
            avatarUrl,
            department,
            specCode,
            specName: SPEC_CONFIG[specCode]?.name || specCode,
            completedJobs: isApproved ? 1 : 0,
            pendingJobs: isPending ? 1 : 0,
            rejectedJobs: isRejected ? 1 : 0,
            totalJobs: isRejected ? 0 : 1,
            completionRate: isApproved ? 100 : 0,
            totalEarnings: pay,
            personalDeviceCount: isApproved && hasPersonalDevice ? 1 : 0,
            honorTitle: '',
            honorBadgeColor: 'default',
            jobsList: [jobEntry],
          });
        } else {
          if (isApproved) {
            existing.completedJobs += 1;
            existing.totalEarnings += pay;
            if (hasPersonalDevice) {
              existing.personalDeviceCount += 1;
            }
          } else if (isPending) {
            existing.pendingJobs += 1;
          } else if (isRejected) {
            existing.rejectedJobs += 1;
          }

          if (!isRejected) {
            existing.totalJobs += 1;
          }
          existing.completionRate =
            existing.totalJobs > 0
              ? Math.round((existing.completedJobs / existing.totalJobs) * 100)
              : 0;
          existing.jobsList.push(jobEntry);
        }
      });
    });

    return Array.from(map.values());
  }, [filteredJobs, usersMap]);

  // Lọc theo Chuyên môn & Từ khóa tìm kiếm & Sắp xếp
  const displayedRows = useMemo(() => {
    let rows = aggregatedStats;

    // Lọc theo Chuyên môn đã chọn
    if (selectedSpec !== 'ALL') {
      rows = rows.filter((r) => r.specCode === selectedSpec);
    }

    // Lọc theo tìm kiếm tên hoặc email
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q)
      );
    }

    // Sắp xếp theo tiêu chí đã chọn
    rows.sort((a, b) => {
      if (sortMetric === 'COMPLETED_JOBS') {
        if (b.completedJobs !== a.completedJobs) {
          return b.completedJobs - a.completedJobs;
        }
        return b.completionRate - a.completionRate;
      }
      if (sortMetric === 'TOTAL_JOBS') {
        if (b.totalJobs !== a.totalJobs) {
          return b.totalJobs - a.totalJobs;
        }
        return b.completedJobs - a.completedJobs;
      }
      if (sortMetric === 'COMPLETION_RATE') {
        if (b.completionRate !== a.completionRate) {
          return b.completionRate - a.completionRate;
        }
        return b.completedJobs - a.completedJobs;
      }
      if (sortMetric === 'EARNINGS') {
        return b.totalEarnings - a.totalEarnings;
      }
      return 0;
    });

    // Gán danh hiệu danh dự theo thứ hạng
    return rows.map((row, index) => {
      const rank = index + 1;
      const honor = getHonorTitle(rank, row.specCode, row.completedJobs, row.completionRate);
      return {
        ...row,
        honorTitle: honor.title,
        honorBadgeColor: honor.color,
      };
    });
  }, [aggregatedStats, selectedSpec, searchQuery, sortMetric]);

  // Tìm MVP (Hạng 1) của từng khối chuyên môn chính để hiển thị Spotlight Card
  const departmentMvps = useMemo(() => {
    const specs = ['TECHNICAL', 'CONTENT', 'LOGISTICS'];
    const result: Record<string, SpecLeaderboardRow | null> = {};

    specs.forEach((specKey) => {
      const rowsForSpec = aggregatedStats
        .filter((r) => r.specCode === specKey && r.completedJobs > 0)
        .sort((a, b) => b.completedJobs - a.completedJobs || b.completionRate - a.completionRate);

      if (rowsForSpec.length > 0) {
        const top = rowsForSpec[0];
        result[specKey] = {
          ...top,
          honorTitle: SPEC_CONFIG[specKey]?.titleMvp || 'Quán Quân Tác Nghiệp',
          honorBadgeColor: 'gold',
        };
      } else {
        result[specKey] = null;
      }
    });

    return result;
  }, [aggregatedStats]);

  // Danh sách Top 3 Podium cho chuyên môn hiện tại (hoặc tổng thể)
  const podiumTop3 = useMemo(() => {
    return displayedRows.slice(0, 3);
  }, [displayedRows]);

  // Cấu hình cột bảng xếp hạng
  const columns = useMemo(() => {
    const baseCols: any[] = [
      {
        title: 'Hạng',
        key: 'rank',
        width: 75,
        align: 'center' as const,
        render: (_: any, __: any, index: number) => {
          const rank = index + 1;
          if (rank === 1) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-white font-black text-sm shadow-md border-2 border-amber-200">
                  🥇
                </span>
              </div>
            );
          }
          if (rank === 2) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-slate-200 via-slate-300 to-gray-400 text-slate-800 font-black text-sm shadow border border-slate-300">
                  🥈
                </span>
              </div>
            );
          }
          if (rank === 3) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-amber-700 via-amber-600 to-amber-800 text-white font-black text-sm shadow border border-amber-500">
                  🥉
                </span>
              </div>
            );
          }
          return (
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 text-slate-600 font-bold text-xs">
              #{rank}
            </span>
          );
        },
      },
      {
        title: 'Thành viên / Nhân sự',
        key: 'user',
        render: (_: any, record: SpecLeaderboardRow) => (
          <div className="flex items-center gap-3">
            <Avatar
              src={record.avatarUrl}
              icon={!record.avatarUrl ? <UserOutlined /> : undefined}
              size={40}
              className="border border-slate-200 shadow-sm shrink-0 bg-slate-100 text-slate-600 font-semibold"
            />
            <div>
              <div className="font-bold text-slate-900 hover:text-emerald-700 transition-colors flex items-center gap-2">
                <span>{record.name}</span>
                {record.user?.role === 'SUPER_ADMIN' && (
                  <Badge variant="teal" className="text-[10px] py-0 px-2">
                    Thống Trị
                  </Badge>
                )}
                {record.user?.role === 'ADMIN' && (
                  <Badge variant="error" className="text-[10px] py-0 px-2">
                    Admin
                  </Badge>
                )}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span>{record.email || 'Chưa cập nhật email'}</span>
                {record.department && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-600 font-medium">{record.department}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        title: 'Chuyên môn',
        dataIndex: 'specName',
        key: 'specName',
        width: 170,
        render: (_: any, record: SpecLeaderboardRow) => {
          const spec = SPEC_CONFIG[record.specCode] || SPEC_CONFIG.OTHER;
          const specVariant =
            record.specCode === 'TECHNICAL'
              ? 'info'
              : record.specCode === 'CONTENT'
              ? 'purple'
              : record.specCode === 'LOGISTICS'
              ? 'success'
              : 'neutral';
          return (
            <Badge variant={specVariant} className="py-0.5 px-2.5">
              {spec.icon}
              <span>{spec.name}</span>
            </Badge>
          );
        },
      },
      {
        title: 'Số Job hoàn thành',
        dataIndex: 'completedJobs',
        key: 'completedJobs',
        width: 160,
        align: 'center' as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) => a.completedJobs - b.completedJobs,
        render: (val: number, record: SpecLeaderboardRow) => (
          <div className="flex flex-col items-center">
            <span className="inline-flex items-center gap-1 text-base font-black text-emerald-600">
              <CheckCircleOutlined className="text-emerald-500 text-sm" />
              {val}{' '}
              <span className="text-xs font-normal text-slate-500">
                / {record.totalJobs} Job
              </span>
            </span>
            <span className="text-[11px] text-slate-500">
              {record.pendingJobs > 0 && `(Đang làm: ${record.pendingJobs})`}
            </span>
          </div>
        ),
      },
      {
        title: 'Tỷ lệ hoàn thành',
        dataIndex: 'completionRate',
        key: 'completionRate',
        width: 150,
        align: 'center' as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) => a.completionRate - b.completionRate,
        render: (rate: number) => {
          let strokeColor = '#10b981';
          if (rate < 60) strokeColor = '#f59e0b';
          if (rate < 40) strokeColor = '#ef4444';

          return (
            <div className="w-24 mx-auto text-center">
              <Progress
                percent={rate}
                size="small"
                strokeColor={strokeColor}
                format={(p) => (
                  <span className="text-xs font-bold text-slate-700">{p}%</span>
                )}
              />
            </div>
          );
        },
      },
      {
        title: 'Thiết bị cá nhân (+15%)',
        dataIndex: 'personalDeviceCount',
        key: 'personalDeviceCount',
        width: 155,
        align: 'center' as const,
        render: (count: number) => {
          if (!count || count <= 0) {
            return <span className="text-xs text-slate-400">-</span>;
          }
          return (
            <Tooltip title={`Đã sử dụng thiết bị cá nhân trong ${count} Job`}>
              <Badge variant="cyan" className="font-semibold">
                <LaptopOutlined />
                <span>{count} Job (+15%)</span>
              </Badge>
            </Tooltip>
          );
        },
      },
    ];

    if (!isEmployee) {
      baseCols.push({
        title: 'Tổng thù lao chuyên môn',
        dataIndex: 'totalEarnings',
        key: 'totalEarnings',
        width: 175,
        align: 'right' as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) => a.totalEarnings - b.totalEarnings,
        render: (val: number) => (
          <div className="text-right">
            <span className="font-bold text-slate-900 text-sm">
              {Number(val || 0).toLocaleString('vi-VN')}
            </span>
            <span className="text-xs text-slate-500 ml-1">₫</span>
          </div>
        ),
      });
    }

    baseCols.push(
      {
        title: 'Danh hiệu vinh danh',
        key: 'honorTitle',
        width: 180,
        render: (_: any, record: SpecLeaderboardRow) => (
          <Badge
            variant={mapColorToBadgeVariant(record.honorBadgeColor)}
            className="font-semibold"
          >
            {record.honorTitle.includes('Vàng') || record.honorTitle.includes('Quán Quân') ? (
              <CrownOutlined />
            ) : (
              <FireOutlined />
            )}
            <span>{record.honorTitle}</span>
          </Badge>
        ),
      },
      {
        title: 'Thao tác',
        key: 'action',
        width: 100,
        align: 'center' as const,
        render: (_: any, record: SpecLeaderboardRow) => (
          <Button
            variant="ghost"
            size="sm"
            icon={<EyeOutlined />}
            onClick={() => {
              setSelectedDetail(record);
              setDetailModalOpen(true);
            }}
            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 font-medium"
          >
            Chi tiết
          </Button>
        ),
      }
    );

    return baseCols;
  }, [isEmployee]);

  return (
    <div className="p-3.5 sm:p-5 max-w-7xl mx-auto space-y-3">
      {/* Tiêu đề trang & Nút làm mới */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#007a73] text-white flex items-center justify-center flex-shrink-0 text-base shadow-xs">
            <TrophyOutlined />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
              Bảng Xếp Hạng Đóng Góp Job Theo Chuyên Môn
            </h1>
            <p className="text-xs text-slate-500 m-0 truncate">
              Vinh danh các thành viên dẫn đầu số lượng Job sản xuất hoàn thành trong từng khối tác nghiệp
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden lg:flex items-center gap-2 text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-medium">
            <span>Tổng Job: <strong className="text-slate-900 font-mono">{filteredJobs.length}</strong></span>
            <span className="text-slate-300">•</span>
            <span>Nhân sự tác nghiệp: <strong className="text-emerald-700 font-mono">{displayedRows.length}</strong></span>
          </div>

          <Button variant="outline"
            icon={<ReloadOutlined spin={loading} />}
            onClick={loadData}
            size="default"
            className="text-xs font-semibold h-9 px-3"
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* Thanh điều khiển bộ lọc gọn 1 dòng */}
      <Card className="rounded-xl border-slate-200 shadow-xs" bodyStyle={{ padding: '10px 14px' }}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Nhóm lọc bên trái: Chuyên môn & Thời gian */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Chuyên môn:
            </span>
            <Select
              value={selectedSpec}
              onValueChange={(val) => val && setSelectedSpec(String(val))}
            >
              <SelectTrigger className="w-[195px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">🌟 Tất cả chuyên môn</SelectItem>
                  {Object.keys(SPEC_CONFIG)
                    .filter((k) => k !== 'OTHER')
                    .map((specKey) => (
                      <SelectItem key={specKey} value={specKey}>
                        {SPEC_CONFIG[specKey].name.split('/')[0].trim()}
                      </SelectItem>
                    ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Tabs
              value={timeRangeType}
              onValueChange={(val) => setTimeRangeType(val as any)}
            >
              <TabsList>
                <TabsTrigger value="MONTH" className="text-xs font-medium">Tháng</TabsTrigger>
                <TabsTrigger value="YEAR" className="text-xs font-medium">Năm</TabsTrigger>
                <TabsTrigger value="ALL" className="text-xs font-medium">Tất cả</TabsTrigger>
              </TabsList>
            </Tabs>

            {timeRangeType === 'MONTH' && (
              <div className="flex items-center gap-1">
                <Select
                  value={String(selectedMonth)}
                  onValueChange={(val) => val && setSelectedMonth(Number(val))}
                >
                  <SelectTrigger className="w-[100px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {Array.from({ length: 12 }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>
                          Tháng {i + 1}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Select
                  value={String(selectedYear)}
                  onValueChange={(val) => val && setSelectedYear(Number(val))}
                >
                  <SelectTrigger className="w-[85px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}

            {timeRangeType === 'YEAR' && (
              <Select
                value={String(selectedYear)}
                onValueChange={(val) => val && setSelectedYear(Number(val))}
              >
                <SelectTrigger className="w-[100px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        Năm {y}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Nhóm điều khiển bên phải: Sắp xếp, Tìm kiếm, Chế độ xem */}
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={sortMetric}
              onValueChange={(val) => val && setSortMetric(val as any)}
            >
              <SelectTrigger className="w-[185px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="COMPLETED_JOBS">🔥 Số Job hoàn thành</SelectItem>
                  <SelectItem value="TOTAL_JOBS">📋 Tổng Job tham gia</SelectItem>
                  <SelectItem value="COMPLETION_RATE">⚡ Tỷ lệ hoàn thành</SelectItem>
                  {!isEmployee && (
                    <SelectItem value="EARNINGS">💰 Thù lao chuyên môn</SelectItem>
                  )}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Input
              placeholder="Tìm tên, email..."
              prefix={<SearchOutlined className="text-slate-400" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
              size="middle"
              style={{ width: 165 }}
            />

            <Tabs
              value={viewMode}
              onValueChange={(val) => setViewMode(val as any)}
            >
              <TabsList>
                <TabsTrigger value="TABLE" className="text-xs font-semibold">📋 Bảng</TabsTrigger>
                <TabsTrigger value="PODIUM" className="text-xs font-semibold">🏆 Bục Vinh Danh</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </Card>

      {/* Khi ở chế độ Bảng Dữ Liệu (Mặc định - Vừa vặn 1 màn hình) */}
      {viewMode === 'TABLE' && (
        <Card
          className="rounded-xl border-slate-200 shadow-xs overflow-hidden"
          bodyStyle={{ padding: '0px' }}
        >
          {/* Thanh Top 3 Dẫn Đầu siêu gọn ở đầu bảng */}
          {podiumTop3.length > 0 && (
            <div className="bg-amber-50/70 border-b border-amber-200/80 px-3.5 py-1.5 flex items-center justify-between text-xs gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-amber-900 flex items-center gap-1">
                  <CrownOutlined className="text-amber-500" /> Dẫn Đầu:
                </span>
                {podiumTop3.map((champ, idx) => {
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                  return (
                    <span
                      key={`${champ.userId}_${champ.specCode}`}
                      onClick={() => {
                        setSelectedDetail(champ);
                        setDetailModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 bg-white px-2.5 py-0.5 rounded-full border border-amber-200/90 shadow-2xs font-medium text-slate-800 cursor-pointer hover:border-amber-400 hover:bg-amber-50/50 transition-colors"
                      title="Bấm để xem lịch sử tác nghiệp"
                    >
                      <span>{medal}</span>
                      <strong className="text-slate-900">{champ.name}</strong>
                      <span className="text-emerald-700 font-bold font-mono">({champ.completedJobs} Job)</span>
                    </span>
                  );
                })}
              </div>
              <div className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Hiển thị <strong>{displayedRows.length}</strong> thành viên tác nghiệp
              </div>
            </div>
          )}

          <DataTable
            dataSource={displayedRows}
            columns={columns as any}
            rowKey={(r) => `${r.userId}__${r.specCode}`}
            loading={loading}
            pagination={{
              pageSize: 7,
              showSizeChanger: true,
              pageSizeOptions: ['7', '10', '15', '25'],
              size: 'small',
              showTotal: (total) => `Tổng ${total} nhân sự`,
            }}
            size="middle"
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không tìm thấy dữ liệu xếp hạng phù hợp"
                />
              ),
            }}
            className="overflow-x-auto"
          />
        </Card>
      )}

      {/* Khi ở chế độ Bục Vinh Danh (PODIUM) */}
      {viewMode === 'PODIUM' && (
        <div className="space-y-4">
          {/* Podium Top 3 */}
          {podiumTop3.length > 0 && (
            <Card className="rounded-2xl border-slate-200 shadow-sm overflow-hidden" bodyStyle={{ padding: '20px' }}>
              <div className="text-center max-w-md mx-auto mb-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200 mb-1">
                  <CrownOutlined />
                  <span>BỤC VINH QUANG TÁC NGHIỆP</span>
                </div>
                <h3 className="text-base font-black text-slate-900 m-0">
                  {selectedSpec === 'ALL'
                    ? 'Top 3 Thành Viên Dẫn Đầu Toàn Hệ Thống'
                    : `Top 3 Chiến Thần Chuyên Môn ${SPEC_CONFIG[selectedSpec]?.name || selectedSpec}`}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto">
                {/* Rank 2 (Á Quân 1) */}
                {podiumTop3[1] && (
                  <div className="order-2 md:order-1 bg-gradient-to-t from-slate-100 via-white to-slate-50 p-4 rounded-2xl border-2 border-slate-300 text-center shadow-sm">
                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-black text-base border-2 border-slate-300 mb-1.5">
                      🥈
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Hạng 2 • Á Quân
                    </div>
                    <Avatar
                      src={podiumTop3[1].avatarUrl}
                      icon={!podiumTop3[1].avatarUrl ? <UserOutlined /> : undefined}
                      size={48}
                      className="mx-auto mb-1.5 border-2 border-slate-300 shadow"
                    />
                    <div className="font-bold text-slate-900 text-sm">{podiumTop3[1].name}</div>
                    <div className="text-[11px] text-slate-500 mb-2">{podiumTop3[1].department || 'UTH Media'}</div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-0.5 mb-2">
                      <div className="text-base font-black text-slate-800">
                        {podiumTop3[1].completedJobs}{' '}
                        <span className="text-xs font-medium text-slate-500">Job hoàn thành</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[1].completionRate}%</strong>
                      </div>
                    </div>

                    <Badge variant="cyan" className="font-semibold">
                      {podiumTop3[1].honorTitle}
                    </Badge>
                  </div>
                )}

                {/* Rank 1 (Quán Quân) */}
                {podiumTop3[0] && (
                  <div className="order-1 md:order-2 bg-gradient-to-t from-amber-100 via-amber-50 to-yellow-50 p-5 rounded-2xl border-2 border-amber-400 text-center shadow-md relative transform md:-translate-y-2">
                    <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2">
                      <Badge variant="gold" className="bg-amber-500 text-white border-amber-500 font-black text-[11px] shadow-sm">
                        <CrownOutlined /> QUÁN QUÂN
                      </Badge>
                    </div>

                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-white font-black text-xl shadow border-2 border-amber-200 mb-1.5 mt-1">
                      🥇
                    </div>
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">
                      Hạng 1 • Dẫn Đầu
                    </div>
                    <Avatar
                      src={podiumTop3[0].avatarUrl}
                      icon={!podiumTop3[0].avatarUrl ? <UserOutlined /> : undefined}
                      size={58}
                      className="mx-auto mb-1.5 border-4 border-amber-300 shadow-md ring-2 ring-amber-100"
                    />
                    <div className="font-black text-slate-900 text-base">{podiumTop3[0].name}</div>
                    <div className="text-[11px] text-slate-600 mb-2">{podiumTop3[0].department || 'UTH Media'}</div>

                    <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-xs space-y-0.5 mb-2">
                      <div className="text-xl font-black text-emerald-600">
                        {podiumTop3[0].completedJobs}{' '}
                        <span className="text-xs font-normal text-slate-500">Job hoàn thành</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[0].completionRate}%</strong>
                        {!isEmployee && (
                          <>
                            {' '}• Thù lao: <strong>{podiumTop3[0].totalEarnings.toLocaleString('vi-VN')} ₫</strong>
                          </>
                        )}
                      </div>
                    </div>

                    <Badge variant="gold" className="font-bold">
                      👑 {podiumTop3[0].honorTitle}
                    </Badge>
                  </div>
                )}

                {/* Rank 3 (Á Quân 2) */}
                {podiumTop3[2] && (
                  <div className="order-3 md:order-3 bg-gradient-to-t from-orange-100/50 via-white to-amber-50/30 p-4 rounded-2xl border-2 border-amber-600/40 text-center shadow-sm">
                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-700 text-white font-black text-base border-2 border-amber-600 mb-1.5">
                      🥉
                    </div>
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">
                      Hạng 3 • Top 3
                    </div>
                    <Avatar
                      src={podiumTop3[2].avatarUrl}
                      icon={!podiumTop3[2].avatarUrl ? <UserOutlined /> : undefined}
                      size={48}
                      className="mx-auto mb-1.5 border-2 border-amber-600/50 shadow"
                    />
                    <div className="font-bold text-slate-900 text-sm">{podiumTop3[2].name}</div>
                    <div className="text-[11px] text-slate-500 mb-2">{podiumTop3[2].department || 'UTH Media'}</div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-0.5 mb-2">
                      <div className="text-base font-black text-slate-800">
                        {podiumTop3[2].completedJobs}{' '}
                        <span className="text-xs font-medium text-slate-500">Job hoàn thành</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[2].completionRate}%</strong>
                      </div>
                    </div>

                    <Badge variant="info" className="font-semibold">
                      {podiumTop3[2].honorTitle}
                    </Badge>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* MVP Spotlight theo chuyên môn */}
          {selectedSpec === 'ALL' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <CrownOutlined className="text-amber-500 text-base" />
                <h2 className="text-sm font-bold text-slate-800 m-0">
                  Gương Mặt Xuất Sắc Dẫn Đầu Từng Chuyên Môn (MVP Spotlight)
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {['TECHNICAL', 'CONTENT', 'LOGISTICS'].map((specKey) => {
                  const conf = SPEC_CONFIG[specKey];
                  const mvp = departmentMvps[specKey];

                  return (
                    <div
                      key={specKey}
                      className="bg-white rounded-xl p-3 border border-slate-200 shadow-2xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                            style={{ backgroundColor: conf.color }}
                          >
                            {conf.icon}
                            <span>{conf.name.split('(')[0].trim()}</span>
                          </span>
                          <span className="text-amber-500 text-xs font-black">👑 #1</span>
                        </div>

                        {mvp ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <Avatar
                                src={mvp.avatarUrl}
                                icon={!mvp.avatarUrl ? <UserOutlined /> : undefined}
                                size={36}
                                className="border border-amber-300 shadow-2xs shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 text-xs truncate">
                                  {mvp.name}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {mvp.department || 'UTH Media'}
                                </div>
                              </div>
                            </div>

                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 text-xs space-y-0.5">
                              <div className="flex justify-between items-center text-[11px]">
                                <span className="text-slate-500">Hoàn thành:</span>
                                <span className="font-bold text-emerald-600">
                                  {mvp.completedJobs} Job
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-[11px]">
                                <span className="text-slate-500">Tỷ lệ:</span>
                                <span className="font-medium text-slate-700">
                                  {mvp.completionRate}%
                                </span>
                              </div>
                            </div>

                            <div className="text-center pt-0.5">
                              <Badge variant="gold" className="text-[10px] py-0 px-2 font-semibold">
                                {conf.titleMvp}
                              </Badge>
                            </div>
                          </div>
                        ) : (
                          <div className="py-4 text-center text-slate-400 text-xs">
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu" />
                          </div>
                        )}
                      </div>

                      {mvp && (
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => {
                            setSelectedDetail(mvp);
                            setDetailModalOpen(true);
                          }}
                          className="text-emerald-600 hover:text-emerald-700 p-0 text-[11px] font-semibold mt-2 self-center"
                        >
                          Xem chi tiết →
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Chi Tiết Lịch Sử Tác Nghiệp Của Cá Nhân */}
      <Modal
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={[
          <Button key="close" variant="default" onClick={() => setDetailModalOpen(false)} className="bg-emerald-600">
            Đóng
          </Button>,
        ]}
        width={780}
        title={
          <div className="flex items-center gap-2 text-slate-900 font-bold">
            <TrophyOutlined className="text-amber-500" />
            <span>Lịch Sử Hoạt Động & Đóng Góp Job Chuyên Môn</span>
          </div>
        }
      >
        {selectedDetail && (
          <div className="space-y-4">
            {/* Header thông tin cá nhân */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Avatar
                  src={selectedDetail.avatarUrl}
                  icon={!selectedDetail.avatarUrl ? <UserOutlined /> : undefined}
                  size={52}
                  className="border-2 border-emerald-500 shadow-sm"
                />
                <div>
                  <h3 className="font-bold text-slate-900 text-base m-0 flex items-center gap-2">
                    {selectedDetail.name}
                    <Badge variant={mapColorToBadgeVariant(selectedDetail.honorBadgeColor)} className="font-semibold">
                      {selectedDetail.honorTitle}
                    </Badge>
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {selectedDetail.email} • {selectedDetail.department || 'UTH Media'}
                  </div>
                </div>
              </div>

              <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4">
                <div className="text-xs text-slate-500">Chuyên môn tác nghiệp</div>
                <div className="font-bold text-emerald-700 text-sm">
                  {selectedDetail.specName}
                </div>
              </div>
            </div>

            {/* Chỉ số nhanh */}
            <div className={`grid grid-cols-2 ${!isEmployee ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 text-center`}>
              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                <div className="text-xs text-emerald-700 font-medium">Hoàn thành</div>
                <div className="text-xl font-black text-emerald-600 mt-0.5">
                  {selectedDetail.completedJobs} Job
                </div>
              </div>
              <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                <div className="text-xs text-blue-700 font-medium">Tỷ lệ hoàn thành</div>
                <div className="text-xl font-black text-blue-600 mt-0.5">
                  {selectedDetail.completionRate}%
                </div>
              </div>
              <div className="bg-cyan-50/60 p-3 rounded-xl border border-cyan-100">
                <div className="text-xs text-cyan-700 font-medium">Dùng máy cá nhân</div>
                <div className="text-xl font-black text-cyan-600 mt-0.5">
                  {selectedDetail.personalDeviceCount} Job (+15%)
                </div>
              </div>
              {!isEmployee && (
                <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-100">
                  <div className="text-xs text-amber-700 font-medium">Tổng thù lao</div>
                  <div className="text-lg font-black text-amber-600 mt-0.5">
                    {selectedDetail.totalEarnings.toLocaleString('vi-VN')} ₫
                  </div>
                </div>
              )}
            </div>

            {/* Danh sách các Job đã tham gia */}
            <div>
              <div className="font-bold text-slate-800 text-sm mb-2 flex items-center justify-between">
                <span>Danh Sách Lịch Trình Đã Tham Gia ({selectedDetail.jobsList.length} Job)</span>
                <span className="text-xs text-slate-400 font-normal">
                  Chỉ tính các Job trong khoảng thời gian đang lọc
                </span>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {selectedDetail.jobsList.map((j, idx) => (
                  <div
                    key={`${j.jobId}_${idx}`}
                    className="p-3 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-slate-800 flex items-center gap-2">
                        <span>{j.jobTitle}</span>
                        {j.level && (
                          <Badge variant="gold" className="text-[10px] py-0 px-2 font-bold">
                            {j.level}
                          </Badge>
                        )}
                        {j.hasPersonalDevice && (
                          <Badge variant="cyan" className="text-[10px] py-0 px-2">
                            Máy cá nhân (+15%)
                          </Badge>
                        )}
                      </div>
                      <div className="text-slate-500 flex items-center gap-3">
                        <span>📅 {j.jobDate}</span>
                        {j.shiftTime && <span>⏰ {j.shiftTime}</span>}
                        {j.location && <span>📍 {j.location}</span>}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div>
                        {j.status === 'APPROVED' ? (
                          <Badge variant="success" className="font-semibold">
                            Hoàn thành
                          </Badge>
                        ) : j.status === 'PENDING' ? (
                          <Badge variant="warning" className="font-semibold">
                            Đang xử lý
                          </Badge>
                        ) : (
                          <Badge variant="error" className="font-semibold">
                            Từ chối
                          </Badge>
                        )}
                      </div>
                      {!isEmployee && (
                        <div className="font-bold text-slate-900 mt-1">
                          {Number(j.dailyPay || 0).toLocaleString('vi-VN')} ₫
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SpecializationLeaderboardView;
