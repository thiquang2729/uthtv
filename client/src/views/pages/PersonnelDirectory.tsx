import React, { useState, useEffect, useMemo, useDeferredValue } from 'react';
import { getInitials } from '@/lib/utils';
import { getDepartmentBrandMeta } from '@/core/departmentTheme';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { MonthPicker } from '@/components/ui/date-picker';
import { Form } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ImagePreview } from '@/components/ui/image-preview';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { DataTable } from '@/components/ui/data-table';
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
import {
  Users,
  User as UserIcon,
  Calendar,
  Search,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Video,
  Clock,
  MapPin,
  Landmark,
  Phone,
  Mail,
  LayoutGrid,
  List,
  Trophy,
  Plus,
  QrCode,
  Link2,
  Globe,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import dayjs from 'dayjs';
import { User, Job, MatrixResponse, MatrixRow } from '../../models/entities';
import { jobsApi, authApi, payrollApi, parseUserDepartments, userHasDepartment } from '../../controllers';
import { useCatalogs } from '../../hooks';
import { VIETNAM_BANKS } from '../../constants/banks';
import { getZaloOpenUrl, isValidZaloUrl, normalizeZaloUrl } from '../../utils/zaloLink';
import { ZaloQrDecodeField } from '../components/ZaloQrDecodeField';
import './PersonnelDirectory.css';
import './PersonnelDirectory-override.css';

interface PersonnelDirectoryProps {
  users: User[];
  matrixData: MatrixResponse | null;
  onRefresh: () => void;
  currentUser: User | null;
}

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

const ZaloBadgeIcon: React.FC<{ className?: string }> = ({ className = 'size-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2C6.477 2 2 6.145 2 11.258c0 2.91 1.453 5.507 3.727 7.206-.162 1.132-.618 2.41-1.356 3.247-.226.256-.034.657.305.635 1.727-.112 3.39-.744 4.555-1.425.887.224 1.819.345 2.769.345 5.523 0 10-4.145 10-9.008C22 6.145 17.523 2 12 2zm3.24 12.24H8.76a.72.72 0 0 1-.562-1.17l4.38-5.475H9.12a.72.72 0 1 1 0-1.44h5.88a.72.72 0 0 1 .562 1.17l-4.38 5.475h4.058a.72.72 0 1 1 0 1.44z" />
  </svg>
);

function PasswordFieldInput({
  value = '',
  onChange,
  id,
  placeholder,
  'aria-invalid': ariaInvalid,
}: {
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  id?: string;
  placeholder?: string;
  'aria-invalid'?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <InputGroup className="h-8 bg-background">
      <InputGroupInput
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        aria-invalid={ariaInvalid}
        placeholder={placeholder}
        autoComplete="new-password"
        className="text-xs"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        >
          {visible ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

export const PersonnelDirectory: React.FC<PersonnelDirectoryProps> = ({
  users,
  matrixData,
  onRefresh,
  currentUser,
}) => {
  const { banks, specializations } = useCatalogs();
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ACTIVE' | 'INACTIVE' | 'ALL'>('ACTIVE');
  const [searchText, setSearchText] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  const stepMonth = (delta: number) => {
    const next = dayjs(`${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`).add(
      delta,
      'month'
    );
    setSelectedMonth(next.month() + 1);
    setSelectedYear(next.year());
  };

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userJobs, setUserJobs] = useState<Job[]>([]);
  const [loadingUserJobs, setLoadingUserJobs] = useState<boolean>(false);

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isJobModalVisible, setIsJobModalVisible] = useState<boolean>(false);

  const [monthJobs, setMonthJobs] = useState<Job[]>([]);
  const [localMatrixData, setLocalMatrixData] = useState<MatrixResponse | null>(null);
  const isEmployee = currentUser?.role === 'EMPLOYEE';

  const [isAddUserModalVisible, setIsAddUserModalVisible] = useState<boolean>(false);
  const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
  const [formAddUser] = Form.useForm();

  const [isEditUserModalVisible, setIsEditUserModalVisible] = useState<boolean>(false);
  const [isEditingUser, setIsEditingUser] = useState<boolean>(false);
  const [formEditUser] = Form.useForm();

  useEffect(() => {
    let cancelled = false;
    jobsApi
      .getJobs({ month: selectedMonth, year: selectedYear })
      .then((jobs) => {
        if (!cancelled) setMonthJobs(jobs);
      })
      .catch(() => {
        if (!cancelled) setMonthJobs([]);
      });

    if (!isEmployee) {
      payrollApi
        .getMatrix(selectedMonth, selectedYear)
        .then((res) => {
          if (!cancelled) setLocalMatrixData(res);
        })
        .catch(() => {
          if (!cancelled) setLocalMatrixData(null);
        });
    } else {
      setLocalMatrixData(null);
    }

    return () => {
      cancelled = true;
    };
  }, [selectedMonth, selectedYear, isEmployee]);

  useEffect(() => {
    if (!selectedUser) return;
    let cancelled = false;
    setLoadingUserJobs(true);
    jobsApi
      .getJobs({ month: selectedMonth, year: selectedYear, userId: selectedUser.id })
      .then((jobs) => {
        if (!cancelled) setUserJobs(jobs);
      })
      .catch(() => {
        if (!cancelled) setUserJobs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingUserJobs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedUser, selectedMonth, selectedYear]);

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const getRoleInfo = (role?: string) => {
    if (isEmployee) {
      return { label: 'Thành Viên (CTV)', color: '#475569', bg: '#f8fafc', border: '#e2e8f0' };
    }
    switch (role) {
      case 'ADMIN':
        return { label: 'Ban Quản Lý', color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' };
      case 'SUPER_ADMIN':
        return { label: 'Thống Trị', color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd' };
      default:
        return { label: 'Thành Viên (CTV)', color: '#475569', bg: '#f8fafc', border: '#e2e8f0' };
    }
  };

  const getDeptLabel = (dept?: string) => {
    if (!dept) return 'Đa nhiệm / Tổng hợp';
    const depts = parseUserDepartments(dept);
    const map: Record<string, string> = {
      CONTENT: 'Biên Tập',
      MC: 'Biên Tập (MC)',
      TECHNICAL: 'Kỹ Thuật',
      LOGISTICS: 'Hậu Cần',
      DESIGN: 'Kỹ Thuật (Thiết Kế)',
      KY_THUAT: 'Kỹ Thuật',
      HAU_CAN: 'Hậu Cần',
      THIET_KE: 'Kỹ Thuật',
      GENERAL: 'Đa nhiệm / Tổng hợp',
    };
    return depts
      .map((d) => {
        const specMatch = specializations.find((s) => s.code === d);
        return specMatch ? specMatch.name : (map[d] || d);
      })
      .join(' · ');
  };

  const canLockOrEditUser = (targetUser?: User | null): boolean => {
    if (!targetUser || !currentUser || targetUser.id === currentUser.id) return false;
    if (currentUser.role === 'SUPER_ADMIN') return true;
    if (currentUser.role === 'ADMIN') return targetUser.role === 'EMPLOYEE';
    return false;
  };

  const isMobile = useIsMobile();
  const [cardPage, setCardPage] = useState<number>(1);
  const CARD_PAGE_SIZE = 18;
  const deferredSearchText = useDeferredValue(searchText);

  const activeUsersCount = useMemo(
    () => users.filter((u) => u.isActive !== false).length,
    [users]
  );
  const lockedUsersCount = users.length - activeUsersCount;

  const filteredUsers = useMemo(() => {
    const term = deferredSearchText.trim().toLowerCase();
    return users.filter((u) => {
      const isUserActive = u.isActive !== false;
      if (isEmployee && !isUserActive) return false;
      if (!isEmployee) {
        if (filterStatus === 'ACTIVE' && !isUserActive) return false;
        if (filterStatus === 'INACTIVE' && isUserActive) return false;
      }
      const matchesDept = filterDepartment === 'ALL' || userHasDepartment(u.department, filterDepartment);
      if (!matchesDept) return false;
      const matchesRole = filterRole === 'ALL' || u.role === filterRole;
      if (!matchesRole) return false;
      if (!term) return true;
      return (
        u.name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        Boolean(u.phone && u.phone.includes(term)) ||
        Boolean(!isEmployee && u.bankNumber && u.bankNumber.includes(term))
      );
    });
  }, [users, isEmployee, filterStatus, filterDepartment, filterRole, deferredSearchText]);

  useEffect(() => {
    setCardPage(1);
  }, [deferredSearchText, filterDepartment, filterRole, filterStatus, viewMode]);

  const totalCardPages = Math.max(1, Math.ceil(filteredUsers.length / CARD_PAGE_SIZE));
  const safeCardPage = Math.min(cardPage, totalCardPages);
  const paginatedCardUsers = useMemo(() => {
    const start = (safeCardPage - 1) * CARD_PAGE_SIZE;
    return filteredUsers.slice(start, start + CARD_PAGE_SIZE);
  }, [filteredUsers, safeCardPage]);

  const effectiveMatrix =
    localMatrixData &&
    localMatrixData.month === selectedMonth &&
    localMatrixData.year === selectedYear
      ? localMatrixData
      : matrixData && matrixData.month === selectedMonth && matrixData.year === selectedYear
      ? matrixData
      : null;

  const userMonthStatsMap = useMemo(() => {
    const jobCountMap = new Map<string, number>();
    const variablePayMap = new Map<string, number>();
    for (const j of monthJobs) {
      const countedUsersInJob = new Set<string>();
      for (const a of j.assignments || []) {
        if (a.status === 'APPROVED') {
          variablePayMap.set(a.userId, (variablePayMap.get(a.userId) || 0) + (Number(a.dailyPay) || 0));
          if (!countedUsersInJob.has(a.userId)) {
            countedUsersInJob.add(a.userId);
            jobCountMap.set(a.userId, (jobCountMap.get(a.userId) || 0) + 1);
          }
        }
      }
    }
    const matrixRowMap = new Map<string, MatrixRow>();
    for (const r of effectiveMatrix?.rows || []) {
      matrixRowMap.set(r.userId, r);
    }
    const statsMap = new Map<
      string,
      {
        userJobCount: number;
        totalVariable: number;
        fixedSalary: number;
        directPayout: number;
        totalMonthIncome: number;
      }
    >();
    for (const u of users) {
      const userJobCount = jobCountMap.get(u.id) || 0;
      const totalVariable = variablePayMap.get(u.id) || 0;
      const matrixRow = matrixRowMap.get(u.id);
      const fallbackFixed = u.role !== 'SUPER_ADMIN' ? Number(u.baseSalary) || 0 : 0;
      const fixedSalary = matrixRow ? matrixRow.fixedSalary : fallbackFixed;
      const directPayout = matrixRow ? matrixRow.totalDirectPayout : 0;
      statsMap.set(u.id, {
        userJobCount,
        totalVariable,
        fixedSalary,
        directPayout,
        totalMonthIncome: fixedSalary + totalVariable + directPayout,
      });
    }
    return statsMap;
  }, [monthJobs, effectiveMatrix, users]);

  const getUserMonthStats = (userId: string) => {
    return (
      userMonthStatsMap.get(userId) || {
        userJobCount: 0,
        totalVariable: 0,
        fixedSalary: 0,
        directPayout: 0,
        totalMonthIncome: 0,
      }
    );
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

      const deptList = Array.isArray(values.department)
        ? values.department
        : values.department ? [values.department] : ['TECHNICAL'];
      const deptStr = deptList.join(',');
      const matchedSpec = specializations.find((s) => deptList.includes(s.code));
      const matchedBank = banks.find(
        (b) => b.shortName === values.bankName || b.name === values.bankName || b.code === values.bankName
      );

      await authApi.createUser({
        email: values.email,
        password: values.password,
        name: values.name,
        role: values.role,
        department: deptStr,
        specializationId: matchedSpec?.id || null,
        phone: values.phone || null,
        bankId: matchedBank?.id || null,
        bankName: values.bankName || null,
        bankNumber: values.bankNumber || null,
        bankHolder: values.bankHolder || null,
        baseSalary: values.baseSalary || 0,
      });

      toast.success(`Đã thêm nhân viên ${values.name} thành công!`);
      setIsAddUserModalVisible(false);
      formAddUser.resetFields();
      onRefresh();
    } catch (error: any) {
      if (error?.errorFields) {
        toast.error('Vui lòng điền đầy đủ thông tin bắt buộc!');
      } else if (error?.response?.data?.message) {
        toast.error(error.response.data.message);
      } else if (error?.message) {
        toast.error(error.message);
      } else {
        toast.error('Thêm nhân viên thất bại!');
      }
    } finally {
      setIsAddingUser(false);
    }
  };

  const openEditUserModal = (targetUser: User) => {
    formEditUser.setFieldsValue({
      name: targetUser.name,
      email: targetUser.email,
      phone: targetUser.phone || '',
      zaloUrl: targetUser.zaloUrl || '',
      role: targetUser.role,
      department: parseUserDepartments(targetUser.department),
      baseSalary: targetUser.baseSalary || 0,
      bankName: targetUser.bankName || undefined,
      bankNumber: targetUser.bankNumber || '',
      bankHolder: targetUser.bankHolder || '',
      isActive: targetUser.isActive !== false,
    });
    setIsEditUserModalVisible(true);
  };

  const handleEditUser = async () => {
    if (!selectedUser || isEditingUser) return;
    try {
      const values = await formEditUser.validateFields();
      setIsEditingUser(true);

      const deptList = Array.isArray(values.department)
        ? values.department
        : values.department ? [values.department] : ['TECHNICAL'];
      const deptStr = deptList.join(',');
      const matchedSpec = specializations.find((s) => deptList.includes(s.code));
      const matchedBank = banks.find(
        (b) => b.shortName === values.bankName || b.name === values.bankName || b.code === values.bankName
      );

      const payload: Partial<User> = {
        name: values.name?.trim(),
        phone: (values.phone?.trim() || null) as any,
        zaloUrl: values.zaloUrl?.trim() ? normalizeZaloUrl(values.zaloUrl) : '',
        department: deptStr,
        specializationId: (matchedSpec?.id ?? null) as any,
        bankId: (matchedBank?.id ?? null) as any,
        bankName: (values.bankName || null) as any,
        bankNumber: (values.bankNumber?.trim() || null) as any,
        bankHolder: (values.bankHolder?.trim()?.toUpperCase() || null) as any,
      };

      if (currentUser?.role === 'SUPER_ADMIN') {
        if (selectedUser.id !== currentUser.id) {
          payload.role = values.role;
          payload.isActive = values.isActive;
        }
        payload.baseSalary = values.role === 'SUPER_ADMIN' ? 0 : Number(values.baseSalary) || 0;
      } else if (currentUser?.role === 'ADMIN' && selectedUser.role === 'EMPLOYEE') {
        payload.baseSalary = Number(values.baseSalary) || 0;
        payload.isActive = values.isActive;
      }

      const updated = await authApi.updateUser(selectedUser.id, payload);
      toast.success(`Đã cập nhật hồ sơ nhân sự ${updated.name}!`);
      setSelectedUser(updated);
      setIsEditUserModalVisible(false);
      onRefresh();
    } catch (error: any) {
      if (error?.errorFields) return;
      toast.error(error?.message || 'Cập nhật hồ sơ thất bại!');
    } finally {
      setIsEditingUser(false);
    }
  };

  const handleToggleUserStatus = async (targetUser: User, nextActive: boolean) => {
    if (!canLockOrEditUser(targetUser)) {
      toast.warning('Bạn không có quyền thay đổi trạng thái tài khoản này!');
      return;
    }
    try {
      const updated = await authApi.setUserActiveStatus(targetUser.id, nextActive);
      if (nextActive) {
        toast.success(`Đã mở khóa khôi phục hoạt động cho tài khoản "${targetUser.name}"!`);
      } else {
        toast.success(
          `Đã xóa (chuyển trạng thái khóa) tài khoản "${targetUser.name}"! Nhân sự này đã bị thu hồi phiên và không thể đăng nhập.`
        );
      }
      if (selectedUser?.id === targetUser.id) {
        setSelectedUser(updated);
      }
      onRefresh();
    } catch (error: any) {
      toast.error(error?.message || 'Không thể thay đổi trạng thái tài khoản!');
    }
  };

  const totalJobs = monthJobs.length;
  const activeMembers = users.filter((u) => getUserMonthStats(u.id).userJobCount > 0).length;
  const myDepts = parseUserDepartments(currentUser?.department);
  const topJobPool = isEmployee
    ? users.filter((u) => myDepts.some((d) => userHasDepartment(u.department, d)))
    : users;
  const topJobMember = topJobPool.reduce(
    (top, u) => {
      const count = getUserMonthStats(u.id).userJobCount;
      return count > top.count ? { name: u.name, count } : top;
    },
    { name: '', count: 0 }
  );

  const employeeTableColumns = [
    {
      title: 'Nhân Sự',
      key: 'name',
      render: (_: any, record: User) => {
        const initials = getInitials(record.name);
        return (
          <div
            className="flex items-center gap-3 py-1 cursor-pointer"
            onClick={() => setSelectedUser(record)}
          >
            <Avatar className="size-9 border border-solid border-[#007a73]/25 shrink-0">
              <AvatarImage src={record.avatarUrl || undefined} alt={record.name} />
              <AvatarFallback className="bg-teal-50 text-[#007a73] font-bold text-xs">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="font-bold text-slate-900 text-sm hover:text-[#007a73] transition-colors truncate">{record.name}</div>
              <div className="text-xs text-slate-500 truncate">{getDeptLabel(record.department)}</div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (email: string) => (
        email ? (
          <a href={`mailto:${email}`} className="text-xs text-slate-700 hover:text-[#007a73]">
            {email}
          </a>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )
      ),
    },
    {
      title: 'Liên Hệ (SĐT & Zalo)',
      dataIndex: 'phone',
      key: 'phone',
      width: 240,
      render: (phone: string, record: User) => {
        const zaloHref = getZaloOpenUrl(record.zaloUrl, record.phone);
        return (
          <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {phone ? (
              <a
                href={`tel:${phone}`}
                className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-solid border-emerald-200 transition-colors"
                title="Bấm để gọi điện"
              >
                <Phone className="size-3.5" /> {phone}
              </a>
            ) : (
              <span className="text-xs text-slate-400 italic">Chưa có SĐT</span>
            )}
            {zaloHref && (
              <a
                href={zaloHref}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline hover:no-underline inline-flex items-center gap-1 font-bold text-xs !text-white bg-[#0068ff] hover:bg-[#0052cc] px-2.5 py-1 rounded-lg border border-solid border-[#0052cc] shadow-xs transition-colors"
                title="Mở trang cá nhân trên ứng dụng Zalo"
              >
                <ZaloBadgeIcon className="size-3.5" />
                <span>Zalo</span>
              </a>
            )}
          </div>
        );
      },
    },
    {
      title: '',
      key: 'action',
      width: 120,
      render: (_: any, record: User) => (
        <Button
          variant="default"
          size="sm"
          onClick={() => setSelectedUser(record)}
          style={{ fontSize: 11, backgroundColor: '#007a73', borderColor: '#005f5a' }}
        >
          <Eye data-icon="inline-start" />
          Xem hồ sơ
        </Button>
      ),
    },
  ];

  const tableColumns = [
    {
      title: 'Nhân Sự',
      key: 'name',
      render: (_: any, record: User) => {
        const isLocked = record.isActive === false;
        const initials = getInitials(record.name);
        return (
          <div className="flex items-center gap-3 cursor-pointer py-1" onClick={() => setSelectedUser(record)}>
            <Avatar
              className={`size-9 border border-solid shrink-0 ${
                isLocked ? 'border-rose-200 opacity-75' : 'border-[#007a73]/25'
              }`}
            >
              <AvatarImage src={record.avatarUrl || undefined} alt={record.name} />
              <AvatarFallback
                className={`font-bold text-xs ${
                  isLocked ? 'bg-rose-50 text-rose-600' : 'bg-teal-50 text-[#007a73]'
                }`}
              >
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`font-bold text-sm transition-colors ${
                    isLocked ? 'text-slate-400 line-through' : 'text-slate-900 hover:text-[#007a73]'
                  }`}
                >
                  {record.name}
                </span>
                {isLocked && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-solid border-rose-200">
                    Đã khóa
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 truncate">{getDeptLabel(record.department)}</div>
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
        const roleVariant = role === 'SUPER_ADMIN' ? 'teal' : role === 'ADMIN' ? 'error' : 'neutral';
        return (
          <Badge variant={roleVariant} className="font-semibold">
            {r.label}
          </Badge>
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
      title: 'Thao Tác',
      key: 'action',
      width: 245,
      render: (_: any, record: User) => {
        const isLocked = record.isActive === false;
        const canManage = canLockOrEditUser(record);
        const zaloHref = getZaloOpenUrl(record.zaloUrl, record.phone);
        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {zaloHref && (
              <a
                href={zaloHref}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline hover:no-underline inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-lg font-bold text-[11px] !text-white bg-[#0068ff] hover:bg-[#0052cc] border border-solid border-[#0052cc] shadow-xs transition-colors"
                title="Mở trang cá nhân trên ứng dụng Zalo"
              >
                <ZaloBadgeIcon className="size-3.5" />
                <span>Zalo</span>
              </a>
            )}
            <Button
              variant="default"
              size="sm"
              onClick={() => setSelectedUser(record)}
              style={{ fontSize: 11 }}
            >
              <Eye data-icon="inline-start" />
              Chi tiết
            </Button>
            {canManage && (
              isLocked ? (
                <ConfirmDialog
                  title="Mở khóa tài khoản nhân sự này?"
                  description="Nhân sự sẽ có thể đăng nhập lại vào hệ thống."
                  onConfirm={() => handleToggleUserStatus(record, true)}
                  okText="Mở khóa"
                  cancelText="Hủy"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    className="!text-[11px] !text-emerald-700 !border-emerald-300 !bg-emerald-50 hover:!bg-emerald-100 font-semibold"
                  >
                    <Unlock data-icon="inline-start" />
                    Mở khóa
                  </Button>
                </ConfirmDialog>
              ) : (
                <ConfirmDialog
                  title={`Xóa (Khóa trạng thái) "${record.name}"?`}
                  description="Tài khoản sẽ chuyển sang trạng thái Đã khóa và không thể đăng nhập hệ thống (dữ liệu lịch sử vẫn được giữ nguyên)."
                  onConfirm={() => handleToggleUserStatus(record, false)}
                  okText="Xóa (Khóa)"
                  cancelText="Hủy"
                  danger
                >
                  <Button
                    variant="outline"
                    size="sm"
                    danger
                    style={{ fontSize: 11 }}
                    title="Xóa (Chuyển trạng thái khóa tài khoản)"
                  >
                    <Trash2 data-icon="inline-start" />
                    Xóa
                  </Button>
                </ConfirmDialog>
              )
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {/* Hàng 1: 3 thẻ thống kê tổng quan (Mobile gọn 3 cột ngang, Desktop 3 thẻ đầy đủ) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
        {[
          {
            icon: <Users className="size-4" />,
            shortLabel: 'Nhân Sự',
            label: 'Tổng Nhân Sự',
            mobileValue: `${users.length}`,
            value: `${users.length} người`,
            sub: `${activeMembers} nhân sự đã phát sinh job`,
            iconBoxClass: 'bg-teal-50 text-[#007a73] border-teal-200/80',
            topAccentClass: 'before:bg-primary',
          },
          {
            icon: <Calendar className="size-4" />,
            shortLabel: `Job T${selectedMonth}`,
            label: `Job Tháng ${selectedMonth}`,
            mobileValue: `${totalJobs}`,
            value: `${totalJobs} sự kiện`,
            sub: `Kỳ thống kê Tháng ${String(selectedMonth).padStart(2, '0')}/${selectedYear}`,
            iconBoxClass: 'bg-sky-50 text-sky-600 border-sky-200/80',
            topAccentClass: 'before:bg-sky-500',
          },
          {
            icon: <Trophy className="size-4" />,
            shortLabel: 'Top Job',
            label: isEmployee ? `Top Job · ${getDeptLabel(currentUser?.department)}` : 'Top Job Trong Tháng',
            mobileValue: topJobMember.name
              ? topJobMember.name.trim().split(/\s+/).slice(-2).join(' ')
              : '—',
            value: topJobMember.name || 'Chưa có dữ liệu',
            sub: topJobMember.count > 0 ? `${topJobMember.count} Job hoàn thành` : 'Chưa phát sinh Job trong kỳ',
            iconBoxClass: 'bg-amber-50 text-amber-600 border-amber-200/80',
            topAccentClass: 'before:bg-amber-500',
          },
        ].map((item, i) => (
          <Card
            key={i}
            className={`relative rounded-2xl border border-solid border-border bg-card shadow-[var(--uth-shadow-sm)] gap-0 transition-all hover:border-primary/40 hover:shadow-[var(--uth-shadow-md)] before:absolute before:inset-x-0 before:top-0 before:h-[3px] ${item.topAccentClass}`}
          >
            <CardContent className="p-2.5 sm:p-4 flex items-center justify-between gap-2 sm:gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground truncate">
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </div>
                <div className="font-editorial-title text-sm sm:text-xl font-extrabold text-foreground leading-tight mt-0.5 sm:mt-1 truncate tabular-nums">
                  <span className="sm:hidden">{item.mobileValue}</span>
                  <span className="hidden sm:inline">{item.value}</span>
                </div>
                <div className="hidden sm:block text-xs text-muted-foreground mt-1 truncate">
                  {item.sub}
                </div>
              </div>
              <div
                className={`hidden sm:flex size-10 rounded-xl border border-solid items-center justify-center shrink-0 ${item.iconBoxClass}`}
              >
                {item.icon}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Hàng 2A: Thanh công cụ gọn trên Mobile (< md) */}
      <Card className="md:hidden rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
        <CardContent className="p-2.5 space-y-2">
          <div className="flex items-center gap-1.5">
            <InputGroup className="flex-1 min-w-0 h-9 border border-solid border-slate-200 bg-slate-50/70 focus-within:bg-white rounded-lg">
              <InputGroupAddon align="inline-start">
                <Search className="size-3.5 text-slate-400" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Tìm tên, email, SĐT..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="text-xs"
              />
              {searchText && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setSearchText('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            {!isEmployee && (
              <button
                type="button"
                onClick={() => setMobileFilterOpen((v) => !v)}
                className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-xs font-semibold border border-solid shrink-0 cursor-pointer transition-colors ${
                  mobileFilterOpen || filterRole !== 'ALL' || filterStatus !== 'ACTIVE'
                    ? 'bg-teal-50 text-[#007a73] border-teal-200'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Lọc</span>
              </button>
            )}

            {(currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN') && (
              <Button
                variant="default"
                onClick={() => {
                  formAddUser.resetFields();
                  formAddUser.setFieldsValue({
                    role: 'EMPLOYEE',
                    department: ['TECHNICAL'],
                    baseSalary: 0,
                  });
                  setIsAddUserModalVisible(true);
                }}
                className="h-9 px-2.5 font-semibold text-xs bg-[#007a73] hover:bg-[#005f5a] text-white shrink-0"
              >
                <Plus className="size-3.5" />
                <span>Thêm</span>
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-lg border border-solid border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Tháng trước"
                className="inline-flex size-7 items-center justify-center rounded-md bg-transparent text-slate-600 hover:bg-white border-0 cursor-pointer"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <MonthPicker
                month={selectedMonth}
                year={selectedYear}
                onChange={(m, y) => {
                  setSelectedMonth(m);
                  setSelectedYear(y);
                }}
                variant="ghost"
                size="sm"
                className="w-[126px] h-7 font-bold text-slate-800"
              />
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Tháng sau"
                className="inline-flex size-7 items-center justify-center rounded-md bg-transparent text-slate-600 hover:bg-white border-0 cursor-pointer"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>

            <span className="text-[11px] text-slate-500 whitespace-nowrap">
              Hiển thị <strong className="font-bold text-slate-800">{filteredUsers.length}</strong>/{users.length}
            </span>
          </div>

          {(mobileFilterOpen || filterDepartment !== 'ALL' || (!isEmployee && (filterRole !== 'ALL' || filterStatus !== 'ACTIVE'))) && (
            <div className="pt-2 border-0 border-t border-solid border-slate-200 grid grid-cols-2 gap-2">
              <SelectField
                value={filterDepartment}
                onChange={setFilterDepartment}
                className="w-full h-8 text-xs col-span-2"
                options={[
                  { value: 'ALL', label: 'Tất cả ban chuyên môn' },
                  { value: 'TECHNICAL', label: 'Ban Kỹ Thuật' },
                  { value: 'CONTENT', label: 'Ban Biên Tập / Content' },
                  { value: 'LOGISTICS', label: 'Ban Hậu Cần' },
                ]}
              />
              {!isEmployee && (
                <>
                  <SelectField
                    value={filterRole}
                    onChange={setFilterRole}
                    className="w-full h-8 text-xs"
                    options={[
                      { value: 'ALL', label: 'Tất cả vai trò' },
                      { value: 'ADMIN', label: 'Ban Quản Lý' },
                      { value: 'SUPER_ADMIN', label: 'Thống Trị' },
                      { value: 'EMPLOYEE', label: 'Thành viên / CTV' },
                    ]}
                  />
                  <SelectField
                    value={filterStatus}
                    onChange={setFilterStatus}
                    className="w-full h-8 text-xs"
                    options={[
                      { value: 'ACTIVE', label: `Hoạt động (${activeUsersCount})` },
                      { value: 'INACTIVE', label: `Đã khóa (${lockedUsersCount})` },
                      { value: 'ALL', label: `Tất cả (${users.length})` },
                    ]}
                  />
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hàng 2B: Thanh công cụ đầy đủ trên Desktop (>= md) */}
      <Card className="hidden md:block rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
        <CardContent className="p-3 sm:p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Trái: Tìm kiếm + Bộ lọc hiện có + Đếm số lượng */}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
            <InputGroup className="w-full sm:w-72 h-9 border border-solid border-slate-200 bg-slate-50/70 focus-within:bg-white rounded-lg">
              <InputGroupAddon align="inline-start">
                <Search className="size-3.5 text-slate-400" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder={isEmployee ? 'Tìm theo tên, email, SĐT...' : 'Tìm theo tên, email, SĐT, số TK...'}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="text-xs"
              />
              {searchText && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setSearchText('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <SelectField
              value={filterDepartment}
              onChange={setFilterDepartment}
              className="w-full sm:w-44 h-9 border border-solid border-slate-200"
              options={[
                { value: 'ALL', label: 'Tất cả ban' },
                { value: 'TECHNICAL', label: 'Ban Kỹ Thuật' },
                { value: 'CONTENT', label: 'Ban Biên Tập / Content' },
                { value: 'LOGISTICS', label: 'Ban Hậu Cần' },
              ]}
            />

            {!isEmployee && (
              <SelectField
                value={filterRole}
                onChange={setFilterRole}
                className="w-full sm:w-40 h-9 border border-solid border-slate-200"
                options={[
                  { value: 'ALL', label: 'Tất cả vai trò' },
                  { value: 'ADMIN', label: 'Ban Quản Lý' },
                  { value: 'SUPER_ADMIN', label: 'Thống Trị' },
                  { value: 'EMPLOYEE', label: 'Thành viên / CTV' },
                ]}
              />
            )}

            {!isEmployee && (
              <SelectField
                value={filterStatus}
                onChange={setFilterStatus}
                className="w-full sm:w-48 h-9 border border-solid border-slate-200"
                options={[
                  { value: 'ACTIVE', label: `Đang hoạt động (${activeUsersCount})` },
                  { value: 'INACTIVE', label: `Đã khóa / Ngừng HĐ (${lockedUsersCount})` },
                  { value: 'ALL', label: `Tất cả trạng thái (${users.length})` },
                ]}
              />
            )}

            {(filterDepartment !== 'ALL' || filterRole !== 'ALL' || filterStatus !== 'ACTIVE' || searchText) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFilterDepartment('ALL');
                  setFilterRole('ALL');
                  setFilterStatus('ACTIVE');
                  setSearchText('');
                }}
                className="h-9 text-xs text-slate-600 border border-solid border-slate-200"
              >
                Xóa bộ lọc
              </Button>
            )}

            <span className="text-xs text-slate-500 whitespace-nowrap sm:ml-1">
              Hiển thị <strong className="font-bold text-slate-800">{filteredUsers.length}</strong>/{users.length} nhân sự
            </span>
          </div>

          {/* Phải: Kỳ thống kê + Chuyển Thẻ/Bảng + Thêm Nhân Viên */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 h-9 bg-slate-50/80 px-2.5 rounded-lg border border-solid border-slate-200 text-xs text-slate-700">
              <Calendar className="size-3.5 text-[#007a73] shrink-0" />
              <span className="text-slate-500 font-medium">Kỳ:</span>
              <MonthPicker
                month={selectedMonth}
                year={selectedYear}
                onChange={(m, y) => {
                  setSelectedMonth(m);
                  setSelectedYear(y);
                }}
                variant="ghost"
                size="sm"
                className="w-[128px] h-7 font-semibold text-slate-800 px-1.5"
              />
            </div>

            <Tabs
              value={viewMode}
              onValueChange={(val) => setViewMode(val as 'grid' | 'table')}
            >
              <TabsList className="h-9 border border-solid border-slate-200 bg-slate-100/80 p-0.5">
                <TabsTrigger value="grid" className="text-xs font-semibold px-2.5 h-7">
                  <LayoutGrid className="size-3.5" />
                  <span>Thẻ</span>
                </TabsTrigger>
                <TabsTrigger value="table" className="text-xs font-semibold px-2.5 h-7">
                  <List className="size-3.5" />
                  <span>Bảng</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {(currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN') && (
              <Button
                variant="default"
                onClick={() => {
                  formAddUser.resetFields();
                  formAddUser.setFieldsValue({
                    role: 'EMPLOYEE',
                    department: ['TECHNICAL'],
                    baseSalary: 0,
                  });
                  setIsAddUserModalVisible(true);
                }}
                className="h-9 font-semibold text-xs bg-[#007a73] hover:bg-[#005f5a] text-white"
              >
                <Plus className="size-3.5" />
                <span>Thêm Nhân Viên</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Hàng 3A: Danh bạ siêu gọn trên Mobile (< md) */}
      {isMobile && (
      <div>
        {filteredUsers.length === 0 ? (
          <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
            <CardContent className="py-10 flex flex-col items-center justify-center text-center gap-2">
              <div className="size-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                <Users className="size-5" />
              </div>
              <p className="text-sm font-bold text-slate-700 m-0">
                Không tìm thấy nhân sự phù hợp
              </p>
              <p className="text-xs text-slate-500 m-0">
                Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {paginatedCardUsers.map((user) => {
              const stats = getUserMonthStats(user.id);
              const roleInfo = getRoleInfo(user.role);
              const initials = getInitials(user.name);
              const isLocked = user.isActive === false;
              const zaloHref = getZaloOpenUrl(user.zaloUrl, user.phone);

              return (
                <div
                  key={user.id}
                  onClick={() => setSelectedUser(user)}
                  className={`cursor-pointer rounded-xl border border-solid p-3 flex items-center gap-3 shadow-2xs active:bg-slate-50 transition-colors ${
                    isLocked
                      ? 'border-rose-200 bg-rose-50/30 opacity-90'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <Avatar
                    className={`size-11 border-2 border-solid shrink-0 ${
                      isLocked ? 'border-rose-200' : 'border-[#007a73]/25'
                    }`}
                  >
                    <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                    <AvatarFallback
                      className={`font-bold text-xs ${
                        isLocked
                          ? 'bg-slate-200 text-slate-500'
                          : 'bg-teal-50 text-[#007a73]'
                      }`}
                    >
                      {initials}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`font-bold text-sm leading-tight truncate ${
                          isLocked ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {user.name}
                      </span>
                      {isLocked && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-solid border-rose-200">
                          Đã khóa
                        </span>
                      )}
                      {!isEmployee && user.role !== 'EMPLOYEE' && (
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-solid leading-none"
                          style={{
                            color: roleInfo.color,
                            background: roleInfo.bg,
                            borderColor: roleInfo.border,
                          }}
                        >
                          {roleInfo.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                      {(() => {
                        const deptMeta = getDepartmentBrandMeta(user.department);
                        if (deptMeta) {
                          return (
                            <span
                              data-dept-fixed="true"
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none ${deptMeta.badgeClass}`}
                            >
                              <span
                                data-dept-fixed="true"
                                className={`size-1.5 rounded-full ${deptMeta.dotClass}`}
                              />
                              {getDeptLabel(user.department)}
                            </span>
                          );
                        }
                        return <span className="text-[#007a73] truncate">{getDeptLabel(user.department)}</span>;
                      })()}
                      {!isEmployee && stats.userJobCount > 0 && (
                        <span className="text-emerald-700 font-bold shrink-0">
                          · {stats.userJobCount} Job
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 truncate tabular-nums">
                      {user.phone || user.email}
                    </div>
                  </div>

                  {/* Cụm nút hành động nhanh Gọi & Zalo bên phải */}
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {user.phone && (
                      <a
                        href={`tel:${user.phone}`}
                        aria-label={`Gọi ${user.name}`}
                        title={`Gọi ${user.phone}`}
                        className="no-underline hover:no-underline inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-solid border-emerald-200 transition-colors"
                      >
                        <Phone className="size-4" />
                      </a>
                    )}
                    {zaloHref && (
                      <a
                        href={zaloHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Mở Zalo ${user.name}`}
                        title="Mở trang cá nhân trên ứng dụng Zalo"
                        className="no-underline hover:no-underline inline-flex size-9 items-center justify-center rounded-xl bg-[#0068ff] hover:bg-[#0052cc] !text-white border border-solid border-[#0052cc] shadow-2xs transition-colors"
                      >
                        <ZaloBadgeIcon className="size-4" />
                      </a>
                    )}
                    <ChevronRight
                      onClick={() => setSelectedUser(user)}
                      className="size-4 text-slate-400 ml-0.5"
                    />
                  </div>
                </div>
              );
            })}
            {totalCardPages > 1 && (
              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-[11px] text-slate-500">
                  Trang {safeCardPage}/{totalCardPages} ({filteredUsers.length} nhân sự)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={safeCardPage <= 1}
                    onClick={() => setCardPage((p) => Math.max(1, p - 1))}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={safeCardPage >= totalCardPages}
                    onClick={() => setCardPage((p) => Math.min(totalCardPages, p + 1))}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Hàng 3B: Danh sách nhân sự trên Desktop (>= md) */}
      {!isMobile && (
      <div>
      {viewMode === 'table' ? (
        <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs overflow-hidden gap-0">
          <DataTable
            dataSource={filteredUsers}
            columns={isEmployee ? employeeTableColumns : tableColumns}
            rowKey="id"
            pagination={{ pageSize: 10, size: 'small' }}
            size="middle"
            rowClassName={isEmployee ? 'hover:bg-slate-50' : 'hover:bg-slate-50 cursor-pointer'}
            scroll={{ x: 760 }}
          />
        </Card>
      ) : filteredUsers.length === 0 ? (
        <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
          <CardContent className="py-12 flex flex-col items-center justify-center text-center gap-2">
            <div className="size-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
              <Users className="size-5" />
            </div>
            <p className="text-sm font-bold text-slate-700 m-0">
              Không tìm thấy nhân sự phù hợp
            </p>
            <p className="text-xs text-slate-500 m-0">
              Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc hiện tại.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginatedCardUsers.map((user) => {
            const stats = getUserMonthStats(user.id);
            const roleInfo = getRoleInfo(user.role);
            const initials = getInitials(user.name);
            const isLocked = user.isActive === false;
            const canManage = canLockOrEditUser(user);

            return (
              <Card
                key={user.id}
                onClick={() => setSelectedUser(user)}
                className={`group cursor-pointer rounded-xl border border-solid transition-all duration-150 overflow-hidden flex flex-col min-w-0 gap-0 shadow-xs hover:shadow-md ${
                  isLocked
                    ? 'border-rose-200 bg-rose-50/20 opacity-90'
                    : 'border-slate-200/90 bg-white hover:border-[#007a73]/60'
                }`}
              >
                <div className="p-4 flex flex-col flex-1 min-w-0">
                  {/* Header thẻ: Avatar tròn + Tên + Chuyên môn */}
                  <div className="flex items-start justify-between gap-2.5 mb-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        className={`size-11 border-2 border-solid shrink-0 shadow-xs ${
                          isLocked
                            ? 'border-rose-200'
                            : 'border-[#007a73]/25'
                        }`}
                      >
                        <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                        <AvatarFallback
                          className={`font-bold text-sm ${
                            isLocked
                              ? 'bg-slate-200 text-slate-500'
                              : 'bg-teal-50 text-[#007a73]'
                          }`}
                        >
                          {initials}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div
                            className={`font-bold text-sm transition-colors leading-snug truncate ${
                              isLocked
                                ? 'text-slate-500 line-through'
                                : 'text-slate-900 group-hover:text-[#007a73]'
                            }`}
                          >
                            {user.name}
                          </div>
                          {isLocked && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-solid border-rose-200">
                              Đã khóa
                            </span>
                          )}
                        </div>
                        <div className="flex items-center flex-wrap gap-1.5 mt-1">
                          {(() => {
                            const deptMeta = getDepartmentBrandMeta(user.department);
                            return (
                              <span
                                data-dept-fixed={deptMeta ? 'true' : undefined}
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold border border-solid px-2 py-0.5 rounded-full leading-none truncate max-w-full ${
                                  deptMeta
                                    ? deptMeta.badgeClass
                                    : 'text-slate-600 bg-slate-100 border-slate-200/80'
                                }`}
                              >
                                {deptMeta && (
                                  <span
                                    data-dept-fixed="true"
                                    className={`size-1.5 rounded-full shrink-0 ${deptMeta.dotClass}`}
                                  />
                                )}
                                {getDeptLabel(user.department)}
                              </span>
                            );
                          })()}
                          {!isEmployee && (
                            <span
                              className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border border-solid leading-none"
                              style={{ color: roleInfo.color, background: roleInfo.bg, borderColor: roleInfo.border }}
                            >
                              {roleInfo.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!isEmployee && stats.userJobCount > 0 && (
                      <div className="text-center px-2.5 py-1 rounded-lg bg-teal-50 border border-solid border-teal-200 shrink-0">
                        <div className="text-sm font-extrabold text-[#005f5a] leading-none">
                          {stats.userJobCount}
                        </div>
                        <div className="text-[9px] font-bold text-[#007a73] uppercase mt-0.5">job</div>
                      </div>
                    )}
                  </div>

                  {/* Khối thông tin liên hệ */}
                  <div className="rounded-lg px-3 py-2.5 flex flex-col gap-1.5 bg-slate-50/80 border border-solid border-slate-200/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-600 truncate">
                      <Mail className="size-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{user.email}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-slate-600">
                      <span className="flex items-center gap-2 min-w-0">
                        <Phone className="size-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-mono text-[12px]">{user.phone || 'Chưa có SĐT'}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {user.phone && (
                          <a
                            href={`tel:${user.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-solid border-emerald-200 transition-colors"
                            title="Bấm để gọi điện"
                          >
                            <Phone className="size-3" /> Gọi
                          </a>
                        )}
                        {getZaloOpenUrl(user.zaloUrl, user.phone) && (
                          <a
                            href={getZaloOpenUrl(user.zaloUrl, user.phone)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="no-underline hover:no-underline inline-flex items-center gap-1 text-[11px] font-bold !text-white bg-[#0068ff] hover:bg-[#0052cc] px-2 py-0.5 rounded-md border border-solid border-[#0052cc] shadow-sm transition-colors"
                            title="Mở trò chuyện / trang cá nhân trên Zalo"
                          >
                            <ZaloBadgeIcon className="size-3" /> Zalo
                          </a>
                        )}
                        {!isEmployee && user.bankName && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-solid border-slate-200">
                            <Landmark className="size-3 text-slate-500" />
                            {user.bankName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Thống kê tháng cho Quản lý / Thống Trị */}
                  {!isEmployee && (
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <div className="rounded-lg px-2.5 py-2 text-center bg-slate-50/70 border border-solid border-slate-200/80">
                        <div className="text-[10px] font-semibold text-slate-500 mb-0.5">
                          Job Tháng {selectedMonth}
                        </div>
                        <div className="font-bold text-xs text-slate-900">
                          {stats.userJobCount} <span className="font-normal text-[11px] text-slate-500">sự kiện</span>
                        </div>
                      </div>
                      <div className="rounded-lg px-2.5 py-2 text-center bg-slate-50/70 border border-solid border-slate-200/80">
                        <div className="text-[10px] font-semibold text-slate-500 mb-0.5">
                          Thù Lao Phát Sinh
                        </div>
                        <div className="font-bold text-xs truncate text-[#047857]">
                          {stats.totalVariable > 0 ? `+${formatVND(stats.totalVariable)}` : '0 đ'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer thẻ */}
                {isEmployee ? (
                  <div className="mt-auto px-4 py-2.5 bg-slate-50/50 border-0 border-t border-solid border-slate-100 flex items-center justify-between text-xs font-semibold text-[#007a73] group-hover:bg-teal-50/40 transition-colors">
                    <span>Xem hồ sơ & gọi thoại</span>
                    <ChevronRight className="size-3.5 text-slate-400 group-hover:text-[#007a73] group-hover:translate-x-0.5 transition-all" />
                  </div>
                ) : (
                  <div className="mt-auto px-4 py-2.5 bg-muted/45 border-0 border-t border-solid border-border/70 flex items-center justify-between text-xs font-semibold text-muted-foreground group-hover:text-primary group-hover:bg-primary/8 transition-colors">
                    <span>Xem các Job đã tham gia</span>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {canManage && (
                        isLocked ? (
                          <ConfirmDialog
                            title="Mở khóa tài khoản nhân sự này?"
                            description="Khôi phục quyền đăng nhập hệ thống cho nhân sự."
                            onConfirm={() => handleToggleUserStatus(user, true)}
                            okText="Mở khóa"
                            cancelText="Hủy"
                          >
                            <Button
                              variant="outline"
                              size="xs"
                              className="!text-[11px] !text-emerald-700 !border-emerald-300 !bg-emerald-50"
                            >
                              <Unlock data-icon="inline-start" />
                              Mở khóa
                            </Button>
                          </ConfirmDialog>
                        ) : (
                          <ConfirmDialog
                            title={`Xóa (Khóa trạng thái) "${user.name}"?`}
                            description="Chỉ chuyển trạng thái sang Đã khóa (không thể đăng nhập), giữ nguyên lịch sử dữ liệu."
                            onConfirm={() => handleToggleUserStatus(user, false)}
                            okText="Xóa (Khóa)"
                            cancelText="Hủy"
                            danger
                          >
                            <Button
                              variant="outline"
                              size="xs"
                              danger
                              className="!text-[11px]"
                              title="Xóa (Chuyển trạng thái khóa tài khoản)"
                            >
                              <Trash2 data-icon="inline-start" />
                              Xóa
                            </Button>
                          </ConfirmDialog>
                        )
                      )}
                      <ChevronRight className="size-3.5 text-slate-400 group-hover:text-[#007a73] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
        {totalCardPages > 1 && (
          <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
            <CardContent className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-600">
                Hiển thị{' '}
                <strong className="text-slate-900">
                  {(safeCardPage - 1) * CARD_PAGE_SIZE + 1}–
                  {Math.min(safeCardPage * CARD_PAGE_SIZE, filteredUsers.length)}
                </strong>{' '}
                / <strong className="text-slate-900">{filteredUsers.length}</strong> nhân sự
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeCardPage <= 1}
                  onClick={() => setCardPage((p) => Math.max(1, p - 1))}
                  className="h-8 text-xs"
                >
                  Trang trước
                </Button>
                <span className="px-2.5 text-xs font-bold text-slate-700 tabular-nums">
                  {safeCardPage} / {totalCardPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeCardPage >= totalCardPages}
                  onClick={() => setCardPage((p) => Math.min(totalCardPages, p + 1))}
                  className="h-8 text-xs"
                >
                  Trang sau
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        </div>
      )}
      </div>
      )}

      <Drawer
        swipeDirection="right"
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
      >
        <DrawerContent
          className={
            isEmployee
              ? 'w-full rounded-none sm:rounded-l-xl sm:max-w-[460px]'
              : 'w-full rounded-none sm:rounded-l-xl sm:max-w-[700px]'
          }
        >
          {selectedUser && (
            <DrawerHeader className="px-4 py-3 sm:px-5 sm:py-4 pr-12 border-0 border-b border-solid border-slate-200 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="size-10 border-2 border-solid border-[#007a73]/25 shrink-0">
                  <AvatarImage src={selectedUser.avatarUrl || undefined} alt={selectedUser.name} />
                  <AvatarFallback className="bg-teal-50 text-[#007a73] font-bold text-xs">
                    {getInitials(selectedUser.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <DrawerTitle className="font-bold text-slate-800 text-sm sm:text-base leading-tight truncate">
                    {selectedUser.name}
                  </DrawerTitle>
                  <DrawerDescription className="text-[11px] sm:text-xs text-slate-500 font-normal mt-0.5 truncate">
                    {getDeptLabel(selectedUser.department)} · {selectedUser.email}
                  </DrawerDescription>
                </div>
              </div>
            </DrawerHeader>
          )}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 bg-[#f8fafc]">
            {selectedUser && (
              isEmployee ? (
                <div className="flex flex-col gap-3.5 sm:gap-4">
                  <div className="bg-white rounded-2xl border border-solid border-slate-200 p-4 sm:p-6 text-center shadow-xs">
                    <div className="size-16 sm:size-24 rounded-full bg-[#007a73] text-white border-2 border-solid border-[#005f5a] flex items-center justify-center font-bold text-xl sm:text-3xl mx-auto overflow-hidden shadow-sm">
                      {selectedUser.avatarUrl ? (
                        <img src={selectedUser.avatarUrl} alt={selectedUser.name} className="size-full object-cover" />
                      ) : (
                        getInitials(selectedUser.name)
                      )}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-3 m-0" style={{ fontFamily: 'var(--font-display)' }}>
                      {selectedUser.name}
                    </h3>
                    {(() => {
                      const deptMeta = getDepartmentBrandMeta(selectedUser.department);
                      if (deptMeta) {
                        return (
                          <div className="mt-1.5 flex justify-center">
                            <span
                              data-dept-fixed="true"
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${deptMeta.badgeClass}`}
                            >
                              <span
                                data-dept-fixed="true"
                                className={`size-2 rounded-full ${deptMeta.dotClass}`}
                              />
                              {getDeptLabel(selectedUser.department)}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div className="text-xs sm:text-sm font-semibold text-[#007a73] mt-0.5">
                          {getDeptLabel(selectedUser.department)}
                        </div>
                      );
                    })()}

                    <div className="mt-4 sm:mt-6 flex flex-col gap-2.5">
                      {selectedUser.phone ? (
                        <a
                          href={`tel:${selectedUser.phone}`}
                          className="no-underline hover:no-underline inline-flex items-center justify-center gap-2 w-full py-2.5 sm:py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white font-bold text-sm sm:text-base border border-solid border-emerald-700 shadow-sm transition-all active:scale-98"
                        >
                          <Phone className="size-4 sm:size-5" /> Gọi Điện Ngay: {selectedUser.phone}
                        </a>
                      ) : (
                        <div className="py-2.5 px-4 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium border border-solid border-slate-200">
                          Chưa cập nhật số điện thoại
                        </div>
                      )}

                      {getZaloOpenUrl(selectedUser.zaloUrl, selectedUser.phone) ? (
                        <a
                          href={getZaloOpenUrl(selectedUser.zaloUrl, selectedUser.phone)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="no-underline hover:no-underline inline-flex items-center justify-center gap-2 w-full py-2.5 sm:py-3.5 px-4 rounded-xl bg-[#0068ff] hover:bg-[#0052cc] !text-white font-bold text-sm sm:text-base border border-solid border-[#0052cc] shadow-sm transition-all active:scale-98"
                        >
                          <ZaloBadgeIcon className="size-4 sm:size-5" /> Mở Trang Cá Nhân Zalo
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toast.info('Nhân sự này chưa cập nhật link trang cá nhân Zalo!')}
                          className="inline-flex items-center justify-center gap-2 w-full py-2.5 sm:py-3.5 px-4 rounded-xl bg-[#0068ff] hover:bg-[#0052cc] !text-white font-bold text-sm sm:text-base border border-solid border-[#0052cc] shadow-sm transition-all cursor-pointer"
                        >
                          <ZaloBadgeIcon className="size-4 sm:size-5" /> Mở Trang Cá Nhân Zalo
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-solid border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-2 border-0 border-b border-solid border-slate-100">
                      Hồ Sơ Thành Viên Media
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs py-0.5">
                      <span className="text-slate-500 flex items-center gap-2 shrink-0">
                        <UserIcon className="size-3.5 text-slate-400" /> Họ và tên
                      </span>
                      <span className="font-bold text-slate-800 text-xs sm:text-sm text-right truncate">
                        {selectedUser.name}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs py-0.5">
                      <span className="text-slate-500 flex items-center gap-2 shrink-0">
                        <Users className="size-3.5 text-slate-400" /> Ban chuyên môn
                      </span>
                      {(() => {
                        const deptMeta = getDepartmentBrandMeta(selectedUser.department);
                        if (deptMeta) {
                          return (
                            <span
                              data-dept-fixed="true"
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${deptMeta.badgeClass}`}
                            >
                              <span
                                data-dept-fixed="true"
                                className={`size-1.5 rounded-full ${deptMeta.dotClass}`}
                              />
                              {getDeptLabel(selectedUser.department)}
                            </span>
                          );
                        }
                        return (
                          <span className="font-bold text-[#007a73] text-right">
                            {getDeptLabel(selectedUser.department)}
                          </span>
                        );
                      })()}
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs py-0.5">
                      <span className="text-slate-500 flex items-center gap-2 shrink-0">
                        <Phone className="size-3.5 text-slate-400" /> Số điện thoại
                      </span>
                      <span className="font-mono font-bold text-slate-800">
                        {selectedUser.phone ? (
                          <a href={`tel:${selectedUser.phone}`} className="text-emerald-700 hover:underline">
                            {selectedUser.phone}
                          </a>
                        ) : (
                          'Chưa cập nhật'
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs py-0.5">
                      <span className="text-slate-500 flex items-center gap-2 shrink-0">
                        <Mail className="size-3.5 text-slate-400" /> Email công vụ
                      </span>
                      <span className="font-semibold text-slate-800 truncate max-w-[190px] sm:max-w-[240px]">
                        <a href={`mailto:${selectedUser.email}`} className="text-[#007a73] hover:underline">
                          {selectedUser.email}
                        </a>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs py-0.5">
                      <span className="text-slate-500 flex items-center gap-2 shrink-0">
                        <Link2 className="size-3.5 text-slate-400" /> Zalo cá nhân
                      </span>
                      <span className="inline-flex items-center gap-2">
                        {(() => {
                          const primaryHref = getZaloOpenUrl(selectedUser.zaloUrl, selectedUser.phone);
                          const qrHref = selectedUser.zaloUrl ? normalizeZaloUrl(selectedUser.zaloUrl) : '';
                          if (!primaryHref) {
                            return <span className="text-slate-400">Chưa cập nhật</span>;
                          }
                          return (
                            <>
                              <a
                                href={primaryHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#0068ff] hover:underline"
                              >
                                <ZaloBadgeIcon className="size-3.5" /> Mở Zalo
                              </a>
                              {qrHref && qrHref !== primaryHref && (
                                <a
                                  href={qrHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-[#0068ff] hover:underline"
                                  title="Mở link mã QR Zalo (dùng khi quét bằng điện thoại)"
                                >
                                  <QrCode className="size-3" /> QR
                                </a>
                              )}
                            </>
                          );
                        })()}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5 sm:gap-4">
                  <div className="bg-white rounded-xl border border-solid border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-3 sm:p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="flex-1 min-w-[135px] sm:flex-none">
                            <div className="text-[10px] sm:text-[11px] text-slate-400 mb-1 font-semibold uppercase tracking-wide">
                              Kỳ Chấm Công
                            </div>
                            <MonthPicker
                              month={selectedMonth}
                              year={selectedYear}
                              onChange={(m, y) => {
                                setSelectedMonth(m);
                                setSelectedYear(y);
                              }}
                              className="w-full sm:w-44 h-8 sm:h-9 font-bold"
                            />
                          </div>
                          {(currentUser?.role === 'SUPER_ADMIN' ||
                            (currentUser?.role === 'ADMIN' && selectedUser.role === 'EMPLOYEE')) && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditUserModal(selectedUser)}
                                className="h-8 sm:h-9 text-xs font-semibold text-[#007a73] border border-solid border-[#99f6e4] bg-[#f0fdfa]"
                              >
                                <Pencil data-icon="inline-start" />
                                Sửa hồ sơ
                              </Button>
                              {canLockOrEditUser(selectedUser) && (
                                selectedUser.isActive === false ? (
                                  <ConfirmDialog
                                    title="Mở khóa tài khoản nhân sự này?"
                                    description="Nhân sự này sẽ có thể đăng nhập lại vào hệ thống."
                                    onConfirm={() => handleToggleUserStatus(selectedUser, true)}
                                    okText="Mở khóa"
                                    cancelText="Hủy"
                                  >
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-8 sm:h-9 text-xs font-semibold text-emerald-700 border border-solid border-emerald-300 bg-emerald-50"
                                    >
                                      <Unlock data-icon="inline-start" />
                                      Mở khóa TK
                                    </Button>
                                  </ConfirmDialog>
                                ) : (
                                  <ConfirmDialog
                                    title={`Xóa (Khóa trạng thái) "${selectedUser.name}"?`}
                                    description="Tài khoản sẽ chuyển sang trạng thái Đã khóa (ngừng hoạt động) và không thể đăng nhập, nhưng giữ nguyên lịch sử dữ liệu."
                                    onConfirm={() => handleToggleUserStatus(selectedUser, false)}
                                    okText="Xóa (Khóa tài khoản)"
                                    cancelText="Hủy"
                                    danger
                                  >
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      danger
                                      className="h-8 sm:h-9 text-xs font-semibold"
                                    >
                                      <Lock data-icon="inline-start" />
                                      Khóa TK
                                    </Button>
                                  </ConfirmDialog>
                                )
                              )}
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-3 rounded-xl bg-slate-50/80 sm:bg-transparent border border-solid border-slate-200 sm:border-0 p-2.5 sm:p-0 w-full sm:w-auto">
                          {selectedUser.bankQRCode ? (
                            <div className="bg-white p-1 rounded-lg border border-solid border-slate-200 shadow-2xs flex flex-col items-center shrink-0">
                              <ImagePreview
                                src={selectedUser.bankQRCode}
                                alt="Mã QR Pay"
                                className="size-16 sm:size-[72px] rounded object-contain"
                              />
                              <span className="text-[9px] font-bold text-blue-700 mt-0.5 flex items-center gap-0.5">
                                <QrCode className="size-2.5" /> QR Pay
                              </span>
                            </div>
                          ) : (
                            <div className="border border-dashed border-slate-300 bg-white rounded-lg p-2 text-center text-[10px] text-slate-400 size-16 sm:size-[72px] flex flex-col items-center justify-center shrink-0">
                              <QrCode className="size-4 text-slate-300 mb-1" />
                              Chưa có QR
                            </div>
                          )}

                          <div className="min-w-0 flex-1 sm:text-right">
                            <div className="text-[10px] sm:text-[11px] text-slate-400 mb-0.5 font-semibold uppercase tracking-wide">
                              Tài Khoản Ngân Hàng
                            </div>
                            <div className="font-bold text-slate-800 text-xs sm:text-sm truncate">
                              {selectedUser.bankNumber
                                ? `${selectedUser.bankName} · ${selectedUser.bankNumber}`
                                : 'Chưa cập nhật tài khoản'}
                            </div>
                            <div className="text-[11px] text-slate-600 font-mono mt-0.5 font-bold truncate">
                              {selectedUser.bankHolder || selectedUser.name.toUpperCase()}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:justify-end">
                              {selectedUser.phone && (
                                <a
                                  href={`tel:${selectedUser.phone}`}
                                  className="no-underline hover:no-underline inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-solid border-emerald-200 transition-colors"
                                >
                                  <Phone className="size-3" /> {selectedUser.phone}
                                </a>
                              )}
                              {getZaloOpenUrl(selectedUser.zaloUrl, selectedUser.phone) && (
                                <a
                                  href={getZaloOpenUrl(selectedUser.zaloUrl, selectedUser.phone)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="no-underline hover:no-underline inline-flex items-center gap-1 text-[11px] font-bold !text-white bg-[#0068ff] hover:bg-[#0052cc] px-2.5 py-0.5 rounded-md border border-solid border-[#0052cc] shadow-sm transition-colors"
                                  title="Mở trò chuyện / trang cá nhân trên Zalo"
                                >
                                  <ZaloBadgeIcon className="size-3" /> Mở Zalo
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const stats = getUserMonthStats(selectedUser.id);
                        return (
                          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                            {[
                              {
                                label: 'Lương Cứng',
                                value: formatVND(stats.fixedSalary || selectedUser.baseSalary),
                                boxCls: 'bg-slate-50 border-slate-200 text-slate-800',
                              },
                              {
                                label: `Phát Sinh (${userJobs.length})`,
                                value: `+${formatVND(stats.totalVariable)}`,
                                boxCls: 'bg-teal-50/60 border-teal-200/80 text-[#007a73]',
                              },
                              {
                                label: `Tổng T${selectedMonth}`,
                                value: formatVND(stats.totalMonthIncome),
                                boxCls: 'bg-amber-50/70 border-amber-200/80 text-amber-800',
                              },
                            ].map((m, i) => (
                              <div
                                key={i}
                                className={`rounded-lg px-2 py-2 sm:p-2.5 text-center border border-solid min-w-0 ${m.boxCls}`}
                              >
                                <div className="text-[10px] font-medium text-slate-500 mb-0.5 truncate">{m.label}</div>
                                <div className="font-bold text-[11px] sm:text-sm tabular-nums truncate">{m.value}</div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <Calendar className="size-4 text-[#00529b] shrink-0" />
                        <span className="font-black text-slate-800 text-xs sm:text-sm truncate">
                          Job Đã Chạy — Tháng {selectedMonth}/{selectedYear}
                        </span>
                      </div>
                      <Badge variant="info" className="font-bold shrink-0">
                        {userJobs.length} sự kiện
                      </Badge>
                    </div>

                    {loadingUserJobs ? (
                      <div className="py-12 sm:py-16 text-center bg-white rounded-2xl border border-solid border-slate-100">
                        <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                          <Spinner className="size-6 text-[#007a73]" />
                          <span className="text-xs font-medium">Đang tải lịch sử công việc...</span>
                        </div>
                      </div>
                    ) : userJobs.length === 0 ? (
                      <div className="py-10 sm:py-14 text-center bg-white rounded-2xl border border-dashed border-slate-200 flex flex-col items-center">
                        <Calendar className="size-7 sm:size-8 text-slate-300 mb-2" />
                        <div className="text-slate-400 text-xs sm:text-sm">Không có Job nào trong tháng {selectedMonth}/{selectedYear}</div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2.5 sm:gap-3">
                        {userJobs.map((job, jobIdx) => {
                          const myAssigns = job.assignments.filter((a) => a.userId === selectedUser.id);
                          const myTotalPay = myAssigns.reduce((sum, a) => sum + (Number(a.dailyPay) || 0), 0);
                          const myRolesText = myAssigns
                            .map((a) => a.roleTitle || getDeptLabel(a.role))
                            .join(' & ');
                          const crewCount = job.assignments.length;
                          const pal = JOB_PALETTES[jobIdx % JOB_PALETTES.length];

                          return (
                            <div
                              key={job.id}
                              className="rounded-xl sm:rounded-2xl overflow-hidden hover:shadow-md transition-all"
                              style={{
                                background: pal.bg,
                                border: `1px solid ${pal.divider}`,
                              }}
                            >
                              <div className="p-3 sm:p-4">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                                      <Badge
                                        variant="default"
                                        className="text-[10px] py-0 px-2 font-black"
                                        style={{ background: pal.borderL, color: 'white' }}
                                      >
                                        #{jobIdx + 1}
                                      </Badge>
                                      <Badge
                                        variant={job.status === 'COMPLETED' ? 'success' : 'info'}
                                        className="text-[10px] py-0 px-2 font-semibold"
                                      >
                                        {job.status === 'COMPLETED' ? '✓ Đã nghiệm thu' : 'Đang triển khai'}
                                      </Badge>
                                    </div>

                                    <div className="font-black text-slate-800 text-xs sm:text-sm leading-snug mb-1.5 sm:mb-2">
                                      {job.title}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs">
                                      <span
                                        className="font-semibold px-2 py-0.5 rounded-lg"
                                        style={{ background: pal.dateBg, color: pal.dateText }}
                                      >
                                        {dayjs(job.date).format('DD/MM/YYYY')}
                                      </span>
                                      {job.shiftTime && (
                                        <span className="text-slate-500">{job.shiftTime}</span>
                                      )}
                                      {job.location && (
                                        <span className="text-slate-500 truncate max-w-[160px] sm:max-w-[200px]">{job.location}</span>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className="text-center px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl shrink-0"
                                    style={{ background: pal.payBg, border: `1px solid ${pal.divider}` }}
                                  >
                                    <div className="text-[9px] font-semibold mb-0.5" style={{ color: pal.payText, opacity: 0.7 }}>
                                      THÙ LAO{myAssigns.length > 1 ? ` (${myAssigns.length})` : ''}
                                    </div>
                                    <div className="font-black text-xs sm:text-sm leading-none tabular-nums" style={{ color: pal.payText }}>
                                      +{formatVND(myTotalPay)}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  className="mt-2.5 pt-2.5 sm:mt-3 sm:pt-3 flex flex-wrap items-center justify-between gap-2"
                                  style={{ borderTop: `1px dashed ${pal.divider}` }}
                                >
                                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs min-w-0">
                                    <span className="text-slate-500 shrink-0">Vai trò:</span>
                                    <Badge
                                      variant="secondary"
                                      className="font-bold text-[10px] sm:text-[11px] truncate max-w-[170px] sm:max-w-none"
                                      style={{ background: pal.dateBg, color: pal.dateText, borderColor: pal.divider }}
                                    >
                                      {myRolesText || 'Thành viên'}
                                    </Badge>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleOpenJobDetails(job); }}
                                    className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl transition-all hover:shadow-sm active:scale-95 border-0 cursor-pointer shrink-0"
                                    style={{ background: pal.borderL, color: 'white' }}
                                  >
                                    <Users className="size-3.5" />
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
              )
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Dialog Chi Tiết Job */}
      <Dialog open={isJobModalVisible} onOpenChange={setIsJobModalVisible}>
        <DialogContent className="sm:max-w-[740px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            {selectedJob ? (
              <div className="flex items-center gap-3">
                <div
                  className="size-10 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: '#007a73' }}
                >
                  <Calendar className="size-5" />
                </div>
                <div>
                  <DialogTitle className="font-black text-slate-800 text-base leading-tight">
                    {selectedJob.title}
                  </DialogTitle>
                  <div className="text-xs text-slate-400 font-normal mt-0.5">
                    {dayjs(selectedJob.date).format('DD/MM/YYYY')}
                    {selectedJob.shiftTime && ` · ${selectedJob.shiftTime}`}
                  </div>
                </div>
              </div>
            ) : (
              <DialogTitle>Chi tiết Job</DialogTitle>
            )}
          </DialogHeader>

          {selectedJob && (
            <div className="flex flex-col gap-5 py-1">
              <div
                className="rounded-2xl p-4"
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-400 mb-1">Chiến dịch / Dự án</div>
                    <div className="font-bold text-slate-700">{selectedJob.campaign?.name || 'Sự kiện thường quy UTH-TV'}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 mb-1">Khung giờ tác nghiệp</div>
                    <div className="font-bold text-slate-700 flex items-center gap-1">
                      <Clock className="size-3.5 text-slate-400" />
                      {selectedJob.shiftTime || 'Cả ngày'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 mb-1">Địa điểm</div>
                    <div className="font-bold text-slate-700 flex items-center gap-1">
                      <MapPin className="size-3.5 text-slate-400" />
                      {selectedJob.location || 'Khuôn viên UTH'}
                    </div>
                  </div>
                </div>
                {selectedJob.description && (
                  <div
                    className="mt-3 pt-3 text-xs text-slate-500 italic"
                    style={{ borderTop: '1px solid #e2e8f0' }}
                  >
                    {selectedJob.description}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-[#00529b] shrink-0" />
                    <span className="font-black text-slate-800 text-xs sm:text-sm">
                      Ekip Cùng Chạy ({selectedJob.assignments.length} thành viên)
                    </span>
                  </div>
                  <span className="text-xs font-bold tabular-nums" style={{ color: '#059669' }}>
                    Tổng quỹ: {formatVND(selectedJob.assignments.reduce((s, a) => s + a.dailyPay, 0))}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {selectedJob.assignments.map((assignment, idx) => {
                    const assignedUser = assignment.user;
                    const isMe = assignedUser?.id === selectedUser?.id;
                    const pal = JOB_PALETTES[idx % JOB_PALETTES.length];

                    return (
                      <div
                        key={assignment.id}
                        className="rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-2 transition-all"
                        style={
                          isMe
                            ? { background: '#eff6ff', border: '1.5px solid #93c5fd' }
                            : { background: 'white', border: '1px solid #f1f5f9' }
                        }
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <div className="size-8 rounded-full bg-slate-100 text-slate-700 border border-solid border-slate-200 flex items-center justify-center font-bold text-xs shrink-0">
                            {assignedUser?.name.split(' ').slice(-1)[0]?.[0] || '?'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{assignedUser?.name}</span>
                              {isMe && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: '#1d4ed8', color: 'white' }}>
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span className="text-slate-400 truncate">{getDeptLabel(assignedUser?.department)}</span>
                              <span style={{ color: '#94a3b8' }}>·</span>
                              <span
                                className="font-semibold truncate"
                                style={{ color: pal.borderL }}
                              >
                                {assignment.roleTitle || assignment.role}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-[9px] text-slate-400 mb-0.5">Thù lao</div>
                            <div className="font-black text-xs tabular-nums" style={{ color: '#059669' }}>
                              +{formatVND(assignment.dailyPay)}
                            </div>
                          </div>

                          {!isMe && assignedUser && (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="outline"
                                    size="xs"
                                    onClick={() => {
                                      const full = users.find((u) => u.id === assignedUser.id);
                                      if (full) handleSwitchToMember(full);
                                    }}
                                    className="border border-solid border-slate-200 text-slate-600 text-[11px]"
                                  >
                                    <UserIcon data-icon="inline-start" />
                                    <span className="hidden sm:inline">Hồ Sơ</span>
                                  </Button>
                                }
                              />
                              <TooltipContent>Xem hồ sơ {assignedUser.name}</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedJob.deviceAssignments && selectedJob.deviceAssignments.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Video className="size-4 text-amber-600" />
                    <span className="font-black text-slate-800 text-sm">
                      Thiết Bị Điều Phối ({selectedJob.deviceAssignments.length} máy)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedJob.deviceAssignments.map((da) => (
                      <div
                        key={da.id}
                        className="p-3 rounded-xl text-xs"
                        style={{ background: '#fffbeb', border: '1px solid #fde68a' }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-slate-800">{da.device?.code}</span>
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

              {selectedJob.deliverables && selectedJob.deliverables.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Link2 className="size-4 text-[#007a73]" />
                    <span className="font-black text-slate-800 text-sm">
                      Sản Phẩm Media Bàn Giao ({selectedJob.deliverables.length} ấn phẩm)
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {selectedJob.deliverables.map((d) => (
                      <div
                        key={d.id}
                        className="p-3 rounded-xl text-xs flex items-center justify-between"
                        style={{ background: '#f0fdfa', border: '1px solid #99f6e4' }}
                      >
                        <div>
                          <div className="font-bold text-slate-800">{d.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Trạng thái: <span className="font-semibold text-[#007a73]">{d.status}</span>
                            {d.editor?.name ? ` · Dựng: ${d.editor.name}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={d.driveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-[#007a73] font-semibold hover:bg-teal-50"
                          >
                            <Link2 className="size-3.5" /> Drive
                          </a>
                          {d.publishedUrl && (
                            <a
                              href={d.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-600 font-semibold hover:bg-blue-50"
                            >
                              <Globe className="size-3.5" /> Bài đăng
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="default"
              onClick={() => setIsJobModalVisible(false)}
              style={{ background: '#00529b', borderColor: '#00529b' }}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Thêm Nhân Viên Mới */}
      <Dialog
        open={isAddUserModalVisible}
        onOpenChange={(open) => {
          setIsAddUserModalVisible(open);
          if (!open) formAddUser.resetFields();
        }}
      >
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="size-4 text-emerald-600" />
              <span>Thêm Nhân Viên Mới</span>
            </DialogTitle>
          </DialogHeader>

          <Form
            form={formAddUser}
            layout="vertical"
            autoComplete="off"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
              <Form.Item
                name="name"
                label="Họ và Tên"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
              >
                <Input className="h-8 text-xs" placeholder="VD: Nguyễn Văn A" autoComplete="off" />
              </Form.Item>

              <Form.Item name="phone" label="Số Điện Thoại">
                <Input className="h-8 text-xs" placeholder="VD: 0901234567" autoComplete="off" />
              </Form.Item>

              <Form.Item
                name="email"
                label="Email Đăng Nhập"
                rules={[
                  { required: true, message: 'Vui lòng nhập email!' },
                  { type: 'email', message: 'Email không hợp lệ!' },
                ]}
              >
                <Input className="h-8 text-xs" placeholder="VD: nguyenvana@uth.edu.vn" autoComplete="new-password" />
              </Form.Item>

              <Form.Item
                name="password"
                label="Mật Khẩu Khởi Tạo"
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu!' },
                  { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự!' },
                ]}
              >
                <PasswordFieldInput placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)" />
              </Form.Item>

              <Form.Item
                name="department"
                label="Ban / Bộ Phận Làm Việc (Có thể chọn nhiều ban)"
                initialValue={['TECHNICAL']}
                rules={[{ required: true, message: 'Vui lòng chọn ít nhất một bộ phận làm việc!' }]}
              >
                <SelectField
                  mode="multiple"
                  placeholder="Chọn các ban / bộ phận làm việc"
                  options={[
                    { value: 'TECHNICAL', label: 'Ban Kỹ Thuật (Quay, Dựng, Thiết kế)' },
                    { value: 'CONTENT', label: 'Ban Biên Tập (Content, Kịch bản, MC)' },
                    { value: 'LOGISTICS', label: 'Ban Hậu Cần (Sản xuất, Đạo cụ)' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="role"
                label="Vai Trò Hệ Thống"
                initialValue="EMPLOYEE"
                rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
              >
                <SelectField
                  placeholder="Chọn vai trò"
                  options={[
                    { value: 'EMPLOYEE', label: 'Nhân Viên / CTV' },
                    ...(currentUser?.role === 'SUPER_ADMIN'
                      ? [
                          { value: 'ADMIN', label: 'Ban Quản Lý (Admin)' },
                          { value: 'SUPER_ADMIN', label: 'Thống Trị (Super Admin - Không nhận lương)' },
                        ]
                      : []),
                  ]}
                />
              </Form.Item>

              <Form.Item
                noStyle
                shouldUpdate={(prev, curr) => prev.role !== curr.role}
              >
                {({ getFieldValue }) => {
                  const isSuperRole = getFieldValue('role') === 'SUPER_ADMIN';
                  return (
                    <Form.Item
                      name="baseSalary"
                      label="Lương Cứng Mặc Định (VNĐ)"
                      initialValue={0}
                    >
                      <NumberInput
                        disabled={isSuperRole}
                        min={0}
                        step={100000}
                        thousandSeparator
                        placeholder="VD: 1,500,000"
                        addonAfter="₫"
                      />
                    </Form.Item>
                  );
                }}
              </Form.Item>
            </div>

            <div className="border-t pt-4 mt-1">
              <div className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Landmark className="size-4 text-blue-600" />
                Thông Tin Ngân Hàng (Tùy chọn)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Form.Item name="bankName" label="Ngân Hàng">
                  <SelectField
                    showSearch
                    allowClear
                    placeholder="Chọn ngân hàng"
                    options={
                      banks.length > 0
                        ? banks.map((b) => ({
                            value: b.shortName || b.code,
                            label: `${b.shortName || b.code} - ${b.name}`,
                          }))
                        : VIETNAM_BANKS.map((b) => ({
                            value: b.name,
                            label: b.name,
                          }))
                    }
                  />
                </Form.Item>

                <Form.Item name="bankNumber" label="Số Tài Khoản">
                  <Input className="h-8 text-xs" placeholder="VD: 0123456789" />
                </Form.Item>

                <Form.Item name="bankHolder" label="Tên Chủ TK (IN HOA)">
                  <Input
                    className="h-8 text-xs uppercase"
                    placeholder="VD: NGUYEN VAN A"
                    onChange={(e) =>
                      formAddUser.setFieldsValue({ bankHolder: e.target.value.toUpperCase() })
                    }
                  />
                </Form.Item>
              </div>
            </div>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isAddingUser}
              onClick={() => {
                setIsAddUserModalVisible(false);
                formAddUser.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button variant="default" loading={isAddingUser} onClick={handleAddUser}>
              Thêm Nhân Viên
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chỉnh Sửa Hồ Sơ */}
      <Dialog
        open={isEditUserModalVisible}
        onOpenChange={(open) => {
          if (!open && !isEditingUser) setIsEditUserModalVisible(false);
        }}
      >
        <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-4 text-[#007a73]" />
              <span>Chỉnh Sửa Hồ Sơ & Phân Quyền — {selectedUser?.name}</span>
            </DialogTitle>
          </DialogHeader>

          <Form form={formEditUser} layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
              <Form.Item
                name="name"
                label="Họ và Tên"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
              >
                <Input className="h-8 text-xs" />
              </Form.Item>

              <Form.Item name="phone" label="Số Điện Thoại">
                <Input className="h-8 text-xs" placeholder="VD: 0901234567" />
              </Form.Item>

              <Form.Item
                name="zaloUrl"
                label="Mã QR Trang Cá Nhân Zalo (Tự giải mã lấy link)"
                className="sm:col-span-2"
                rules={[
                  {
                    validator: async (_, val) => {
                      if (val && String(val).trim() && !isValidZaloUrl(String(val))) {
                        throw new Error('Link Zalo không hợp lệ, vui lòng tải lại ảnh QR Zalo cá nhân!');
                      }
                    },
                  },
                ]}
              >
                <ZaloQrDecodeField allowClear />
              </Form.Item>

              <Form.Item name="email" label="Email Công Vụ (Cố định)">
                <Input disabled className="h-8 text-xs bg-slate-50 text-slate-500" />
              </Form.Item>

              <Form.Item name="isActive" label="Trạng Thái Tài Khoản">
                <SelectField
                  disabled={selectedUser?.id === currentUser?.id}
                  options={[
                    { value: true, label: 'Đang hoạt động' },
                    { value: false, label: 'Đã khóa (Ngừng hoạt động)' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="department"
                label="Ban / Bộ Phận Làm Việc (Có thể chọn nhiều ban)"
                rules={[{ required: true, message: 'Vui lòng chọn ít nhất một bộ phận làm việc!' }]}
              >
                <SelectField
                  mode="multiple"
                  placeholder="Chọn các ban / bộ phận làm việc"
                  options={[
                    { value: 'TECHNICAL', label: 'Ban Kỹ Thuật (Quay, Dựng, Thiết kế)' },
                    { value: 'CONTENT', label: 'Ban Biên Tập (Content, Kịch bản, MC)' },
                    { value: 'LOGISTICS', label: 'Ban Hậu Cần (Sản xuất, Đạo cụ)' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="role"
                label="Vai Trò Hệ Thống"
                rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
              >
                <SelectField
                  disabled={currentUser?.role !== 'SUPER_ADMIN' || selectedUser?.id === currentUser?.id}
                  options={[
                    { value: 'EMPLOYEE', label: 'Thành Viên / CTV (EMPLOYEE)' },
                    { value: 'ADMIN', label: 'Ban Quản Lý (ADMIN)' },
                    { value: 'SUPER_ADMIN', label: 'Thống Trị (SUPER_ADMIN)' },
                  ]}
                />
              </Form.Item>

              <Form.Item name="baseSalary" label="Lương Cứng Mặc Định (VNĐ)">
                <NumberInput
                  min={0}
                  step={100000}
                  thousandSeparator
                  addonAfter="₫"
                  disabled={currentUser?.role !== 'SUPER_ADMIN' && selectedUser?.role === 'ADMIN'}
                />
              </Form.Item>
            </div>

            <div className="border-t pt-4 mt-1">
              <div className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Landmark className="size-4 text-blue-600" />
                Thông Tin Ngân Hàng Nhận Lương
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Form.Item name="bankName" label="Ngân Hàng">
                  <SelectField
                    showSearch
                    allowClear
                    placeholder="Chọn ngân hàng"
                    options={
                      banks.length > 0
                        ? banks.map((b) => ({
                            value: b.shortName || b.code,
                            label: `${b.shortName || b.code} - ${b.name}`,
                          }))
                        : VIETNAM_BANKS.map((b) => ({
                            value: b.code,
                            label: `${b.code} - ${b.name}`,
                          }))
                    }
                  />
                </Form.Item>

                <Form.Item name="bankNumber" label="Số Tài Khoản">
                  <Input className="h-8 text-xs" placeholder="VD: 0123456789" />
                </Form.Item>

                <Form.Item name="bankHolder" label="Tên Chủ TK (IN HOA)">
                  <Input
                    className="h-8 text-xs uppercase"
                    placeholder="VD: NGUYEN VAN A"
                    onChange={(e) =>
                      formEditUser.setFieldsValue({ bankHolder: e.target.value.toUpperCase() })
                    }
                  />
                </Form.Item>
              </div>
            </div>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isEditingUser}
              onClick={() => setIsEditUserModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isEditingUser}
              disabled={isEditingUser}
              onClick={handleEditUser}
            >
              {isEditingUser ? 'Đang lưu...' : 'Lưu Thay Đổi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
