import { imageLink } from '@/utils/r2Images';
import React, { useState, useMemo, useDeferredValue, useRef } from 'react';
import { getInitials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ButtonGroup, ButtonGroupText } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { MonthPicker } from '@/components/ui/date-picker';
import { Form } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DataTable } from '@/components/ui/data-table';
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
import {
  FileSpreadsheet,
  CheckCircle2,
  Lock,
  Unlock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Calendar,
  LayoutGrid,
  Table2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Zap,
  MapPin,
  Clock,
  Printer,
  X,
} from 'lucide-react';
import { MatrixResponse, MatrixRow, User } from '../../models/entities';
import dayjs from 'dayjs';
import {
  payrollApi,
  jobsApi,
  userHasDepartment,
  parseUserDepartments,
  formatUserDepartmentsLabel,
  calculateJobPayWithDeviceAllowance,
} from '../../controllers';
import './MatrixHeader.css';
import './MatrixTable.css';

interface SelectedJobForPay {
  row: MatrixRow;
  assignmentId: string;
  jobId: string;
  jobTitle: string;
  dateLabel: string;
  role: string;
  dailyPay: number;
  status: string;
  hasPersonalDevice?: boolean;
  checkInAt?: string;
  checkInLocation?: string;
  checkInProofUrl?: string;
  checkOutAt?: string;
  checkOutLocation?: string;
  checkOutProofUrl?: string;
  isSuperAdminOverride?: boolean;
}

interface MatrixPayrollProps {
  data: MatrixResponse | null;
  loading: boolean;
  currentUser: User | null;
  onRefresh: () => void;
  onSelectPeriod: (month: number, year: number) => void;
}

const DEPT_META: Record<string, { label: string; short: string; color: string; bg: string }> = {
  ALL: { label: 'Tất cả bộ phận', short: 'Tất cả', color: '#007a73', bg: '#f0fdfa' },
  TECHNICAL: { label: 'Kỹ thuật / Quay dựng', short: 'Kỹ thuật', color: '#1D5FA7', bg: '#EFF6FF' },
  CONTENT: { label: 'Biên tập / Content', short: 'Biên tập', color: '#C86419', bg: '#FFF4EB' },
  MC: { label: 'Dẫn chương trình (MC)', short: 'MC', color: '#C86419', bg: '#FFF4EB' },
  DESIGN: { label: 'Thiết kế ấn phẩm', short: 'Thiết kế', color: '#1D5FA7', bg: '#EFF6FF' },
  LOGISTICS: { label: 'Hậu cần / Sản xuất', short: 'Hậu cần', color: '#0D9488', bg: '#F0FDFA' },
};

export const MatrixPayroll: React.FC<MatrixPayrollProps> = ({
  data,
  loading,
  currentUser,
  onRefresh,
  onSelectPeriod,
}) => {
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isAdmin = currentUser?.role === 'ADMIN' || isSuperAdmin;
  const isEmployee = currentUser?.role === 'EMPLOYEE';

  const [selectedUserForSalary, setSelectedUserForSalary] = useState<MatrixRow | null>(null);
  const [selectedJobForPay, setSelectedJobForPay] = useState<SelectedJobForPay | null>(null);
  const [payslipRow, setPayslipRow] = useState<MatrixRow | null>(null);
  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);
  const [isJobPayModalVisible, setIsJobPayModalVisible] = useState(false);
  const [isDirectPayoutModalVisible, setIsDirectPayoutModalVisible] = useState(false);
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const deferredSearchText = useDeferredValue(searchText);
  const [viewMode, setViewMode] = useState<'matrix' | 'daily' | 'board' | 'grid'>(isEmployee ? 'daily' : 'matrix');
  const [filterActiveDaysOnly, setFilterActiveDaysOnly] = useState<boolean>(true);
  const [filterHasActivityOnly, setFilterHasActivityOnly] = useState<boolean>(false);
  const [jumpJobId, setJumpJobId] = useState<string | undefined>(undefined);
  const matrixTableWrapRef = useRef<HTMLDivElement | null>(null);
  const [formSalary] = Form.useForm();
  const [formJobPay] = Form.useForm();
  const [formDirectPayout] = Form.useForm();

  const eligibleRows = useMemo(() => {
    const rows = (data?.rows || []).filter((r) => r.role !== 'SUPER_ADMIN');
    if (isEmployee) {
      return rows.filter((r) => r.userId === currentUser?.id);
    }
    return rows;
  }, [data?.rows, isEmployee, currentUser?.id]);

  const jobsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    (data?.jobs || []).forEach((j) => {
      const dStr = j.date || '';
      if (!map[dStr]) map[dStr] = [];
      map[dStr].push(j);
    });

    return Object.keys(map)
      .sort()
      .map((dateKey) => ({
        date: dateKey,
        dateLabel: dayjs(dateKey).isValid() ? dayjs(dateKey).format('DD/MM/YYYY') : dateKey,
        jobs: map[dateKey],
      }));
  }, [data?.jobs]);

  const allJobsFlat = useMemo(() => {
    return jobsByDate.flatMap((group) =>
      group.jobs.map((job) => ({
        ...job,
        dateLabel: group.dateLabel,
      }))
    );
  }, [jobsByDate]);

  const tamTransferTotal = useMemo(() => {
    return eligibleRows
      .filter((r) => (r.payoutSource || '').toLowerCase().includes('tâm'))
      .reduce((sum, r) => sum + (r.totalSalary || 0), 0);
  }, [eligibleRows]);

  const ngocTransferTotal = useMemo(() => {
    return eligibleRows
      .filter((r) => {
        const src = (r.payoutSource || '').toLowerCase();
        return src.includes('ngọc') || src === 'nc';
      })
      .reduce((sum, r) => sum + (r.totalSalary || 0), 0);
  }, [eligibleRows]);

  const otherTransferTotal = useMemo(() => {
    return eligibleRows
      .filter((r) => {
        const src = (r.payoutSource || '').toLowerCase();
        return !src.includes('tâm') && !src.includes('ngọc') && src !== 'nc';
      })
      .reduce((sum, r) => sum + (r.totalSalary || 0), 0);
  }, [eligibleRows]);

  const [isSubmittingDirectPayout, setIsSubmittingDirectPayout] = useState(false);

  const allDirectPayouts = useMemo(() => {
    const list: {
      id: string;
      userId: string;
      userName: string;
      row: MatrixRow;
      amount: number;
      reason: string;
      date?: string;
    }[] = [];
    eligibleRows.forEach((r) => {
      (r.directPayouts || []).forEach((dp: any) => {
        list.push({
          id: dp.id,
          userId: r.userId,
          userName: r.name,
          row: r,
          amount: Number(dp.amount) || 0,
          reason: dp.reason || 'Thưởng / Phụ cấp',
          date: dp.date,
        });
      });
    });
    return list;
  }, [eligibleRows]);

  const handlePrintPDF = () => {
    window.print();
  };

  const summaryGrandTotal = useMemo(() => {
    return eligibleRows.reduce((sum, r) => sum + (r.totalSalary || 0), 0);
  }, [eligibleRows]);

  const summaryFixed = useMemo(() => {
    return eligibleRows.reduce((sum, r) => sum + (r.fixedSalary || 0), 0);
  }, [eligibleRows]);

  const summaryVariable = useMemo(() => {
    return eligibleRows.reduce((sum, r) => sum + (r.totalVariablePay || 0), 0);
  }, [eligibleRows]);

  const summaryDirect = useMemo(() => {
    return eligibleRows.reduce((sum, r) => sum + (r.totalDirectPayout || 0), 0);
  }, [eligibleRows]);

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const formatShort = (num: number = 0) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}tr`;
    if (num >= 1000) return `${Math.round(num / 1000)}k`;
    return `${num}`;
  };

  const handleStepPeriod = (deltaMonths: number) => {
    if (!data) return;
    const next = dayjs(`${data.year}-${String(data.month).padStart(2, '0')}-01`).add(deltaMonths, 'month');
    onSelectPeriod(next.month() + 1, next.year());
  };

  const handleExportExcel = async () => {
    if (!data) return;
    toast.info('Đang tạo và tải file Excel bảng lương UTH-TV...');
    try {
      await payrollApi.exportExcel(data);
      toast.success('Đã xuất file Excel bảng lương thành công!');
    } catch (err: any) {
      toast.error(err?.message || 'Xuất file Excel thất bại!');
    }
  };

  const handleApprovePeriod = async () => {
    if (!data || !data.period) return;
    try {
      await payrollApi.approvePeriod(data.period.id, currentUser?.name || 'Admin');
      toast.success('Đã phê duyệt và khóa sổ bảng lương kỳ này! Mọi chỉnh sửa đã bị khóa.');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Duyệt bảng lương thất bại!');
    }
  };

  const handleReopenPeriod = async () => {
    if (!data || !data.period || !isSuperAdmin) return;
    try {
      await payrollApi.reopenPeriod(data.period.id);
      toast.success('Đã mở khóa bảng lương và chuyển về trạng thái Chưa duyệt!');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Mở khóa bảng lương thất bại!');
    }
  };

  const handleSaveFixedSalary = async () => {
    if (!data || !data.period || !selectedUserForSalary) return;
    if (Boolean(data.period.isLocked || data.period.status === 'APPROVED')) {
      toast.warning('Bảng lương kỳ này đã khóa sổ, không thể chỉnh sửa!');
      return;
    }
    if (!isSuperAdmin && selectedUserForSalary.role === 'ADMIN') {
      toast.error('Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin!');
      return;
    }
    try {
      const values = await formSalary.validateFields();
      await payrollApi.updateFixedSalary(
        data.period.id,
        selectedUserForSalary.userId,
        values.fixedSalary,
        values.payoutSource,
        values.delegateNote
      );
      toast.success(`Đã cập nhật lương cứng cho ${selectedUserForSalary.name}!`);
      setIsSalaryModalVisible(false);
      onRefresh();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Lưu thông tin thất bại!');
    }
  };

  const handleAddDirectPayout = async () => {
    if (!data || !data.period || isSubmittingDirectPayout) return;
    if (Boolean(data.period.isLocked || data.period.status === 'APPROVED')) {
      toast.warning('Bảng lương kỳ này đã khóa sổ, không thể thêm khoản chi!');
      return;
    }
    try {
      const values = await formDirectPayout.validateFields();
      const targetRow = (data.rows || []).find((r) => r.userId === values.userId);
      if (!isSuperAdmin && targetRow?.role === 'ADMIN') {
        toast.error('Chỉ Thống Trị mới có quyền thêm thưởng / khoản chi cho Admin!');
        return;
      }
      setIsSubmittingDirectPayout(true);
      await payrollApi.addDirectPayout(
        data.period.id,
        values.userId,
        values.amount,
        values.reason,
        values.date
      );
      toast.success('Đã thêm khoản chi trực tiếp / Thưởng sự kiện!');
      formDirectPayout.resetFields();
      setIsDirectPayoutModalVisible(false);
      onRefresh();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Thêm khoản chi thất bại!');
    } finally {
      setIsSubmittingDirectPayout(false);
    }
  };

  const handleDeleteDirectPayout = async (id: string, targetRow?: MatrixRow) => {
    if (Boolean(data?.period?.isLocked || data?.period?.status === 'APPROVED')) {
      toast.warning('Bảng lương kỳ này đã khóa sổ, không thể xóa khoản chi!');
      return;
    }
    if (targetRow && !isSuperAdmin && targetRow.role === 'ADMIN') {
      toast.error('Chỉ Thống Trị mới có quyền xóa thưởng / khoản chi của Admin!');
      return;
    }
    try {
      await payrollApi.deleteDirectPayout(id);
      toast.success('Đã xóa khoản chi!');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Xóa thất bại!');
    }
  };

  const handleOpenJobPayModal = (
    row: MatrixRow,
    jobItem: {
      assignmentId: string;
      jobId: string;
      jobTitle: string;
      dateLabel: string;
      role: string;
      dailyPay: number;
      status: string;
      hasPersonalDevice?: boolean;
      checkInAt?: string;
      checkInLocation?: string;
      checkInProofUrl?: string;
      checkOutAt?: string;
      checkOutLocation?: string;
      checkOutProofUrl?: string;
      isSuperAdminOverride?: boolean;
    }
  ) => {
    if (Boolean(data?.period?.isLocked || data?.period?.status === 'APPROVED')) {
      toast.warning('Bảng lương kỳ này đã được duyệt và khóa sổ!');
      return;
    }
    if (!isSuperAdmin && row.role === 'ADMIN') {
      toast.error('Chỉ Thống Trị mới có quyền nhập / chỉnh sửa thù lao của Admin!');
      return;
    }
    if (!isAdmin) return;
    if (jobItem.status !== 'APPROVED') {
      toast.warning(
        'Ca làm việc này chưa xác nhận hoàn thành! Vui lòng xác nhận hoàn thành Job trước khi nhập thù lao.'
      );
      return;
    }
    if (!jobItem.assignmentId) {
      toast.error('Không tìm thấy mã phân công ca làm việc!');
      return;
    }
    setSelectedJobForPay({
      row,
      ...jobItem,
    });
    const suggestedPay =
      jobItem.dailyPay > 0
        ? jobItem.dailyPay
        : calculateJobPayWithDeviceAllowance(200000, Boolean(jobItem.hasPersonalDevice));
    formJobPay.setFieldsValue({
      dailyPay: suggestedPay,
    });
    setIsJobPayModalVisible(true);
  };

  const handleSaveJobPay = async () => {
    if (!selectedJobForPay) return;
    if (Boolean(data?.period?.isLocked || data?.period?.status === 'APPROVED')) {
      toast.warning('Bảng lương kỳ này đã khóa sổ, không thể chỉnh sửa!');
      return;
    }
    if (!isSuperAdmin && selectedJobForPay.row.role === 'ADMIN') {
      toast.error('Chỉ Thống Trị mới có quyền nhập / chỉnh sửa thù lao của Admin!');
      return;
    }
    if (selectedJobForPay.status !== 'APPROVED') {
      toast.error('Chỉ được nhập thù lao sau khi Job đã hoàn thành!');
      return;
    }
    try {
      const values = await formJobPay.validateFields();
      await jobsApi.updateAssignment(selectedJobForPay.assignmentId, {
        dailyPay: Number(values.dailyPay) || 0,
      });
      toast.success(
        `Đã cập nhật thù lao Job "${selectedJobForPay.jobTitle}" cho ${selectedJobForPay.row.name}!`
      );
      setIsJobPayModalVisible(false);
      setSelectedJobForPay(null);
      onRefresh();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Cập nhật thù lao Job thất bại!');
    }
  };

  const hasRowActivity = (row: MatrixRow) =>
    (row.fixedSalary || 0) > 0 ||
    (row.totalVariablePay || 0) > 0 ||
    (row.totalDirectPayout || 0) > 0 ||
    (row.totalSalary || 0) > 0 ||
    (row.directPayouts?.length || 0) > 0 ||
    Object.values(row.dailyData || {}).some((d) => (d?.jobs?.length || 0) > 0);

  const filteredRows = useMemo(() => {
    const term = deferredSearchText.trim().toLowerCase();
    return eligibleRows.filter((row) => {
      const matchesDept =
        filterDepartment === 'ALL' || userHasDepartment(row.department, filterDepartment);
      if (!matchesDept) return false;
      if (filterHasActivityOnly && !hasRowActivity(row)) return false;
      if (!term) return true;
      return (
        (row.name || '').toLowerCase().includes(term) ||
        (row.bankNumber || '').toLowerCase().includes(term) ||
        (row.payoutSource || '').toLowerCase().includes(term) ||
        (row.delegateNote || '').toLowerCase().includes(term)
      );
    });
  }, [eligibleRows, filterDepartment, filterHasActivityOnly, deferredSearchText]);

  const activeActivityCount = useMemo(() => {
    return eligibleRows.filter((row) => {
      const matchesDept =
        filterDepartment === 'ALL' || userHasDepartment(row.department, filterDepartment);
      if (!matchesDept) return false;
      return hasRowActivity(row);
    }).length;
  }, [eligibleRows, filterDepartment]);

  const scrollMatrixBy = (deltaX: number) => {
    const scrollEl = matrixTableWrapRef.current?.querySelector<HTMLDivElement>(
      '[data-slot="data-table-scroll"]'
    );
    if (!scrollEl) return;
    scrollEl.scrollBy({ left: deltaX, behavior: 'smooth' });
  };

  const scrollMatrixToJob = (jobId: string) => {
    setJumpJobId(jobId);
    const wrap = matrixTableWrapRef.current;
    if (!wrap) return;
    const scrollEl = wrap.querySelector<HTMLDivElement>('[data-slot="data-table-scroll"]');
    const targetEl = wrap.querySelector<HTMLElement>(`[data-job-col-id="job_${jobId}"]`);
    if (!scrollEl || !targetEl) return;
    const thEl = targetEl.closest('th') || targetEl;
    const scrollRect = scrollEl.getBoundingClientRect();
    const targetRect = thEl.getBoundingClientRect();
    const pinnedLeftReserve = 210;
    const nextLeft =
      scrollEl.scrollLeft + (targetRect.left - scrollRect.left) - pinnedLeftReserve - 12;
    scrollEl.scrollTo({ left: Math.max(0, nextLeft), behavior: 'smooth' });
  };

  const filteredSummary = useMemo(() => {
    const rowIdSet = new Set(filteredRows.map((r) => r.userId));
    let totalFixed = 0;
    let totalVar = 0;
    let totalDir = 0;
    let totalGrandAll = 0;
    for (const r of filteredRows) {
      totalFixed += r.fixedSalary || 0;
      totalVar += r.totalVariablePay || 0;
      totalDir += r.totalDirectPayout || 0;
      totalGrandAll += r.totalSalary || 0;
    }
    const jobTotals = new Map<string, number>();
    for (const j of allJobsFlat) {
      let sum = 0;
      for (const a of j.assignments || []) {
        if (a.status === 'APPROVED' && rowIdSet.has(a.userId)) {
          sum += Number(a.dailyPay) || 0;
        }
      }
      jobTotals.set(j.id, sum);
    }
    return {
      totalFixed,
      totalPhatSinh: totalVar + totalDir,
      totalGrand: isEmployee ? totalVar + totalDir : totalGrandAll,
      jobTotals,
    };
  }, [filteredRows, allJobsFlat, isEmployee]);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        {loading ? (
          <div className="inline-flex flex-col items-center gap-2 text-slate-500">
            <Spinner className="size-6 text-[#007a73]" />
            <span className="text-xs font-medium">Đang tải dữ liệu bảng lương...</span>
          </div>
        ) : (
          <>
            <p className="text-zinc-500 text-sm">Chưa có dữ liệu bảng lương hoặc kết nối bị gián đoạn.</p>
            <Button variant="default" onClick={onRefresh} className="bg-[#007a73]">
              Tải lại bảng lương
            </Button>
          </>
        )}
      </div>
    );
  }

  const isApproved = data.period?.status === 'APPROVED';
  const isLocked = Boolean(data.period?.isLocked || isApproved);
  const canEditPayroll = isAdmin && !isLocked;

  const canEditTargetRow = (row?: MatrixRow | null): boolean => {
    if (!canEditPayroll || !row) return false;
    if (isSuperAdmin) return true;
    return row.role !== 'ADMIN' && row.role !== 'SUPER_ADMIN';
  };

  const getRowWorkedJobs = (record: MatrixRow) => {
    const items: Array<{
      assignmentId: string;
      dayNum: number;
      dateLabel: string;
      jobDate?: string;
      jobId: string;
      jobTitle: string;
      location?: string;
      shiftTime?: string;
      driveUrl?: string;
      role: string;
      dailyPay: number;
      status: string;
      checkInAt?: string;
      checkInLocation?: string;
      checkInProofUrl?: string;
      checkOutAt?: string;
      checkOutLocation?: string;
      checkOutProofUrl?: string;
      isSuperAdminOverride?: boolean;
      hasPersonalDevice?: boolean;
      canComplete?: boolean;
      missingReasons?: string[];
    }> = [];

    Object.entries(record.dailyData || {}).forEach(([dayKey, cell]) => {
      const dayNum = Number(dayKey);
      if (cell && cell.jobs && cell.jobs.length > 0) {
        cell.jobs.forEach((j: any) => {
          items.push({
            assignmentId: j.assignmentId || j.id || '',
            dayNum,
            dateLabel: `${String(dayNum).padStart(2, '0')}/${String(data.month).padStart(2, '0')}`,
            jobDate: j.jobDate,
            jobId: j.jobId,
            jobTitle: j.jobTitle || `Job ngày ${dayNum}`,
            location: j.location,
            shiftTime: j.shiftTime,
            driveUrl: j.driveUrl,
            role: j.roleTitle || j.role || 'Thành viên',
            dailyPay: Number(j.dailyPay) || 0,
            status: j.status || 'APPROVED',
            checkInAt: j.checkInAt,
            checkInLocation: j.checkInLocation,
            checkInProofUrl: j.checkInProofUrl,
            checkOutAt: j.checkOutAt,
            checkOutLocation: j.checkOutLocation,
            checkOutProofUrl: j.checkOutProofUrl,
            isSuperAdminOverride: j.isSuperAdminOverride,
            hasPersonalDevice: j.hasPersonalDevice,
            canComplete: j.canComplete,
            missingReasons: j.missingReasons,
          });
        });
      }
    });

    return items.sort((a, b) => a.dayNum - b.dayNum);
  };

  const activePayslipRow = payslipRow
    ? eligibleRows.find((r) => r.userId === payslipRow.userId) || payslipRow
    : null;

  const myRow = isEmployee ? filteredRows[0] : null;
  const myWorkedJobs = myRow ? getRowWorkedJobs(myRow) : [];

  const dailyColumns: any[] = [
    {
      title: '#',
      key: 'index',
      width: 48,
      align: 'center' as const,
      render: (_: any, __: any, i: number) => (
        <span className="text-slate-400 font-bold text-xs">{i + 1}</span>
      ),
    },
    {
      title: 'Ngày Tác Nghiệp',
      key: 'date',
      width: 140,
      render: (item: any) => {
        const dObj = dayjs(item.jobDate || `${data.year}-${data.month}-${item.dayNum}`);
        const dayOfWeek = dObj.isValid()
          ? ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][dObj.day()]
          : '';
        return (
          <div className="flex flex-col">
            <span className="font-mono font-bold text-xs text-[#005f5a]">
              {item.dateLabel}/{data.year}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              {dayOfWeek}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Tên Job / Sự Kiện & Địa Điểm',
      key: 'jobTitle',
      render: (item: any) => (
        <div>
          <div className="font-bold text-slate-900 text-xs">
            {item.jobTitle}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
            {item.shiftTime && (
              <span className="flex items-center gap-1">
                <Clock className="size-3 text-slate-400" /> {item.shiftTime}
              </span>
            )}
            {item.location && (
              <span className="flex items-center gap-1">
                <MapPin className="size-3 text-slate-400" /> {item.location}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Vai Trò Phân Công',
      key: 'role',
      width: 160,
      render: (item: any) => (
        <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
          {item.role}
        </span>
      ),
    },
    {
      title: 'Trạng Thái Chấm Công',
      key: 'status',
      width: 160,
      align: 'center' as const,
      render: (item: any) => {
        const isApprovedJob = item.status === 'APPROVED';
        return isApprovedJob ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300">
            <CheckCircle2 className="size-3" /> Đã duyệt công
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-300">
            <Clock className="size-3" /> Đang làm / Chờ duyệt
          </span>
        );
      },
    },
    {
      title: 'Thù Lao Job',
      key: 'dailyPay',
      width: 160,
      align: 'right' as const,
      render: (item: any) => {
        const isApprovedJob = item.status === 'APPROVED';
        return (
          <div className="text-right">
            {isApprovedJob && item.dailyPay > 0 ? (
              <span className="font-extrabold text-xs text-emerald-700">
                +{formatVND(item.dailyPay)}
              </span>
            ) : item.dailyPay > 0 ? (
              <span className="font-semibold text-xs text-amber-600" title="Chờ Ban Quản Lý duyệt công">
                +{formatVND(item.dailyPay)} (chờ duyệt)
              </span>
            ) : (
              <span className="text-xs text-slate-400 italic">
                Chờ nghiệm thu
              </span>
            )}
          </div>
        );
      },
    },
  ];

  const boardColumns: any[] = [
    {
      title: '#',
      key: 'index',
      width: 48,
      align: 'center' as const,
      render: (_: any, __: any, i: number) => (
        <span className="text-slate-400 font-bold text-xs">{i + 1}</span>
      ),
    },
    {
      title: 'Nhân Sự & Tài Khoản Nhận Lương',
      dataIndex: 'name',
      key: 'name',
      width: 250,
      render: (name: string, record: MatrixRow) => {
        const primaryDeptCode = parseUserDepartments(record.department)[0] || 'ALL';
        const dept = DEPT_META[primaryDeptCode] || DEPT_META.ALL;
        const initials = getInitials(name);

        return (
          <div className="mp-user-cell" onClick={() => setPayslipRow(record)}>
            <div
              className="mp-user-avatar"
              style={{ background: dept.bg, color: dept.color, borderColor: `${dept.color}33` }}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-800 text-sm hover:text-[#007a73] transition-colors truncate">
                  {name}
                </span>
                {record.role === 'ADMIN' && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 leading-none">
                    Admin
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 truncate">
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.2 rounded"
                  style={{ background: dept.bg, color: dept.color }}
                >
                  {dept.short}
                </span>
                <span>·</span>
                {record.bankNumber ? (
                  <span className="font-mono text-[11px] text-slate-600 truncate">
                    {record.bankName} {record.bankNumber}
                  </span>
                ) : (
                  <span className="italic text-slate-400 text-[11px]">Chưa có STK</span>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lương Cứng (Fixed)',
      dataIndex: 'fixedSalary',
      key: 'fixedSalary',
      width: 140,
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => (
        <div className="flex items-center justify-end gap-1.5">
          <span className={`font-bold text-xs ${val > 0 ? 'text-sky-700' : 'text-slate-300'}`}>
            {val > 0 ? formatVND(val) : '—'}
          </span>
          {canEditTargetRow(record) ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedUserForSalary(record);
                      formSalary.setFieldsValue({
                        fixedSalary: record.fixedSalary,
                        payoutSource: record.payoutSource,
                        delegateNote: record.delegateNote,
                      });
                      setIsSalaryModalVisible(true);
                    }}
                    className="size-6 rounded-md flex items-center justify-center bg-slate-50 hover:bg-sky-50 text-slate-400 hover:text-sky-600 border border-slate-200 transition-colors cursor-pointer"
                  >
                    <Pencil className="size-3" />
                  </button>
                }
              />
              <TooltipContent>Điều chỉnh lương cứng</TooltipContent>
            </Tooltip>
          ) : (
            canEditPayroll &&
            record.role === 'ADMIN' && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="size-6 rounded-md flex items-center justify-center bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed">
                      <Lock className="size-3" />
                    </span>
                  }
                />
                <TooltipContent>Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin</TooltipContent>
              </Tooltip>
            )
          )}
        </div>
      ),
    },
    {
      title: `Hoạt Động Chấm Công & Nhập Thù Lao Job (Tháng ${data.month}/${data.year})`,
      key: 'activityTimeline',
      render: (_: any, record: MatrixRow) => {
        const workedJobs = getRowWorkedJobs(record);
        const editable = canEditTargetRow(record);

        if (workedJobs.length === 0) {
          return (
            <span className="text-xs text-slate-400 italic">
              Chưa phát sinh ca làm việc trong tháng
            </span>
          );
        }

        return (
          <div className="mp-activity-strip">
            {workedJobs.map((item, idx) => {
              const isJobDone = item.status === 'APPROVED';
              const hasPay = item.dailyPay > 0;

              return (
                <Popover key={`${item.jobId}_${idx}`}>
                  <PopoverTrigger openOnHover nativeButton={false} render={<span className="inline-flex" />}>
                    <div
                      className="mp-job-chip"
                      onClick={() => {
                        if (editable) {
                          handleOpenJobPayModal(record, item);
                        }
                      }}
                      style={{
                        cursor: editable && isJobDone ? 'pointer' : 'default',
                        borderColor: !isJobDone
                          ? '#cbd5e1'
                          : hasPay
                          ? '#99f6e4'
                          : '#fde68a',
                        background: !isJobDone
                          ? '#f8fafc'
                          : hasPay
                          ? '#ffffff'
                          : '#fffbeb',
                      }}
                    >
                      <span className="mp-job-chip-date">{item.dateLabel}</span>
                      <span className="mp-job-chip-title">{item.jobTitle}</span>
                      {!isJobDone ? (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                          Đang làm
                        </span>
                      ) : hasPay ? (
                        <span className="mp-job-chip-pay">+{formatShort(item.dailyPay)}</span>
                      ) : isEmployee ? (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Đã xong
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                          {editable ? '+ Nhập lương' : 'Chờ nhập'}
                        </span>
                      )}
                    </div>
                  </PopoverTrigger>
                  <PopoverContent side="top" className="w-auto p-3">
                    <div className="w-64 text-xs flex flex-col gap-1.5">
                      <div className="font-bold text-slate-800 pb-1 border-b border-slate-100 flex justify-between items-center gap-2">
                        <span>{item.jobTitle}</span>
                        {isJobDone ? (
                          hasPay ? (
                            <span className="text-emerald-600 font-extrabold">
                              +{formatVND(item.dailyPay)}
                            </span>
                          ) : (
                            <span className="text-amber-600 font-bold">Chờ nhập lương</span>
                          )
                        ) : (
                          <span className="text-slate-500 font-semibold">Đang thực hiện</span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        Ngày làm việc:{' '}
                        <strong className="text-slate-700">
                          {item.dateLabel}/{data.year}
                        </strong>
                      </div>
                      {item.hasPersonalDevice && (
                        <div className="text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          Sử dụng thiết bị cá nhân (+15%)
                        </div>
                      )}
                      <div className="text-slate-500">
                        Nhiệm vụ: <strong className="text-[#007a73]">{item.role}</strong>
                      </div>
                      <div className="text-slate-500">
                        Trạng thái Job:{' '}
                        {isJobDone ? (
                          <strong className="text-emerald-700">
                            {item.isSuperAdminOverride ? 'Đã duyệt đặc cách' : 'Đã hoàn thành'}
                          </strong>
                        ) : (
                          <strong className="text-amber-600">
                            Đang làm (Chưa ấn Hoàn thành)
                          </strong>
                        )}
                      </div>

                      {(item.checkInProofUrl || item.checkOutProofUrl) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {item.checkInProofUrl && (
                            <a
                              href={imageLink(item.checkInProofUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:underline"
                            >
                              Timemark Check-in ↗
                            </a>
                          )}
                          {item.checkOutProofUrl && (
                            <a
                              href={imageLink(item.checkOutProofUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:underline"
                            >
                              Timemark Check-out ↗
                            </a>
                          )}
                        </div>
                      )}

                      {editable && isJobDone && (
                        <div className="pt-1 border-t border-slate-100">
                          <Button
                            variant="default"
                            size="sm"
                            block
                            onClick={() => handleOpenJobPayModal(record, item)}
                          >
                            <Pencil data-icon="inline-start" />
                            {hasPay ? 'Điều chỉnh thù lao' : 'Nhập thù lao ca này'}
                          </Button>
                        </div>
                      )}
                      {editable && !isJobDone && (
                        <div className="pt-1.5 border-t border-slate-100 flex flex-col gap-1.5">
                          <div className="text-[11px] text-amber-700">
                            Cần hoàn tất Check-in/Check-out Timemark & ấn <strong>Hoàn thành Job</strong> mới mở khóa nhập lương.
                            {item.missingReasons && item.missingReasons.length > 0 && (
                              <ul className="list-disc pl-4 mt-1 text-[10px] text-rose-600 flex flex-col gap-0.5">
                                {item.missingReasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          {isSuperAdmin && item.assignmentId && (
                            <ConfirmDialog
                              title="Duyệt đặc cách hoàn thành Job?"
                              description="Mở khóa đặc cách cho nhân sự này và nhập mức lương ngay?"
                              onConfirm={async () => {
                                try {
                                  await jobsApi.updateAssignment(item.assignmentId, {
                                    status: 'APPROVED',
                                    completedAt: new Date().toISOString(),
                                    isSuperAdminOverride: true,
                                  });
                                  toast.success('Đã duyệt đặc cách hoàn thành Job! Mời nhập mức lương.');
                                  onRefresh();
                                  handleOpenJobPayModal(record, {
                                    ...item,
                                    status: 'APPROVED',
                                    isSuperAdminOverride: true,
                                  });
                                } catch (err: any) {
                                  toast.error(err?.message || 'Duyệt đặc cách thất bại!');
                                }
                              }}
                              okText="Duyệt đặc cách"
                              cancelText="Hủy"
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                block
                                className="!text-[11px] !bg-amber-50 !text-amber-800 !border-amber-300 hover:!bg-amber-100 font-bold"
                              >
                                <Zap data-icon="inline-start" />
                                Duyệt đặc cách & Nhập lương
                              </Button>
                            </ConfirmDialog>
                          )}
                        </div>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              );
            })}
          </div>
        );
      },
    },
    {
      title: '∑ Thù Lao Job',
      dataIndex: 'totalVariablePay',
      key: 'totalVariablePay',
      width: 145,
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => {
        const workedCount = getRowWorkedJobs(record).length;
        return (
          <div className="text-right">
            <div className={`font-bold text-xs ${val > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
              {val > 0 ? `+${formatVND(val)}` : '—'}
            </div>
            {workedCount > 0 && (
              <div className="text-[11px] text-slate-400 mt-0.5">
                {workedCount} sự kiện ({record.totalWorkDays} ngày)
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thưởng / Chi Khác',
      dataIndex: 'totalDirectPayout',
      key: 'totalDirectPayout',
      width: 150,
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => {
        const detailPop =
          val > 0 ? (
            <div className="w-60">
              <div className="text-xs font-bold text-slate-700 pb-2 mb-2 border-b border-slate-100">
                Khoản thưởng / Chi trực tiếp
              </div>
              {record.directPayouts.map((dp: any) => (
                <div
                  key={dp.id}
                  className="flex justify-between items-start py-1.5 border-b border-slate-100 text-xs last:border-0"
                >
                  <div>
                    <div className="font-medium text-slate-700 leading-snug">{dp.reason}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{dp.date}</div>
                  </div>
                  <div className="flex items-center gap-1 ml-2 shrink-0">
                    <span className="font-bold text-amber-600">+{formatVND(dp.amount)}</span>
                    {canEditTargetRow(record) && (
                      <ConfirmDialog
                        title="Xóa khoản thưởng / chi trực tiếp này?"
                        description={`Xóa "${dp.reason}" (${formatVND(dp.amount)}) của ${record.name}?`}
                        onConfirm={() => handleDeleteDirectPayout(dp.id, record)}
                        okText="Xóa"
                        cancelText="Hủy"
                        danger
                      >
                        <Button
                          variant="ghost"
                          danger
                          size="icon-xs"
                        >
                          <Trash2 />
                        </Button>
                      </ConfirmDialog>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null;

        return (
          <div className="flex items-center justify-end gap-1.5">
            {val > 0 ? (
              <Popover>
                <PopoverTrigger openOnHover nativeButton={false} render={<span className="inline-flex" />}>
                  <span className="font-bold text-xs text-amber-600 cursor-pointer underline decoration-dotted decoration-amber-300">
                    +{formatVND(val)}
                  </span>
                </PopoverTrigger>
                <PopoverContent side="top" align="end" className="w-auto p-3">
                  {detailPop}
                </PopoverContent>
              </Popover>
            ) : (
              <span className="text-slate-300 text-xs">—</span>
            )}
            {canEditTargetRow(record) && data.period && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        formDirectPayout.resetFields();
                        formDirectPayout.setFieldsValue({
                          userId: record.userId,
                          date: dayjs().format('YYYY-MM-DD'),
                        });
                        setIsDirectPayoutModalVisible(true);
                      }}
                      className="size-6 rounded-md flex items-center justify-center bg-slate-50 hover:bg-amber-50 text-slate-400 hover:text-amber-600 border border-slate-200 transition-colors cursor-pointer"
                    >
                      <Plus className="size-3" />
                    </button>
                  }
                />
                <TooltipContent>Thêm thưởng cho {record.name}</TooltipContent>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thực Lĩnh (Tổng Lương)',
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      width: 165,
      align: 'right' as const,
      render: (val: number) => <span className="mp-net-pill">{formatVND(val)}</span>,
    },
    {
      title: 'Nguồn Chi & Phiếu Lương',
      dataIndex: 'payoutSource',
      key: 'payoutSource',
      width: 190,
      render: (src: string, record: MatrixRow) => (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <Badge variant="neutral" className="text-[11px] font-semibold">
              {src || 'Tâm chuyển'}
            </Badge>
            {record.delegateNote && (
              <div className="text-[10px] text-slate-400 italic mt-0.5 truncate max-w-[110px]">
                {record.delegateNote}
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPayslipRow(record)}
            className="text-xs shrink-0"
          >
            <FileText data-icon="inline-start" />
            Phiếu
          </Button>
        </div>
      ),
    },
  ];

  const gridColumns: any[] = [
    {
      title: '#',
      key: 'index',
      width: 36,
      fixed: 'left',
      align: 'center' as const,
      render: (_: any, __: any, i: number) => (
        <span className="text-slate-400 font-bold text-xs">{i + 1}</span>
      ),
    },
    {
      title: 'Họ và Tên',
      dataIndex: 'name',
      key: 'name',
      width: 170,
      fixed: 'left',
      render: (name: string, record: MatrixRow) => (
        <div className="cursor-pointer max-w-[154px]" onClick={() => setPayslipRow(record)}>
          <div className="font-bold text-slate-800 text-xs hover:text-[#007a73] truncate">{name}</div>
          <div className="text-[11px] text-slate-400 truncate">
            {record.bankNumber ? `${record.bankName} · ${record.bankNumber}` : 'Chưa có STK'}
          </div>
        </div>
      ),
    },
    {
      title: 'Lương Cứng',
      dataIndex: 'fixedSalary',
      key: 'fixedSalary',
      width: 96,
      align: 'right' as const,
      render: (val: number) => (
        <span className={`font-bold text-xs ${val > 0 ? 'text-sky-700' : 'text-slate-300'}`}>
          {val > 0 ? formatShort(val) : '—'}
        </span>
      ),
    },
  ];

  const daysToRender = filterActiveDaysOnly
    ? (data.days || []).filter((dayNum) =>
        eligibleRows.some(
          (r) =>
            (r.dailyData?.[dayNum]?.jobs?.length || 0) > 0 ||
            (r.dailyData?.[dayNum]?.amount || 0) > 0
        )
      )
    : data.days || [];

  daysToRender.forEach((dayNum) => {
    gridColumns.push({
      title: (
        <div className="text-center text-[11px] font-bold text-slate-700">
          N{dayNum}
        </div>
      ),
      dataIndex: ['dailyData', dayNum],
      key: `day_${dayNum}`,
      width: 76,
      align: 'center' as const,
      render: (dailyInfo: { amount: number; jobs: any[] }, record: MatrixRow) => {
        const dayJobs = dailyInfo?.jobs || [];
        if (!dailyInfo || (dayJobs.length === 0 && dailyInfo.amount === 0)) {
          return <span className="text-slate-200 text-xs select-none">·</span>;
        }
        const editable = canEditTargetRow(record);
        const dateLabel = `${String(dayNum).padStart(2, '0')}/${String(data.month).padStart(2, '0')}`;
        const hasCompletedUnpaid = dayJobs.some(
          (j: any) => j.status === 'APPROVED' && (!j.dailyPay || Number(j.dailyPay) === 0)
        );
        const allPending = dayJobs.every((j: any) => j.status !== 'APPROVED');

        return (
          <Popover>
            <PopoverTrigger openOnHover nativeButton={false} render={<span className="inline-flex justify-center w-full" />}>
              {allPending ? (
                <div className="text-[10px] font-semibold rounded px-1.5 py-0.5 mx-auto w-fit bg-slate-100 text-slate-600 border border-slate-300">
                  Đang làm
                </div>
              ) : dailyInfo.amount > 0 ? (
                <div className="text-[11px] font-bold cursor-pointer rounded px-1.5 py-0.5 mx-auto w-fit bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {formatShort(dailyInfo.amount)}
                </div>
              ) : hasCompletedUnpaid ? (
                <div className="text-[10px] font-bold cursor-pointer rounded px-1.5 py-0.5 mx-auto w-fit bg-amber-50 text-amber-800 border border-amber-300">
                  Nhập lương
                </div>
              ) : (
                <span className="text-slate-200 text-xs select-none">·</span>
              )}
            </PopoverTrigger>
            <PopoverContent side="top" className="w-auto p-3">
              <div className="text-xs flex flex-col gap-2 w-64">
                <div className="font-bold text-slate-800 border-b pb-1">
                  Ngày {dayNum}/{data.month}/{data.year} — {record.name}
                </div>
                {dayJobs.map((j: any, idx: number) => {
                  const isDone = j.status === 'APPROVED';
                  const pay = Number(j.dailyPay) || 0;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{j.jobTitle}</div>
                        <div className="text-[10px] text-slate-500">
                          {j.roleTitle || j.role} ·{' '}
                          {isDone ? (
                            <span className="text-emerald-600 font-semibold">Đã xong</span>
                          ) : (
                            <span className="text-amber-600 font-semibold">Đang làm</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDone ? (
                          pay > 0 ? (
                            <strong className="text-emerald-600">+{formatVND(pay)}</strong>
                          ) : (
                            <span className="text-[10px] font-bold text-amber-700">Chờ nhập</span>
                          )
                        ) : (
                          <span className="text-[10px] text-slate-400">Chưa xong</span>
                        )}
                        {editable && isDone && (
                          <Button
                            size="icon-xs"
                            variant="default"
                            onClick={() =>
                              handleOpenJobPayModal(record, {
                                assignmentId: j.assignmentId || j.id || '',
                                jobId: j.jobId,
                                jobTitle: j.jobTitle || `Job ngày ${dayNum}`,
                                dateLabel,
                                role: j.roleTitle || j.role || 'Thành viên',
                                dailyPay: pay,
                                status: j.status || 'APPROVED',
                                hasPersonalDevice: j.hasPersonalDevice,
                                checkInAt: j.checkInAt,
                                checkInLocation: j.checkInLocation,
                                checkInProofUrl: j.checkInProofUrl,
                                checkOutAt: j.checkOutAt,
                                checkOutLocation: j.checkOutLocation,
                                checkOutProofUrl: j.checkOutProofUrl,
                                isSuperAdminOverride: j.isSuperAdminOverride,
                              })
                            }
                          >
                            <Pencil />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        );
      },
    });
  });

  gridColumns.push(
    {
      title: '∑ Phát Sinh',
      key: 'totalVariableAndDirect',
      width: 104,
      align: 'right' as const,
      render: (_: any, record: MatrixRow) => {
        const val = (record.totalVariablePay || 0) + (record.totalDirectPayout || 0);
        return (
          <span className={`font-bold text-xs ${val > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
            {val > 0 ? `+${formatShort(val)}` : '—'}
          </span>
        );
      },
    },
    {
      title: 'Thực Lĩnh',
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      width: 120,
      fixed: 'right',
      align: 'right' as const,
      render: (val: number) => (
        <span className="font-extrabold text-xs text-[#007a73] bg-[#f0fdfa] px-2 py-1 rounded-md border border-[#99f6e4] whitespace-nowrap">
          {formatVND(val)}
        </span>
      ),
    }
  );

  const visibleBoardColumns = isEmployee
    ? boardColumns.filter((c) => c.key !== 'fixedSalary')
    : boardColumns;

  const visibleGridColumns = isEmployee
    ? gridColumns.filter((c) => c.key !== 'fixedSalary')
    : gridColumns;

  const eventMatrixColumns: any[] = (() => {
    if (!data) return [];

    const cols: any[] = [
      {
        title: '#',
        key: 'index',
        width: 36,
        fixed: 'left' as const,
        align: 'center' as const,
        render: (_: any, __: any, idx: number) => (
          <span className="text-slate-400 font-bold text-xs">{idx + 1}</span>
        ),
      },
      {
        title: 'Họ và tên',
        dataIndex: 'name',
        key: 'name',
        width: 168,
        fixed: 'left' as const,
        render: (name: string, record: MatrixRow) => (
          <div className="cursor-pointer max-w-[152px]" onClick={() => setPayslipRow(record)}>
            <div className="font-bold text-slate-800 text-xs hover:text-[#007a73] transition-colors truncate" title={name}>
              {name}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {record.bankNumber ? `${record.bankName} · ${record.bankNumber}` : 'Chưa có STK'}
            </div>
          </div>
        ),
      },
    ];

    if (!isEmployee) {
      cols.push({
        title: 'Lương cứng',
        dataIndex: 'fixedSalary',
        key: 'fixedSalary',
        width: 96,
        align: 'right' as const,
        render: (val: number, record: MatrixRow) => {
          const editable = canEditTargetRow(record);
          return (
            <div
              className={`font-bold text-xs whitespace-nowrap ${editable ? 'cursor-pointer hover:underline' : ''} ${val > 0 ? 'text-sky-700' : 'text-slate-300'}`}
              onClick={() => {
                if (editable) {
                  setSelectedUserForSalary(record);
                  formSalary.setFieldsValue({
                    fixedSalary: record.fixedSalary,
                    payoutSource: record.payoutSource,
                    delegateNote: record.delegateNote,
                  });
                  setIsSalaryModalVisible(true);
                }
              }}
              title={editable ? 'Nhấp để sửa lương cứng' : undefined}
            >
              {val > 0 ? formatVND(val) : '0'}
            </div>
          );
        },
      });
    }

    jobsByDate.forEach((group) => {
      cols.push({
        title: (
          <div className="text-center font-bold text-slate-800 text-[11px] py-0.5 whitespace-nowrap">
            {group.dateLabel}
          </div>
        ),
        children: group.jobs.map((job) => ({
          title: (
            <Tooltip>
              <TooltipTrigger
                render={
                  <div
                    data-job-col-id={`job_${job.id}`}
                    className="text-[11px] font-semibold text-slate-700 max-w-[100px] whitespace-normal mx-auto text-center line-clamp-2 leading-tight"
                    title={job.title}
                  >
                    {job.title}
                  </div>
                }
              />
              <TooltipContent>{job.title}</TooltipContent>
            </Tooltip>
          ),
          key: `job_${job.id}`,
          width: 108,
          align: 'right' as const,
          render: (_: any, record: MatrixRow) => {
            const assignment = (job.assignments || []).find((a: any) => a.userId === record.userId);
            if (!assignment) {
              return <span className="text-slate-200 text-xs select-none">·</span>;
            }
            const pay = Number(assignment.dailyPay) || 0;
            const isDone = assignment.status === 'APPROVED';
            const editable = canEditTargetRow(record);

            return (
              <div
                className={`flex items-center justify-end ${editable ? 'cursor-pointer' : ''}`}
                onClick={() => {
                  if (editable) {
                    handleOpenJobPayModal(record, {
                      assignmentId: assignment.id || assignment.assignmentId || '',
                      jobId: job.id,
                      jobTitle: job.title,
                      dateLabel: group.dateLabel,
                      role: assignment.roleTitle || assignment.role || 'Thành viên',
                      dailyPay: pay,
                      status: assignment.status || 'APPROVED',
                      hasPersonalDevice: (assignment as any).hasPersonalDevice,
                      checkInAt: assignment.checkInAt,
                      checkInLocation: assignment.checkInLocation,
                      checkInProofUrl: assignment.checkInProofUrl,
                      checkOutAt: assignment.checkOutAt,
                      checkOutLocation: assignment.checkOutLocation,
                      checkOutProofUrl: assignment.checkOutProofUrl,
                      isSuperAdminOverride: assignment.isSuperAdminOverride,
                    });
                  }
                }}
                title={editable ? 'Nhấp để chỉnh thù lao' : undefined}
              >
                {isDone ? (
                  pay > 0 ? (
                    <span className="font-bold text-xs text-emerald-700 hover:underline">
                      {formatVND(pay)}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300">
                      Nhập lương
                    </span>
                  )
                ) : (
                  <span className="text-[10px] text-slate-400">Đang làm</span>
                )}
              </div>
            );
          },
        })),
      });
    });

    cols.push(
      {
        title: 'PHÁT SINH',
        key: 'totalVariableAndDirect',
        width: 100,
        align: 'right' as const,
        render: (_: any, record: MatrixRow) => {
          const val = (record.totalVariablePay || 0) + (record.totalDirectPayout || 0);
          return (
            <span className={`font-bold text-xs whitespace-nowrap ${val > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
              {val > 0 ? formatVND(val) : '0'}
            </span>
          );
        },
      },
      {
        title: 'NOTE',
        dataIndex: 'payoutSource',
        key: 'payoutSource',
        width: 102,
        align: 'center' as const,
        render: (source: string, record: MatrixRow) => {
          const isTam = (source || '').toLowerCase().includes('tâm');
          const isNgoc = (source || '').toLowerCase().includes('ngọc') || (source || '').toLowerCase() === 'nc';
          const badgeVariant = isTam ? 'info' : isNgoc ? 'purple' : 'neutral';
          const editable = canEditTargetRow(record);
          return (
            <Badge
              variant={badgeVariant}
              className={`text-[11px] font-semibold whitespace-nowrap ${editable ? 'cursor-pointer hover:opacity-80' : ''}`}
              onClick={() => {
                if (editable) {
                  setSelectedUserForSalary(record);
                  formSalary.setFieldsValue({
                    fixedSalary: record.fixedSalary,
                    payoutSource: record.payoutSource,
                    delegateNote: record.delegateNote,
                  });
                  setIsSalaryModalVisible(true);
                }
              }}
              title={editable ? 'Nhấp để đổi nguồn chi trả / ghi chú' : undefined}
            >
              {source || 'Tâm chuyển'}
            </Badge>
          );
        },
      },
      {
        title: 'TỔNG',
        dataIndex: 'totalSalary',
        key: 'totalSalary',
        width: 112,
        fixed: 'right' as const,
        align: 'right' as const,
        render: (val: number, record: MatrixRow) => {
          const displayTotal = isEmployee
            ? (record.totalVariablePay || 0) + (record.totalDirectPayout || 0)
            : val;
          return (
            <span className="font-extrabold text-xs text-[#005f5a] bg-[#f0fdfa] px-2 py-1 rounded border border-[#99f6e4] whitespace-nowrap">
              {formatVND(displayTotal)}
            </span>
          );
        },
      }
    );

    return cols;
  })();

  if (isEmployee) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 max-w-lg mx-auto my-12 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 mb-1">Khu Vực Bảo Mật Tiền Lương</h3>
        <p className="text-sm text-slate-500 mb-0">
          Theo quy định bảo mật hệ thống, thành viên không có quyền truy cập Bảng Lương Ma Trận. Vui lòng theo dõi lịch tác nghiệp và chấm công tại Cổng Cá Nhân hoặc Quản Lý Job.
        </p>
      </div>
    );
  }

  return (
    <div className="mp-container">
      <div className="mp-unified-bar">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2.5 border-b border-slate-200/80">
          <div className="flex items-center gap-3 flex-wrap">
            <ButtonGroup>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleStepPeriod(-1)}
                title="Tháng trước"
              >
                <ChevronLeft />
              </Button>
              <ButtonGroupText className="bg-background px-1">
                <MonthPicker
                  month={data.month}
                  year={data.year}
                  onChange={(m, y) => onSelectPeriod(m, y)}
                  variant="ghost"
                  size="sm"
                  className="w-36 font-bold text-slate-800"
                />
              </ButtonGroupText>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleStepPeriod(1)}
                title="Tháng sau"
              >
                <ChevronRight />
              </Button>
            </ButtonGroup>

            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900 m-0 leading-none">
                {isEmployee
                  ? `Bảng Chấm Công Tháng ${data.month}/${data.year}`
                  : `Bảng Lương Tháng ${String(data.month).padStart(2, '0')}/${String(data.year).slice(-2)}`}
              </h2>
              {isLocked ? (
                <Badge variant="success" className="font-semibold">
                  <Lock className="size-3" /> Đã duyệt & Khóa sổ
                </Badge>
              ) : (
                <Badge variant="warning" className="font-semibold">
                  Chưa duyệt (Đang mở)
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs pl-3 border-l border-slate-300/80 text-slate-600 flex-wrap">
              {!isEmployee && (
                <span>
                  Chính: <strong className="text-sky-700 font-extrabold">{formatVND(summaryFixed)}</strong>
                </span>
              )}
              <span>
                Phát sinh: <strong className="text-emerald-700 font-extrabold">{formatVND(summaryVariable + summaryDirect)}</strong>
              </span>
              <span>
                Sự kiện: <strong className="text-slate-800 font-extrabold">{allJobsFlat.length} Job</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap no-print">
            {viewMode === 'matrix' && (
              <Button
                variant="default"
                onClick={handlePrintPDF}
                className="bg-[#007a73] hover:bg-[#005f5a] font-bold text-xs"
              >
                <Printer data-icon="inline-start" />
                In / Xuất PDF
              </Button>
            )}

            {isAdmin && (
              <Button
                variant="outline"
                onClick={handleExportExcel}
                className="font-bold text-xs"
                style={{ color: '#047857', borderColor: '#a7f3d0', background: '#ecfdf5' }}
              >
                <FileSpreadsheet data-icon="inline-start" />
                Xuất Excel
              </Button>
            )}

            {canEditPayroll && data.period && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    formDirectPayout.resetFields();
                    setIsDirectPayoutModalVisible(true);
                  }}
                  className="font-bold text-xs"
                  style={{ color: '#b45309', borderColor: '#fde68a', background: '#fffbeb' }}
                >
                  <Plus data-icon="inline-start" />
                  Thêm Thưởng
                </Button>

                <ConfirmDialog
                  title="Xác nhận duyệt và khóa bảng lương?"
                  description="Sau khi duyệt, bảng lương sẽ khóa hoàn toàn. Admin không thể sửa nữa (chỉ Thống Trị mới mở lại được)."
                  onConfirm={handleApprovePeriod}
                  okText="Duyệt & Khóa Sổ"
                  cancelText="Hủy"
                >
                  <Button variant="default" className="font-bold text-xs bg-emerald-600 hover:bg-emerald-700">
                    <CheckCircle2 data-icon="inline-start" />
                    Duyệt Bảng Lương
                  </Button>
                </ConfirmDialog>
              </>
            )}

            {isLocked && isSuperAdmin && data.period && (
              <ConfirmDialog
                title="Mở khóa & chuyển về trạng thái Chưa duyệt?"
                description="Bảng lương sẽ được mở lại để Admin chỉnh sửa lương cứng, thưởng và chấm công."
                onConfirm={handleReopenPeriod}
                okText="Mở Khóa & Hủy Duyệt"
                cancelText="Đóng"
                danger
              >
                <Button variant="outline" danger className="font-bold text-xs">
                  <Unlock data-icon="inline-start" />
                  Mở Lại (Chuyển Về Chưa Duyệt)
                </Button>
              </ConfirmDialog>
            )}

            {isLocked && !isSuperAdmin && isAdmin && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md select-none">
                      <Lock className="size-3.5" /> Đã chốt sổ
                    </span>
                  }
                />
                <TooltipContent>
                  Bảng lương đã được duyệt. Chỉ tài khoản Thống Trị mới có quyền mở khóa lại.
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5">
          {!isEmployee ? (
            <ToggleGroup
              variant="outline"
              size="sm"
              spacing={1}
              value={[filterDepartment]}
              onValueChange={(vals) => {
                if (vals.length > 0) setFilterDepartment(String(vals[0]));
              }}
              className="flex-wrap"
            >
              {Object.entries(DEPT_META).map(([key, meta]) => {
                const count =
                  key === 'ALL'
                    ? eligibleRows.length
                    : eligibleRows.filter((r) => userHasDepartment(r.department, key)).length;
                return (
                  <ToggleGroupItem
                    key={key}
                    value={key}
                    className="gap-1.5 data-[pressed]:bg-primary data-[pressed]:text-primary-foreground data-[pressed]:border-primary"
                  >
                    <span>{meta.short}</span>
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-bold">
                      {count}
                    </Badge>
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          ) : (
            <div className="text-xs font-semibold text-slate-700 flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-emerald-500 inline-block"></span>
              Bảng chấm công cá nhân của:{' '}
              <strong className="text-slate-900 font-bold">{currentUser?.name}</strong> ({currentUser?.department})
            </div>
          )}

          <div className="mp-toolbar-right">
            {!isEmployee && (
              <InputGroup className="w-full sm:w-60 bg-background">
                <InputGroupAddon align="inline-start">
                  <Search className="size-3.5 text-muted-foreground" />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder="Tìm tên nhân sự, STK, nguồn chi..."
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
            )}

            <Tabs
              value={viewMode}
              onValueChange={(val) => setViewMode(val as 'matrix' | 'daily' | 'board' | 'grid')}
            >
              <TabsList className="flex-wrap h-auto">
                {isEmployee ? (
                  <>
                    <TabsTrigger value="daily" className="text-xs font-semibold">
                      <Calendar />
                      <span>Dọc Theo Từng Ngày</span>
                    </TabsTrigger>
                    <TabsTrigger value="board" className="text-xs font-semibold">
                      <LayoutGrid />
                      <span>Bảng Tổng Hợp</span>
                    </TabsTrigger>
                  </>
                ) : (
                  <>
                    <TabsTrigger value="matrix" className="text-xs font-semibold">
                      <FileText />
                      <span>Bảng Sự Kiện (PDF)</span>
                    </TabsTrigger>
                    <TabsTrigger value="board" className="text-xs font-semibold">
                      <LayoutGrid />
                      <span>Bảng Tổng Hợp</span>
                    </TabsTrigger>
                    <TabsTrigger value="grid" className="text-xs font-semibold">
                      <Table2 />
                      <span>Lưới Theo Ngày</span>
                    </TabsTrigger>
                  </>
                )}
              </TabsList>
            </Tabs>

            {!isEmployee && viewMode === 'grid' && (
              <ButtonGroup>
                <Button
                  size="sm"
                  variant={filterActiveDaysOnly ? 'default' : 'outline'}
                  onClick={() => setFilterActiveDaysOnly(true)}
                >
                  Ngày có Job
                </Button>
                <Button
                  size="sm"
                  variant={!filterActiveDaysOnly ? 'default' : 'outline'}
                  onClick={() => setFilterActiveDaysOnly(false)}
                >
                  Đủ {data.daysInMonth} ngày
                </Button>
              </ButtonGroup>
            )}
          </div>
        </div>
      </div>

      <div className="mp-board-card">
        {viewMode === 'matrix' ? (
          <div className="mp-pdf-printable-area p-4 flex flex-col gap-4">
            <div className="mp-pdf-header-print mb-3 pb-2 border-b border-slate-300">
              <h2 className="text-xl font-black text-[#005f5a] tracking-tight uppercase m-0">
                BẢNG LƯƠNG THÁNG {String(data.month).padStart(2, '0')}/{String(data.year).slice(-2)}
              </h2>
              <div className="flex items-center gap-5 mt-1 text-xs text-slate-700">
                {!isEmployee && (
                  <div>
                    <span className="font-semibold">Tổng số chính: </span>
                    <strong className="font-bold">{formatVND(summaryFixed)}</strong>
                  </div>
                )}
                <div>
                  <span className="font-semibold">Tổng số phát sinh: </span>
                  <strong className="font-bold">
                    {formatVND(summaryVariable + summaryDirect)}
                  </strong>
                </div>
                <div>
                  <span className="font-semibold">Tổng số sự kiện / Job: </span>
                  <strong className="font-bold">{allJobsFlat.length} Job</strong>
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={filterHasActivityOnly ? 'default' : 'outline'}
                  onClick={() => setFilterHasActivityOnly((prev) => !prev)}
                  className="h-8 text-xs font-semibold"
                >
                  {filterHasActivityOnly
                    ? `Đang lọc: Có lương/Job (${activeActivityCount})`
                    : `Chỉ hiện người có lương/Job (${activeActivityCount}/${eligibleRows.length})`}
                </Button>

                {allJobsFlat.length > 1 && (
                  <div className="w-56 sm:w-64">
                    <SelectField
                      size="sm"
                      showSearch
                      allowClear
                      value={jumpJobId}
                      placeholder={`Đi nhanh tới Job (${allJobsFlat.length} Job)...`}
                      options={allJobsFlat.map((j) => ({
                        value: j.id,
                        label: `${j.dateLabel.slice(0, 5)} · ${j.title}`,
                      }))}
                      onChange={(val) => {
                        if (val) {
                          scrollMatrixToJob(String(val));
                        } else {
                          setJumpJobId(undefined);
                        }
                      }}
                    />
                  </div>
                )}
              </div>

              {allJobsFlat.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="hidden xl:inline text-[11px] text-slate-400 mr-1">
                    Giữ Shift + cuộn chuột để kéo ngang
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => scrollMatrixBy(-432)}
                    className="h-8 px-2.5 text-xs font-semibold"
                    title="Cuộn bảng sang trái"
                  >
                    <ChevronLeft className="size-3.5" />
                    <span>Trái</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => scrollMatrixBy(432)}
                    className="h-8 px-2.5 text-xs font-semibold"
                    title="Cuộn bảng sang phải"
                  >
                    <span>Phải</span>
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>

            <div ref={matrixTableWrapRef} className="w-full">
            <DataTable
              bordered
              dataSource={filteredRows}
              columns={eventMatrixColumns}
              rowKey="userId"
              loading={loading}
              pagination={{
                pageSize: 20,
                pageSizeOptions: ['10', '20', '50', '100'],
                showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} nhân sự`,
              }}
              size="small"
              className="mp-pdf-table"
              scroll={{ x: 'max-content', y: 560 }}
              summary={() => {
                const { totalFixed, totalPhatSinh, totalGrand, jobTotals } = filteredSummary;

                return (
                  <DataTable.Summary fixed>
                    <DataTable.Summary.Row className="bg-[#f0fdfa] font-bold text-xs">
                      <DataTable.Summary.Cell index={0} align="center">
                        ∑
                      </DataTable.Summary.Cell>
                      <DataTable.Summary.Cell index={1}>
                        <span className="font-black text-[#005f5a] uppercase">TỔNG CỘNG</span>
                      </DataTable.Summary.Cell>
                      {!isEmployee && (
                        <DataTable.Summary.Cell index={2} align="right">
                          <span className="font-bold text-sky-700 whitespace-nowrap">{formatVND(totalFixed)}</span>
                        </DataTable.Summary.Cell>
                      )}
                      {allJobsFlat.map((j, idx) => {
                        const jobSum = jobTotals.get(j.id) || 0;
                        return (
                          <DataTable.Summary.Cell
                            key={`sum_${j.id}`}
                            index={(isEmployee ? 2 : 3) + idx}
                            align="right"
                          >
                            <span className="font-semibold text-emerald-800 whitespace-nowrap">
                              {jobSum > 0 ? formatVND(jobSum) : '—'}
                            </span>
                          </DataTable.Summary.Cell>
                        );
                      })}
                      <DataTable.Summary.Cell
                        index={(isEmployee ? 2 : 3) + allJobsFlat.length}
                        align="right"
                      >
                        <span className="font-black text-emerald-700 whitespace-nowrap">{formatVND(totalPhatSinh)}</span>
                      </DataTable.Summary.Cell>
                      <DataTable.Summary.Cell
                        index={(isEmployee ? 3 : 4) + allJobsFlat.length}
                        align="center"
                      >
                        —
                      </DataTable.Summary.Cell>
                      <DataTable.Summary.Cell
                        index={(isEmployee ? 4 : 5) + allJobsFlat.length}
                        align="right"
                      >
                        <span className="font-black text-[#005f5a] text-sm whitespace-nowrap">{formatVND(totalGrand)}</span>
                      </DataTable.Summary.Cell>
                    </DataTable.Summary.Row>
                  </DataTable.Summary>
                );
              }}
            />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2.5">
                  Đối Soát Nguồn Chuyển Khoản
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-blue-50/80 border border-blue-200">
                    <span className="font-bold text-blue-900">Tâm chuyển</span>
                    <span className="font-extrabold text-blue-800 text-sm">{formatVND(tamTransferTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-purple-50/80 border border-purple-200">
                    <span className="font-bold text-purple-900">Ngọc chuyển</span>
                    <span className="font-extrabold text-purple-800 text-sm">{formatVND(ngocTransferTotal)}</span>
                  </div>
                  {otherTransferTotal > 0 && (
                    <div className="flex items-center justify-between p-2 rounded-lg bg-slate-100 border border-slate-200">
                      <span className="font-bold text-slate-800">Nguồn khác</span>
                      <span className="font-extrabold text-slate-700 text-sm">{formatVND(otherTransferTotal)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#f0fdfa] border-2 border-[#5eead4]">
                    <span className="font-black text-[#005f5a] uppercase">TỔNG LƯƠNG</span>
                    <span className="font-black text-[#005f5a] text-base">{formatVND(summaryGrandTotal)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Ghi Chú Phát Sinh Ngoài & Thưởng Riêng
                  </div>
                  {isAdmin && !isLocked && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs no-print"
                      onClick={() => {
                        formDirectPayout.resetFields();
                        setIsDirectPayoutModalVisible(true);
                      }}
                    >
                      <Plus data-icon="inline-start" />
                      Thêm phát sinh
                    </Button>
                  )}
                </div>
                {allDirectPayouts.length === 0 ? (
                  <div className="text-xs text-slate-400 italic p-3 text-center bg-white rounded-lg border border-slate-100">
                    Chưa có khoản phụ cấp hoặc phát sinh ngoài nào trong tháng này.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {allDirectPayouts.map((dp) => (
                      <div
                        key={dp.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800">{dp.userName}</span>
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span className="text-slate-600 italic">{dp.reason}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <strong className="text-amber-700 font-bold">+{formatVND(dp.amount)}</strong>
                          {canEditTargetRow(dp.row) && (
                            <ConfirmDialog
                              title="Xóa khoản phát sinh / thưởng này?"
                              description={`Bạn có chắc muốn xóa "${dp.reason}" (${formatVND(dp.amount)}) của ${dp.userName}?`}
                              onConfirm={() => handleDeleteDirectPayout(dp.id, dp.row)}
                              okText="Xóa"
                              cancelText="Hủy"
                              danger
                            >
                              <Button
                                variant="ghost"
                                danger
                                size="icon-xs"
                                className="no-print"
                              >
                                <Trash2 />
                              </Button>
                            </ConfirmDialog>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : viewMode === 'daily' ? (
          <div>
            <DataTable
              dataSource={myWorkedJobs}
              columns={dailyColumns}
              rowKey={(item, idx) => `${item.jobId}_${idx}`}
              loading={loading}
              pagination={false}
              size="middle"
              scroll={{ x: 800 }}
              locale={{
                emptyText: 'Chưa có ca làm việc nào được ghi nhận trong tháng này',
              }}
            />
            {myRow && (
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-slate-600">
                  {!isEmployee && (
                    <div>
                      Lương cứng: <strong className="text-slate-900 font-bold">{formatVND(myRow.fixedSalary)}</strong>
                    </div>
                  )}
                  <div>
                    Thù lao Job ({myWorkedJobs.length} ca):{' '}
                    <strong className="text-emerald-700 font-bold">+{formatVND(myRow.totalVariablePay)}</strong>
                  </div>
                  {myRow.totalDirectPayout > 0 && (
                    <div>
                      Thưởng / Khác:{' '}
                      <strong className="text-amber-700 font-bold">+{formatVND(myRow.totalDirectPayout)}</strong>
                    </div>
                  )}
                  <div>
                    Nguồn chi: <strong className="text-[#005f5a] font-bold">{myRow.payoutSource || 'Tâm chuyển'}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-sm">
                    <span className="text-slate-500 font-semibold mr-1.5">Tổng thực lĩnh:</span>
                    <strong className="text-base font-black text-[#005f5a]" style={{ fontFamily: 'var(--font-display)' }}>
                      {isEmployee
                        ? formatVND((myRow.totalVariablePay || 0) + (myRow.totalDirectPayout || 0))
                        : formatVND(myRow.totalSalary)}
                    </strong>
                  </div>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => setPayslipRow(myRow)}
                    style={{ backgroundColor: '#007a73', borderColor: '#005f5a' }}
                  >
                    <FileText data-icon="inline-start" />
                    Xem Phiếu Lương
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'board' ? (
          <DataTable
            dataSource={filteredRows}
            columns={visibleBoardColumns}
            rowKey="userId"
            loading={loading}
            pagination={{
              pageSize: 20,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} nhân sự`,
            }}
            size="middle"
            scroll={{ x: 1080 }}
            expandable={
              !isEmployee
                ? {
                    expandedRowRender: (record: MatrixRow) => {
                      const jobs = getRowWorkedJobs(record);
                      if (jobs.length === 0) {
                        return (
                          <div className="p-3 text-xs text-slate-400 italic bg-slate-50 rounded">
                            Chưa có ca làm việc nào trong tháng này
                          </div>
                        );
                      }
                      return (
                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                          <div className="text-xs font-bold text-slate-700 mb-2">
                            Chi tiết chấm công từng ngày của {record.name}:
                          </div>
                          <DataTable
                            dataSource={jobs}
                            columns={dailyColumns}
                            rowKey={(j, i) => `${j.jobId}_${i}`}
                            pagination={false}
                            size="small"
                          />
                        </div>
                      );
                    },
                  }
                : undefined
            }
          />
        ) : (
          <DataTable
            bordered
            dataSource={filteredRows}
            columns={visibleGridColumns}
            rowKey="userId"
            loading={loading}
            pagination={{
              pageSize: 20,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} nhân sự`,
            }}
            size="small"
            scroll={{ x: filterActiveDaysOnly ? 1200 : 2200, y: 540 }}
          />
        )}
      </div>

      {/* Drawer Phiếu Lương Cá Nhân */}
      <Drawer
        swipeDirection="right"
        open={Boolean(activePayslipRow)}
        onOpenChange={(open) => {
          if (!open) setPayslipRow(null);
        }}
      >
        <DrawerContent className="max-w-[540px]">
          {activePayslipRow && (
            <DrawerHeader>
              <DrawerTitle className="font-bold text-slate-900 text-base" style={{ fontFamily: 'var(--font-display)' }}>
                Phiếu Lương Cá Nhân — {activePayslipRow.name}
              </DrawerTitle>
              <DrawerDescription className="text-xs text-slate-500">
                Kỳ lương Tháng {data.month}/{data.year} · Bộ phận:{' '}
                {formatUserDepartmentsLabel(activePayslipRow.department)}
              </DrawerDescription>
            </DrawerHeader>
          )}
          <div className="flex-1 overflow-y-auto p-5">
            {activePayslipRow && (
              <div className="flex flex-col gap-4">
                <div className="p-4 rounded-xl bg-[#e6f7f5] border border-[#80cbc4]">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#007a73]">
                        Tổng Thực Lĩnh Tháng {data.month}/{data.year}
                      </div>
                      <div className="text-2xl font-black text-[#005f5a] mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                        {isEmployee
                          ? formatVND((activePayslipRow.totalVariablePay || 0) + (activePayslipRow.totalDirectPayout || 0))
                          : formatVND(activePayslipRow.totalSalary)}
                      </div>
                    </div>
                    <Badge variant="teal" className="px-3 py-1 font-semibold">
                      {activePayslipRow.payoutSource || 'Tâm chuyển'}
                    </Badge>
                  </div>

                  <div className={`grid grid-cols-1 ${isEmployee ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5 mt-4 pt-3 border-t border-[#ccfbf1]`}>
                    {!isEmployee && (
                      <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                        <div className="text-[10px] text-slate-500 font-semibold">Lương cứng</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                          {formatVND(activePayslipRow.fixedSalary)}
                        </div>
                      </div>
                    )}
                    <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold">Thù lao Job</div>
                      <div className="text-xs font-bold text-emerald-700 mt-0.5">
                        +{formatVND(activePayslipRow.totalVariablePay)}
                      </div>
                    </div>
                    <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold">Thưởng / Khác</div>
                      <div className="text-xs font-bold text-amber-600 mt-0.5">
                        +{formatVND(activePayslipRow.totalDirectPayout)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">
                      Tài Khoản Nhận Chuyển Khoản
                    </div>
                    <div className="text-sm font-bold text-slate-800 mt-1">
                      {activePayslipRow.bankNumber
                        ? `${activePayslipRow.bankName} · ${activePayslipRow.bankNumber}`
                        : 'Chưa cập nhật số tài khoản'}
                    </div>
                    {activePayslipRow.delegateNote && (
                      <div className="text-xs text-slate-500 italic mt-1">
                        Ghi chú: {activePayslipRow.delegateNote}
                      </div>
                    )}
                  </div>
                  {canEditTargetRow(activePayslipRow) && !isEmployee && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedUserForSalary(activePayslipRow);
                        formSalary.setFieldsValue({
                          fixedSalary: activePayslipRow.fixedSalary,
                          payoutSource: activePayslipRow.payoutSource,
                          delegateNote: activePayslipRow.delegateNote,
                        });
                        setIsSalaryModalVisible(true);
                      }}
                    >
                      <Pencil data-icon="inline-start" />
                      Sửa lương cứng
                    </Button>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                      <Calendar className="size-3.5 text-[#00a299]" />
                      Chi Tiết Ca Quay / Sự Kiện ({getRowWorkedJobs(activePayslipRow).length} ca)
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {getRowWorkedJobs(activePayslipRow).length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        Không có ca làm việc nào trong kỳ này
                      </div>
                    ) : (
                      getRowWorkedJobs(activePayslipRow).map((j, idx) => {
                        const isDone = j.status === 'APPROVED';
                        const hasPay = j.dailyPay > 0;
                        const editable = canEditTargetRow(activePayslipRow);

                        return (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                                <span className="truncate">{j.jobTitle}</span>
                                {isDone ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                    Đã xong
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300 shrink-0">
                                    Đang làm
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                <span>
                                  Ngày {j.dateLabel}/{data.year} · Vai trò:{' '}
                                  <span className="font-semibold text-[#007a73]">{j.role}</span>
                                </span>
                                {j.hasPersonalDevice && (
                                  <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-300">
                                    Máy cá nhân (+15%)
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isDone ? (
                                hasPay ? (
                                  <span className="font-extrabold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                    +{formatVND(j.dailyPay)}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    {isEmployee ? '✓ Đã tính công (Chờ nhập mức)' : 'Chờ nhập lương'}
                                  </span>
                                )
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">
                                  Chưa xong Job
                                </span>
                              )}

                              {editable && isDone && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenJobPayModal(activePayslipRow, j)}
                                  className="text-xs"
                                >
                                  <Pencil data-icon="inline-start" />
                                  {hasPay ? 'Sửa' : 'Nhập lương'}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Dialog Nhập / Điều Chỉnh Thù Lao Job */}
      <Dialog
        open={isJobPayModalVisible}
        onOpenChange={(open) => {
          setIsJobPayModalVisible(open);
          if (!open) setSelectedJobForPay(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              Nhập / Điều chỉnh thù lao Job — {selectedJobForPay?.row.name}
            </DialogTitle>
          </DialogHeader>

          {selectedJobForPay && (
            <div className="flex flex-col gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-col gap-1">
                <div className="font-bold text-slate-800 text-sm">
                  {selectedJobForPay.jobTitle}
                </div>
                <div className="text-slate-600">
                  Ngày thực hiện: <strong>{selectedJobForPay.dateLabel}/{data.year}</strong> · Nhiệm vụ:{' '}
                  <strong className="text-[#007a73]">{selectedJobForPay.role}</strong>
                </div>
                <div className="text-emerald-700 font-semibold">
                  Trạng thái:{' '}
                  {selectedJobForPay.isSuperAdminOverride
                    ? 'Đã duyệt đặc cách bởi Thống Trị (Mở khóa nhập thù lao)'
                    : 'Đã hoàn thành Job đủ Check-in / Check-out Timemark'}
                </div>
                {selectedJobForPay.hasPersonalDevice && (
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-bold text-amber-800 w-fit mt-0.5">
                    Sử dụng thiết bị cá nhân (Chính sách +15% thù lao)
                  </div>
                )}
                {(selectedJobForPay.checkInProofUrl || selectedJobForPay.checkOutProofUrl) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200 mt-1.5">
                    {selectedJobForPay.checkInProofUrl && (
                      <a
                        href={imageLink(selectedJobForPay.checkInProofUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:underline"
                      >
                        Xem Timemark Check-in ↗
                      </a>
                    )}
                    {selectedJobForPay.checkOutProofUrl && (
                      <a
                        href={imageLink(selectedJobForPay.checkOutProofUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:underline"
                      >
                        Xem Timemark Check-out ↗
                      </a>
                    )}
                  </div>
                )}
              </div>

              <Form form={formJobPay} layout="vertical">
                <Form.Item
                  name="dailyPay"
                  label="Mức thù lao ca làm việc này (VNĐ)"
                  rules={[{ required: true, message: 'Vui lòng nhập mức thù lao!' }]}
                  extra="Nếu nhân sự sử dụng thiết bị cá nhân, hệ thống đã tự động tính tăng 15% thù lao theo chính sách."
                >
                  <NumberInput
                    thousandSeparator
                    min={0}
                    step={50000}
                    placeholder="VD: 200,000"
                    addonAfter="₫"
                  />
                </Form.Item>
              </Form>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsJobPayModalVisible(false);
                setSelectedJobForPay(null);
              }}
            >
              Đóng
            </Button>
            <Button variant="default" onClick={handleSaveJobPay}>
              Lưu Thù Lao
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Điều Chỉnh Lương Cứng */}
      <Dialog open={isSalaryModalVisible} onOpenChange={setIsSalaryModalVisible}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              Điều chỉnh lương cứng — {selectedUserForSalary?.name}
            </DialogTitle>
          </DialogHeader>

          <Form form={formSalary} layout="vertical">
            <Form.Item
              name="fixedSalary"
              label="Lương cứng kỳ này (VNĐ)"
              rules={[{ required: true, message: 'Vui lòng nhập mức lương cứng!' }]}
            >
              <NumberInput
                thousandSeparator
                min={0}
                step={100000}
                addonAfter="₫"
              />
            </Form.Item>
            <Form.Item name="payoutSource" label="Nguồn chi trả">
              <SelectField
                options={[
                  { value: 'Tâm chuyển', label: 'Tâm chuyển' },
                  { value: 'Ngọc chuyển', label: 'Ngọc chuyển' },
                  { value: 'Nc', label: 'Nc' },
                  { value: 'Chủ nhiệm duyệt', label: 'Chủ nhiệm duyệt' },
                  { value: 'Quỹ UTH-TV', label: 'Quỹ UTH-TV' },
                ]}
              />
            </Form.Item>
            <Form.Item name="delegateNote" label="Ghi chú ủy quyền chi trả">
              <Input
                className="h-8 text-xs"
                placeholder="VD: Tâm chuyển 19.920.000 VNĐ cho Thiện Nhân..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSalaryModalVisible(false)}>
              Đóng
            </Button>
            <Button variant="default" onClick={handleSaveFixedSalary}>
              Lưu Thay Đổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Thêm Khoản Chi Trực Tiếp / Thưởng */}
      <Dialog open={isDirectPayoutModalVisible} onOpenChange={setIsDirectPayoutModalVisible}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Thêm khoản chi trực tiếp / Thưởng sự kiện</DialogTitle>
          </DialogHeader>

          <Form form={formDirectPayout} layout="vertical">
            <Form.Item
              name="userId"
              label="Nhân sự nhận chi trả"
              rules={[{ required: true, message: 'Vui lòng chọn nhân sự!' }]}
            >
              <SelectField
                placeholder="Chọn nhân sự"
                showSearch
                options={eligibleRows
                  .filter((r) => canEditTargetRow(r))
                  .map((r) => ({
                    value: r.userId,
                    label: `${r.name} (${r.role === 'ADMIN' ? 'Admin - ' : ''}${r.department})`,
                  }))}
              />
            </Form.Item>
            <Form.Item
              name="amount"
              label="Số tiền chi (VNĐ)"
              rules={[{ required: true, message: 'Vui lòng nhập số tiền!' }]}
            >
              <NumberInput
                thousandSeparator
                min={0}
                step={50000}
                addonAfter="₫"
              />
            </Form.Item>
            <Form.Item
              name="reason"
              label="Nội dung / Lý do chi"
              rules={[{ required: true, message: 'Vui lòng nhập lý do chi!' }]}
            >
              <Input
                className="h-8 text-xs"
                placeholder="VD: Thù lao Khai giảng Hải Yến, Tiền phòng Bảo Trân..."
              />
            </Form.Item>
            <Form.Item
              name="date"
              label="Ngày chi (YYYY-MM-DD)"
              initialValue={dayjs().format('YYYY-MM-DD')}
              rules={[
                { required: true, message: 'Vui lòng nhập ngày chi!' },
                {
                  pattern: /^\d{4}-\d{2}-\d{2}$/,
                  message: 'Ngày chi phải đúng định dạng YYYY-MM-DD (VD: 2026-11-12)!',
                },
              ]}
            >
              <Input type="date" className="h-8 text-xs" />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDirectPayoutModalVisible(false)}
              disabled={isSubmittingDirectPayout}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              onClick={handleAddDirectPayout}
              loading={isSubmittingDirectPayout}
              disabled={isSubmittingDirectPayout}
            >
              Thêm Khoản Chi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
