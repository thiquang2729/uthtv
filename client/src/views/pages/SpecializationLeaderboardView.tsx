import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Button,
  Select,
  Input,
  Tag,
  Badge,
  Avatar,
  Progress,
  Modal,
  Tooltip,
  Segmented,
  Row,
  Col,
  Statistic,
  Empty,
  Spin,
  Alert,
} from 'antd';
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

// Danh mục chuyên môn chuẩn và cấu hình hiển thị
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
    name: 'Kỹ Thuật / Quay Dựng',
    icon: <VideoCameraOutlined />,
    color: '#0284c7', // Sky blue
    gradient: 'from-sky-500 to-blue-600',
    titleMvp: 'Cây Quay Vàng UTH',
  },
  CONTENT: {
    name: 'Nội Dung / Biên Tập',
    icon: <EditOutlined />,
    color: '#8b5cf6', // Violet
    gradient: 'from-purple-500 to-indigo-600',
    titleMvp: 'Bậc Thầy Kịch Bản & Content',
  },
  MC: {
    name: 'Dẫn Chương Trình / MC',
    icon: <AudioOutlined />,
    color: '#ec4899', // Pink
    gradient: 'from-pink-500 to-rose-600',
    titleMvp: 'Gương Mặt Vàng Sân Khấu',
  },
  DESIGN: {
    name: 'Thiết Kế / Đồ Họa',
    icon: <FormatPainterOutlined />,
    color: '#f59e0b', // Amber
    gradient: 'from-amber-500 to-orange-600',
    titleMvp: 'Phù Thủy Hình Ảnh & Poster',
  },
  LOGISTICS: {
    name: 'Hậu Cần / Sản Xuất',
    icon: <ToolOutlined />,
    color: '#10b981', // Emerald
    gradient: 'from-emerald-500 to-teal-600',
    titleMvp: 'Trụ Cột Hậu Cần Vững Vàng',
  },
  OTHER: {
    name: 'Chuyên Môn Khác',
    icon: <StarOutlined />,
    color: '#64748b', // Slate
    gradient: 'from-slate-500 to-slate-700',
    titleMvp: 'Chiến Thần Đa Nhiệm',
  },
};

export const normalizeSpecCode = (role?: string): string => {
  if (!role) return 'OTHER';
  const upper = role.trim().toUpperCase();

  // 1. CONTENT (Nội dung, Biên tập, Kịch bản)
  if (
    upper === 'CONTENT' ||
    upper.includes('BIÊN TẬP') ||
    upper.includes('BIEN TAP') ||
    upper.includes('NỘI DUNG') ||
    upper.includes('NOI DUNG') ||
    upper.includes('KỊCH BẢN') ||
    upper.includes('KICH BAN')
  ) {
    return 'CONTENT';
  }

  // 2. TECHNICAL (Kỹ thuật, Quay, Dựng)
  if (
    upper === 'TECHNICAL' ||
    upper.includes('QUAY') ||
    upper.includes('DỰNG') ||
    upper.includes('QUAY DUNG') ||
    upper.includes('DUNG CLIP') ||
    upper.includes('DUNG VIDEO') ||
    upper.includes('DUNG PHIM') ||
    upper.includes('KỸ THUẬT') ||
    upper.includes('KY THUAT') ||
    upper.includes('CAMERA')
  ) {
    return 'TECHNICAL';
  }

  // 3. MC (Dẫn chương trình, Host)
  if (upper === 'MC' || upper.includes('DẪN') || upper.includes('DAN') || upper.includes('HOST')) {
    return 'MC';
  }

  // 4. DESIGN (Thiết kế, Đồ họa)
  if (
    upper === 'DESIGN' ||
    upper.includes('THIẾT KẾ') ||
    upper.includes('THIET KE') ||
    upper.includes('ĐỒ HỌA') ||
    upper.includes('DO HOA') ||
    upper.includes('POSTER') ||
    upper.includes('BANNER')
  ) {
    return 'DESIGN';
  }

  // 5. LOGISTICS (Hậu cần, Sản xuất)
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

  // Tìm MVP (Hạng 1) của từng chuyên môn chính để hiển thị Spotlight Card
  const departmentMvps = useMemo(() => {
    const specs = ['TECHNICAL', 'CONTENT', 'MC', 'DESIGN', 'LOGISTICS'];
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

  // Thống kê tổng quan đầu trang
  const overallStats = useMemo(() => {
    const totalJobsCount = filteredJobs.length;
    const totalAssignments = filteredJobs.reduce((acc, j) => acc + (j.assignments?.length || 0), 0);
    const completedAssignments = filteredJobs.reduce(
      (acc, j) =>
        acc +
        (j.assignments?.filter((a) => a.status === 'APPROVED' && a.isActive !== false).length || 0),
      0
    );
    const activeParticipants = new Set(
      filteredJobs.flatMap((j) => (j.assignments || []).map((a) => a.userId).filter(Boolean))
    ).size;
    const personalDeviceUses = filteredJobs.reduce((acc, j) => {
      const devs = j.deviceAssignments || [];
      return (
        acc +
        (j.assignments?.filter(
          (a) => a.status === 'APPROVED' && checkUserUsesPersonalDevice(a.userId, devs)
        ).length || 0)
      );
    }, 0);

    return {
      totalJobsCount,
      totalAssignments,
      completedAssignments,
      activeParticipants,
      personalDeviceUses,
    };
  }, [filteredJobs]);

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
                  <Tag color="cyan" className="text-[10px] py-0 px-1.5 leading-4 m-0 font-medium">
                    Thống Trị
                  </Tag>
                )}
                {record.user?.role === 'ADMIN' && (
                  <Tag color="magenta" className="text-[10px] py-0 px-1.5 leading-4 m-0 font-medium">
                    Admin
                  </Tag>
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
          return (
            <Tag
              color={spec.color}
              icon={spec.icon}
              className="py-1 px-2.5 rounded-full font-medium text-xs flex items-center gap-1.5 w-fit border-0"
              style={{ color: '#ffffff' }}
            >
              {spec.name}
            </Tag>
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
              <Tag color="cyan" icon={<LaptopOutlined />} className="px-2 py-0.5 rounded-full font-semibold text-xs border-cyan-200">
                {count} Job (+15%)
              </Tag>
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
          <Tag
            color={record.honorBadgeColor}
            className="px-2.5 py-1 rounded-md font-semibold text-xs flex items-center gap-1 w-fit border-0"
          >
            {record.honorTitle.includes('Vàng') || record.honorTitle.includes('Quán Quân') ? (
              <CrownOutlined />
            ) : (
              <FireOutlined />
            )}
            <span>{record.honorTitle}</span>
          </Tag>
        ),
      },
      {
        title: 'Thao tác',
        key: 'action',
        width: 100,
        align: 'center' as const,
        render: (_: any, record: SpecLeaderboardRow) => (
          <Button
            type="text"
            size="small"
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
    <div className="p-4 md:p-6 bg-[#f8fafc] min-h-screen space-y-6">
      {/* Header Banner Vinh Danh */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-[#064e3b] to-[#047857] rounded-3xl p-6 md:p-8 text-white shadow-xl border border-emerald-900/30">
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold text-amber-300 border border-white/10">
              <TrophyOutlined className="text-amber-400" />
              <span>BẢNG VINH DANH TÁC NGHIỆP • UTH-TV MEDIA HALL OF FAME</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white m-0">
              Bảng Xếp Hạng Đóng Góp Job Theo Chuyên Môn
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed m-0">
              Ghi nhận và tôn vinh những thành viên năng nổ, dẫn đầu số lượng Job sản xuất hoàn thành trong từng khối tác nghiệp (Quay dựng, Biên tập, MC, Thiết kế, Hậu cần).
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <Button
              icon={<ReloadOutlined spin={loading} />}
              onClick={loadData}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-md font-medium rounded-xl h-10 px-4"
            >
              Làm mới dữ liệu
            </Button>
          </div>
        </div>

        {/* Thống kê nhanh toàn bộ kỳ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-6 pt-6 border-t border-white/10">
          <div className="bg-white/5 backdrop-blur-sm p-3.5 rounded-2xl border border-white/5">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <CalendarOutlined className="text-emerald-400" />
              <span>Tổng Job trong kỳ</span>
            </div>
            <div className="text-xl md:text-2xl font-black text-white mt-1">
              {overallStats.totalJobsCount}
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-3.5 rounded-2xl border border-white/5">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <CheckCircleOutlined className="text-teal-400" />
              <span>Lượt phân công hoàn thành</span>
            </div>
            <div className="text-xl md:text-2xl font-black text-emerald-400 mt-1">
              {overallStats.completedAssignments}
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-3.5 rounded-2xl border border-white/5">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <UserOutlined className="text-amber-400" />
              <span>Nhân sự tác nghiệp</span>
            </div>
            <div className="text-xl md:text-2xl font-black text-amber-300 mt-1">
              {overallStats.activeParticipants}
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-3.5 rounded-2xl border border-white/5">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <LaptopOutlined className="text-cyan-400" />
              <span>Dùng máy cá nhân (+15%)</span>
            </div>
            <div className="text-xl md:text-2xl font-black text-cyan-300 mt-1">
              {overallStats.personalDeviceUses} lượt
            </div>
          </div>
        </div>
      </div>

      {/* Thanh điều khiển bộ lọc */}
      <Card className="rounded-2xl border-slate-200 shadow-sm" bodyStyle={{ padding: '16px 20px' }}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Lọc chuyên môn */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider mr-1">
              Chuyên môn:
            </span>
            <Button
              type={selectedSpec === 'ALL' ? 'primary' : 'default'}
              shape="round"
              onClick={() => setSelectedSpec('ALL')}
              className={selectedSpec === 'ALL' ? 'bg-emerald-600 border-emerald-600 font-bold' : ''}
            >
              🌟 Tất cả chuyên môn
            </Button>
            {Object.keys(SPEC_CONFIG)
              .filter((k) => k !== 'OTHER')
              .map((specKey) => {
                const conf = SPEC_CONFIG[specKey];
                const isActive = selectedSpec === specKey;
                return (
                  <Button
                    key={specKey}
                    type={isActive ? 'primary' : 'default'}
                    shape="round"
                    icon={conf.icon}
                    onClick={() => setSelectedSpec(specKey)}
                    className={isActive ? 'font-bold' : ''}
                    style={
                      isActive
                        ? { backgroundColor: conf.color, borderColor: conf.color }
                        : undefined
                    }
                  >
                    {conf.name.split('/')[0].trim()}
                  </Button>
                );
              })}
          </div>

          {/* Lọc thời gian & Tiêu chí sắp xếp */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Chế độ thời gian */}
            <Segmented
              value={timeRangeType}
              onChange={(val) => setTimeRangeType(val as any)}
              options={[
                { label: 'Theo Tháng', value: 'MONTH' },
                { label: 'Cả Năm', value: 'YEAR' },
                { label: 'Toàn Bộ', value: 'ALL' },
              ]}
              className="bg-slate-100 font-medium"
            />

            {/* Bộ chọn tháng / năm */}
            {timeRangeType === 'MONTH' && (
              <div className="flex items-center gap-1.5">
                <Select
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: i + 1,
                    label: `Tháng ${i + 1}`,
                  }))}
                  style={{ width: 105 }}
                />
                <Select
                  value={selectedYear}
                  onChange={setSelectedYear}
                  options={[2024, 2025, 2026, 2027].map((y) => ({
                    value: y,
                    label: `Năm ${y}`,
                  }))}
                  style={{ width: 105 }}
                />
              </div>
            )}

            {timeRangeType === 'YEAR' && (
              <Select
                value={selectedYear}
                onChange={setSelectedYear}
                options={[2024, 2025, 2026, 2027].map((y) => ({
                  value: y,
                  label: `Năm ${y}`,
                }))}
                style={{ width: 110 }}
              />
            )}

            {/* Sắp xếp */}
            <Select
              value={sortMetric}
              onChange={(val) => setSortMetric(val)}
              style={{ width: 200 }}
              options={[
                { value: 'COMPLETED_JOBS', label: '🔥 Số Job hoàn thành' },
                { value: 'TOTAL_JOBS', label: '📋 Tổng Job tham gia' },
                { value: 'COMPLETION_RATE', label: '⚡ Tỷ lệ hoàn thành (%)' },
                ...(!isEmployee ? [{ value: 'EARNINGS', label: '💰 Thù lao chuyên môn' }] : []),
              ]}
            />
          </div>
        </div>

        {/* Tìm kiếm */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
          <Input
            placeholder="Tìm theo tên thành viên, email hoặc phòng ban..."
            prefix={<SearchOutlined className="text-slate-400" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            allowClear
            style={{ maxWidth: 360 }}
          />
          <div className="text-xs text-slate-500 font-medium">
            Hiển thị <strong>{displayedRows.length}</strong> thành viên tác nghiệp
          </div>
        </div>
      </Card>

      {/* Spotlight Cards: MVP Champion của từng chuyên môn (khi chọn 'ALL') */}
      {selectedSpec === 'ALL' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <CrownOutlined className="text-amber-500 text-lg" />
            <h2 className="text-base font-bold text-slate-800 m-0">
              Gương Mặt Xuất Sắc Dẫn Đầu Từng Chuyên Môn (MVP Spotlight)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {['TECHNICAL', 'CONTENT', 'MC', 'DESIGN', 'LOGISTICS'].map((specKey) => {
              const conf = SPEC_CONFIG[specKey];
              const mvp = departmentMvps[specKey];

              return (
                <div
                  key={specKey}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between"
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-slate-50 to-transparent rounded-bl-full pointer-events-none" />

                  <div>
                    {/* Header chuyên môn */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-xs"
                        style={{ backgroundColor: conf.color }}
                      >
                        {conf.icon}
                        <span>{conf.name.split('/')[0].trim()}</span>
                      </span>
                      <span className="text-amber-500 text-base font-black">👑 #1</span>
                    </div>

                    {/* Thông tin nhân sự số 1 */}
                    {mvp ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={mvp.avatarUrl}
                            icon={!mvp.avatarUrl ? <UserOutlined /> : undefined}
                            size={44}
                            className="border-2 border-amber-300 shadow-sm shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-sm truncate">
                              {mvp.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {mvp.department || 'Thành viên UTH'}
                            </div>
                          </div>
                        </div>

                        {/* Thống kê cống hiến */}
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500">Hoàn thành:</span>
                            <span className="font-black text-emerald-600 text-sm">
                              {mvp.completedJobs} Job
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500">Tỷ lệ:</span>
                            <span className="font-bold text-slate-700">
                              {mvp.completionRate}%
                            </span>
                          </div>
                          {!isEmployee && (
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500">Thù lao:</span>
                              <span className="font-bold text-slate-800">
                                {mvp.totalEarnings.toLocaleString('vi-VN')} ₫
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="text-center pt-1">
                          <Tag color="gold" className="text-[11px] py-0.5 px-2 font-semibold border-amber-200">
                            {conf.titleMvp}
                          </Tag>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-slate-400 text-xs">
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu Job" />
                      </div>
                    )}
                  </div>

                  {mvp && (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => {
                        setSelectedDetail(mvp);
                        setDetailModalOpen(true);
                      }}
                      className="text-emerald-600 hover:text-emerald-700 p-0 text-xs font-semibold mt-2 self-center"
                    >
                      Xem lịch sử tác nghiệp →
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Podium Top 3 (Vinh danh Quán quân, Á quân 1, Á quân 2) */}
      {podiumTop3.length > 0 && (
        <Card className="rounded-3xl border-slate-200 shadow-sm overflow-hidden" bodyStyle={{ padding: '24px' }}>
          <div className="text-center max-w-md mx-auto mb-6">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200 mb-1">
              <CrownOutlined />
              <span>BỤC VINH QUANG TÁC NGHIỆP</span>
            </div>
            <h3 className="text-lg font-black text-slate-900 m-0">
              {selectedSpec === 'ALL'
                ? 'Top 3 Thành Viên Dẫn Đầu Toàn Hệ Thống'
                : `Top 3 Chiến Thần Chuyên Môn ${SPEC_CONFIG[selectedSpec]?.name || selectedSpec}`}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto">
            {/* Rank 2 (Á Quân 1) */}
            {podiumTop3[1] && (
              <div className="order-2 md:order-1 bg-gradient-to-t from-slate-100 via-white to-slate-50 p-5 rounded-2xl border-2 border-slate-300 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-200 text-slate-700 font-black text-lg border-2 border-slate-300 mb-2">
                  🥈
                </div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Hạng 2 • Á Quân
                </div>
                <Avatar
                  src={podiumTop3[1].avatarUrl}
                  icon={!podiumTop3[1].avatarUrl ? <UserOutlined /> : undefined}
                  size={56}
                  className="mx-auto mb-2 border-2 border-slate-300 shadow"
                />
                <div className="font-bold text-slate-900 text-base">{podiumTop3[1].name}</div>
                <div className="text-xs text-slate-500 mb-3">{podiumTop3[1].department || 'UTH Media'}</div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1 mb-3">
                  <div className="text-xl font-black text-slate-800">
                    {podiumTop3[1].completedJobs}{' '}
                    <span className="text-xs font-medium text-slate-500">Job hoàn thành</span>
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    Tỷ lệ hoàn thành: <strong>{podiumTop3[1].completionRate}%</strong>
                  </div>
                </div>

                <Tag color="cyan" className="font-semibold text-xs py-0.5 px-2">
                  {podiumTop3[1].honorTitle}
                </Tag>
              </div>
            )}

            {/* Rank 1 (Quán Quân - Vàng) */}
            {podiumTop3[0] && (
              <div className="order-1 md:order-2 bg-gradient-to-t from-amber-100 via-amber-50 to-yellow-50 p-6 rounded-2xl border-2 border-amber-400 text-center shadow-lg relative transform md:-translate-y-3">
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="px-3 py-1 bg-amber-500 text-white font-black text-xs rounded-full shadow-md flex items-center gap-1">
                    <CrownOutlined /> QUÁN QUÂN
                  </span>
                </div>

                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-white font-black text-2xl shadow-md border-2 border-amber-200 mb-2 mt-2">
                  🥇
                </div>
                <div className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2">
                  Hạng 1 • Dẫn Đầu Chuyên Môn
                </div>
                <Avatar
                  src={podiumTop3[0].avatarUrl}
                  icon={!podiumTop3[0].avatarUrl ? <UserOutlined /> : undefined}
                  size={68}
                  className="mx-auto mb-2 border-4 border-amber-300 shadow-lg ring-4 ring-amber-100"
                />
                <div className="font-black text-slate-900 text-lg">{podiumTop3[0].name}</div>
                <div className="text-xs text-slate-600 mb-3">{podiumTop3[0].department || 'UTH Media'}</div>

                <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm space-y-1 mb-3">
                  <div className="text-2xl font-black text-emerald-600">
                    {podiumTop3[0].completedJobs}{' '}
                    <span className="text-xs font-normal text-slate-500">Job hoàn thành</span>
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    Tỷ lệ hoàn thành: <strong>{podiumTop3[0].completionRate}%</strong>
                    {!isEmployee && (
                      <>
                        {' '}• Thù lao:{' '}
                        <strong>{podiumTop3[0].totalEarnings.toLocaleString('vi-VN')} ₫</strong>
                      </>
                    )}
                  </div>
                </div>

                <Tag color="gold" className="font-bold text-xs py-1 px-3 rounded-md shadow-xs border-amber-300">
                  👑 {podiumTop3[0].honorTitle}
                </Tag>
              </div>
            )}

            {/* Rank 3 (Á Quân 2) */}
            {podiumTop3[2] && (
              <div className="order-3 md:order-3 bg-gradient-to-t from-orange-100/50 via-white to-amber-50/30 p-5 rounded-2xl border-2 border-amber-600/40 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-700 text-white font-black text-lg border-2 border-amber-600 mb-2">
                  🥉
                </div>
                <div className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2">
                  Hạng 3 • Top 3
                </div>
                <Avatar
                  src={podiumTop3[2].avatarUrl}
                  icon={!podiumTop3[2].avatarUrl ? <UserOutlined /> : undefined}
                  size={56}
                  className="mx-auto mb-2 border-2 border-amber-600/50 shadow"
                />
                <div className="font-bold text-slate-900 text-base">{podiumTop3[2].name}</div>
                <div className="text-xs text-slate-500 mb-3">{podiumTop3[2].department || 'UTH Media'}</div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1 mb-3">
                  <div className="text-xl font-black text-slate-800">
                    {podiumTop3[2].completedJobs}{' '}
                    <span className="text-xs font-medium text-slate-500">Job hoàn thành</span>
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    Tỷ lệ hoàn thành: <strong>{podiumTop3[2].completionRate}%</strong>
                  </div>
                </div>

                <Tag color="blue" className="font-semibold text-xs py-0.5 px-2">
                  {podiumTop3[2].honorTitle}
                </Tag>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Bảng Chi Tiết Toàn Bộ Bảng Xếp Hạng */}
      <Card
        className="rounded-3xl border-slate-200 shadow-sm overflow-hidden"
        bodyStyle={{ padding: '20px' }}
        title={
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrophyOutlined className="text-emerald-600 text-lg" />
              <span className="font-bold text-slate-900 text-base">
                Bảng Thống Kê Chi Tiết Từng Nhân Sự
              </span>
            </div>
            <span className="text-xs text-slate-500 font-normal">
              Sắp xếp theo:{' '}
              <strong>
                {sortMetric === 'COMPLETED_JOBS'
                  ? 'Số Job hoàn thành (Nhiều nhất)'
                  : sortMetric === 'TOTAL_JOBS'
                  ? 'Tổng Job tham gia'
                  : sortMetric === 'COMPLETION_RATE'
                  ? 'Tỷ lệ hoàn thành (%)'
                  : 'Tổng thù lao nhận được'}
              </strong>
            </span>
          </div>
        }
      >
        <Table
          dataSource={displayedRows}
          columns={columns as any}
          rowKey={(r) => `${r.userId}__${r.specCode}`}
          loading={loading}
          pagination={{
            pageSize: 15,
            showSizeChanger: true,
            pageSizeOptions: ['10', '15', '25', '50'],
            showTotal: (total) => `Tổng số ${total} thành viên tác nghiệp`,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không tìm thấy dữ liệu xếp hạng phù hợp với tiêu chí lọc"
              />
            ),
          }}
          className="overflow-x-auto"
        />
      </Card>

      {/* Modal Chi Tiết Lịch Sử Tác Nghiệp Của Cá Nhân */}
      <Modal
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setDetailModalOpen(false)} className="bg-emerald-600">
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
                    <Tag color={selectedDetail.honorBadgeColor} className="text-xs font-semibold py-0.5 px-2">
                      {selectedDetail.honorTitle}
                    </Tag>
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
                          <Tag color="gold" className="text-[10px] py-0 px-1.5 leading-4 m-0 font-bold">
                            {j.level}
                          </Tag>
                        )}
                        {j.hasPersonalDevice && (
                          <Tag color="cyan" className="text-[10px] py-0 px-1.5 leading-4 m-0 font-medium">
                            Máy cá nhân (+15%)
                          </Tag>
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
                          <Tag color="success" className="font-semibold m-0">
                            Hoàn thành
                          </Tag>
                        ) : j.status === 'PENDING' ? (
                          <Tag color="warning" className="font-semibold m-0">
                            Đang xử lý
                          </Tag>
                        ) : (
                          <Tag color="error" className="font-semibold m-0">
                            Từ chối
                          </Tag>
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
