import React, { useState, useMemo } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  InputNumber,
  Input,
  Select,
  message,
  Popover,
  Tooltip,
  Popconfirm,
  Spin,
  Drawer,
} from 'antd';
import {
  FileExcelOutlined,
  CheckCircleOutlined,
  LockOutlined,
  UnlockOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  DeleteOutlined,
  WalletOutlined,
  CalendarOutlined,
  GiftOutlined,
  BankOutlined,
  AppstoreOutlined,
  TableOutlined,
  LeftOutlined,
  RightOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
  EnvironmentOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { MatrixResponse, MatrixRow, User } from '../../models/entities';
import dayjs from 'dayjs';
import { payrollApi, jobsApi } from '../../controllers';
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
  TECHNICAL: { label: 'Kỹ thuật / Quay dựng', short: 'Kỹ thuật', color: '#0284c7', bg: '#f0f9ff' },
  CONTENT: { label: 'Biên tập / Content', short: 'Content', color: '#d97706', bg: '#fffbeb' },
  MC: { label: 'Dẫn chương trình (MC)', short: 'MC', color: '#db2777', bg: '#fdf2f8' },
  DESIGN: { label: 'Thiết kế ấn phẩm', short: 'Thiết kế', color: '#7c3aed', bg: '#f5f3ff' },
  LOGISTICS: { label: 'Hậu cần / Sản xuất', short: 'Hậu cần', color: '#059669', bg: '#ecfdf5' },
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
  const [viewMode, setViewMode] = useState<'daily' | 'board' | 'grid'>(isEmployee ? 'daily' : 'board');
  const [filterActiveDaysOnly, setFilterActiveDaysOnly] = useState<boolean>(true);
  const [formSalary] = Form.useForm();
  const [formJobPay] = Form.useForm();
  const [formDirectPayout] = Form.useForm();

  const eligibleRows = useMemo(() => {
    const rows = data?.rows || [];
    if (isEmployee) {
      return rows.filter((r) => r.userId === currentUser?.id);
    }
    return rows;
  }, [data?.rows, isEmployee, currentUser?.id]);

  const summaryGrandTotal = useMemo(() => {
    const total = eligibleRows.reduce((sum, r) => sum + (r.totalSalary || 0), 0);
    if (isEmployee) return total;
    return Math.max(total, data?.summary?.grandTotal || 0);
  }, [eligibleRows, data?.summary?.grandTotal, isEmployee]);

  const summaryFixed = useMemo(() => {
    const total = eligibleRows.reduce((sum, r) => sum + (r.fixedSalary || 0), 0);
    if (isEmployee) return total;
    return Math.max(total, data?.summary?.totalFixedSalary || 0);
  }, [eligibleRows, data?.summary?.totalFixedSalary, isEmployee]);

  const summaryVariable = useMemo(() => {
    const total = eligibleRows.reduce((sum, r) => sum + (r.totalVariablePay || 0), 0);
    if (isEmployee) return total;
    return Math.max(total, data?.summary?.totalVariableSalary || 0);
  }, [eligibleRows, data?.summary?.totalVariableSalary, isEmployee]);

  const summaryDirect = useMemo(() => {
    const total = eligibleRows.reduce((sum, r) => sum + (r.totalDirectPayout || 0), 0);
    if (isEmployee) return total;
    return Math.max(total, data?.summary?.totalDirectSalary || 0);
  }, [eligibleRows, data?.summary?.totalDirectSalary, isEmployee]);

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

  const handleExportExcel = () => {
    if (!data) return;
    payrollApi.exportExcel(data);
    message.success('Đang tạo và tải file Excel bảng lương UTH-TV...');
  };

  const handleApprovePeriod = async () => {
    if (!data || !data.period) return;
    try {
      await payrollApi.approvePeriod(data.period.id, currentUser?.name || 'Admin');
      message.success('Đã phê duyệt và khóa sổ bảng lương kỳ này! Mọi chỉnh sửa đã bị khóa.');
      onRefresh();
    } catch (err: any) {
      message.error(err?.message || 'Duyệt bảng lương thất bại!');
    }
  };

  const handleReopenPeriod = async () => {
    if (!data || !data.period || !isSuperAdmin) return;
    try {
      await payrollApi.reopenPeriod(data.period.id);
      message.success('Đã mở khóa bảng lương và chuyển về trạng thái Chưa duyệt!');
      onRefresh();
    } catch (err: any) {
      message.error(err?.message || 'Mở khóa bảng lương thất bại!');
    }
  };

  const handleSaveFixedSalary = async () => {
    if (!data || !data.period || !selectedUserForSalary) return;
    if (!isSuperAdmin && selectedUserForSalary.role === 'ADMIN') {
      message.error('Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin!');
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
      message.success(`Đã cập nhật lương cứng cho ${selectedUserForSalary.name}!`);
      setIsSalaryModalVisible(false);
      onRefresh();
    } catch (err: any) {
      message.error(err?.message || 'Lưu thông tin thất bại!');
    }
  };

  const handleAddDirectPayout = async () => {
    if (!data || !data.period) return;
    try {
      const values = await formDirectPayout.validateFields();
      const targetRow = (data.rows || []).find((r) => r.userId === values.userId);
      if (!isSuperAdmin && targetRow?.role === 'ADMIN') {
        message.error('Chỉ Thống Trị mới có quyền thêm thưởng / khoản chi cho Admin!');
        return;
      }
      await payrollApi.addDirectPayout(
        data.period.id,
        values.userId,
        values.amount,
        values.reason,
        values.date
      );
      message.success('Đã thêm khoản chi trực tiếp / Thưởng sự kiện!');
      formDirectPayout.resetFields();
      setIsDirectPayoutModalVisible(false);
      onRefresh();
    } catch (err: any) {
      message.error(err?.message || 'Thêm khoản chi thất bại!');
    }
  };

  const handleDeleteDirectPayout = async (id: string) => {
    try {
      await payrollApi.deleteDirectPayout(id);
      message.success('Đã xóa khoản chi!');
      onRefresh();
    } catch {
      message.error('Xóa thất bại!');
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
    }
  ) => {
    if (Boolean(data?.period?.isLocked || data?.period?.status === 'APPROVED')) {
      message.warning('Bảng lương kỳ này đã được duyệt và khóa sổ!');
      return;
    }
    if (!isSuperAdmin && row.role === 'ADMIN') {
      message.error('Chỉ Thống Trị mới có quyền nhập / chỉnh sửa thù lao của Admin!');
      return;
    }
    if (!isAdmin) return;
    if (jobItem.status !== 'APPROVED') {
      message.warning(
        'Ca làm việc này chưa xác nhận hoàn thành! Vui lòng xác nhận hoàn thành Job trước khi nhập thù lao.'
      );
      return;
    }
    if (!jobItem.assignmentId) {
      message.error('Không tìm thấy mã phân công ca làm việc!');
      return;
    }
    setSelectedJobForPay({
      row,
      ...jobItem,
    });
    formJobPay.setFieldsValue({
      dailyPay: jobItem.dailyPay > 0 ? jobItem.dailyPay : 200000,
    });
    setIsJobPayModalVisible(true);
  };

  const handleSaveJobPay = async () => {
    if (!selectedJobForPay) return;
    if (!isSuperAdmin && selectedJobForPay.row.role === 'ADMIN') {
      message.error('Chỉ Thống Trị mới có quyền nhập / chỉnh sửa thù lao của Admin!');
      return;
    }
    if (selectedJobForPay.status !== 'APPROVED') {
      message.error('Chỉ được nhập thù lao sau khi Job đã hoàn thành!');
      return;
    }
    try {
      const values = await formJobPay.validateFields();
      await jobsApi.updateAssignment(selectedJobForPay.assignmentId, {
        dailyPay: Number(values.dailyPay) || 0,
      });
      message.success(
        `Đã cập nhật thù lao Job "${selectedJobForPay.jobTitle}" cho ${selectedJobForPay.row.name}!`
      );
      setIsJobPayModalVisible(false);
      setSelectedJobForPay(null);
      onRefresh();
    } catch (err: any) {
      message.error(err?.message || 'Cập nhật thù lao Job thất bại!');
    }
  };

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spin tip="Đang tải dữ liệu bảng lương..." />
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

  const filteredRows = eligibleRows.filter((row) => {
    const matchesDept = filterDepartment === 'ALL' || row.department === filterDepartment;
    const term = searchText.toLowerCase();
    const matchesSearch =
      (row.name || '').toLowerCase().includes(term) ||
      (row.bankNumber || '').toLowerCase().includes(term) ||
      (row.payoutSource || '').toLowerCase().includes(term) ||
      (row.delegateNote || '').toLowerCase().includes(term);
    return matchesDept && matchesSearch;
  });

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

  const safeGrandTotal = Math.max(summaryGrandTotal, 1);
  const fixedPct = Math.round((summaryFixed / safeGrandTotal) * 100);
  const varPct = Math.round((summaryVariable / safeGrandTotal) * 100);
  const directPct = Math.round((summaryDirect / safeGrandTotal) * 100);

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
                <ClockCircleOutlined className="text-slate-400" /> {item.shiftTime}
              </span>
            )}
            {item.location && (
              <span className="flex items-center gap-1">
                <EnvironmentOutlined className="text-slate-400" /> {item.location}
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
        const isApproved = item.status === 'APPROVED';
        return isApproved ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300">
            <CheckCircleOutlined /> Đã duyệt công
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-300">
            <ClockCircleOutlined /> Đang làm / Chờ duyệt
          </span>
        );
      },
    },
    ...(!isEmployee
      ? [
          {
            title: 'Thù Lao Job',
            key: 'dailyPay',
            width: 160,
            align: 'right' as const,
            render: (item: any) => {
              const isApproved = item.status === 'APPROVED';
              return (
                <div className="text-right">
                  {isApproved && item.dailyPay > 0 ? (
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
        ]
      : []),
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
        const dept = DEPT_META[record.department] || DEPT_META.ALL;
        const initials = (name || 'U')
          .split(' ')
          .slice(-2)
          .map((w) => w[0])
          .join('')
          .toUpperCase();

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
            <Tooltip title="Điều chỉnh lương cứng">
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
                className="w-6 h-6 rounded-md flex items-center justify-center bg-slate-50 hover:bg-sky-50 text-slate-400 hover:text-sky-600 border border-slate-200 transition-colors cursor-pointer"
              >
                <EditOutlined style={{ fontSize: 11 }} />
              </button>
            </Tooltip>
          ) : (
            canEditPayroll &&
            record.role === 'ADMIN' && (
              <Tooltip title="Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin">
                <span className="w-6 h-6 rounded-md flex items-center justify-center bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed">
                  <LockOutlined style={{ fontSize: 10 }} />
                </span>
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
                <Popover
                  key={`${item.jobId}_${idx}`}
                  placement="top"
                  content={
                    <div className="w-64 text-xs space-y-1.5">
                      <div className="font-bold text-slate-800 pb-1 border-b border-slate-100 flex justify-between items-center gap-2">
                        <span>{item.jobTitle}</span>
                        {isJobDone ? (
                          !isEmployee ? (
                            hasPay ? (
                              <span className="text-emerald-600 font-extrabold">
                                +{formatVND(item.dailyPay)}
                              </span>
                            ) : (
                              <span className="text-amber-600 font-bold">Chờ nhập lương</span>
                            )
                          ) : (
                            <span className="text-emerald-600 font-bold">Đã hoàn thành</span>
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
                      <div className="text-slate-500">
                        Nhiệm vụ: <strong className="text-[#007a73]">{item.role}</strong>
                      </div>
                      <div className="text-slate-500">
                        Trạng thái Job:{' '}
                        {isJobDone ? (
                          <strong className="text-emerald-700">
                            {item.isSuperAdminOverride ? '⚡ Đã duyệt đặc cách' : '✅ Đã hoàn thành'}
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
                              href={item.checkInProofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:underline"
                            >
                              📍 Timemark Check-in ↗
                            </a>
                          )}
                          {item.checkOutProofUrl && (
                            <a
                              href={item.checkOutProofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:underline"
                            >
                              🏁 Timemark Check-out ↗
                            </a>
                          )}
                        </div>
                      )}

                      {editable && isJobDone && (
                        <div className="pt-1 border-t border-slate-100">
                          <Button
                            type="primary"
                            size="small"
                            block
                            icon={<EditOutlined />}
                            onClick={() => handleOpenJobPayModal(record, item)}
                          >
                            {hasPay ? 'Điều chỉnh thù lao' : 'Nhập thù lao ca này'}
                          </Button>
                        </div>
                      )}
                      {editable && !isJobDone && (
                        <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                          <div className="text-[11px] text-amber-700">
                            🔒 Cần hoàn tất Check-in/Check-out Timemark & ấn <strong>Hoàn thành Job</strong> mới mở khóa nhập lương.
                            {item.missingReasons && item.missingReasons.length > 0 && (
                              <ul className="list-disc pl-4 mt-1 text-[10px] text-rose-600 space-y-0.5">
                                {item.missingReasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          {isSuperAdmin && item.assignmentId && (
                            <Popconfirm
                              title="Duyệt đặc cách hoàn thành Job?"
                              description="Mở khóa đặc cách cho nhân sự này và nhập mức lương ngay?"
                              onConfirm={async () => {
                                try {
                                  await jobsApi.updateAssignment(item.assignmentId, {
                                    status: 'APPROVED',
                                    completedAt: new Date().toISOString(),
                                    isSuperAdminOverride: true,
                                  });
                                  message.success('⚡ Đã duyệt đặc cách hoàn thành Job! Mời nhập mức lương.');
                                  onRefresh();
                                  handleOpenJobPayModal(record, {
                                    ...item,
                                    status: 'APPROVED',
                                  });
                                } catch (err: any) {
                                  message.error(err?.message || 'Duyệt đặc cách thất bại!');
                                }
                              }}
                              okText="Duyệt đặc cách"
                              cancelText="Hủy"
                            >
                              <Button
                                size="small"
                                block
                                icon={<ThunderboltOutlined />}
                                className="!text-[11px] !bg-amber-50 !text-amber-800 !border-amber-300 hover:!bg-amber-100 font-bold"
                              >
                                ⚡ Duyệt đặc cách & Nhập lương
                              </Button>
                            </Popconfirm>
                          )}
                        </div>
                      )}
                    </div>
                  }
                >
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
                    ) : isEmployee ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Đã xong
                      </span>
                    ) : hasPay ? (
                      <span className="mp-job-chip-pay">+{formatShort(item.dailyPay)}</span>
                    ) : (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                        {editable ? '+ Nhập lương' : 'Chờ nhập'}
                      </span>
                    )}
                  </div>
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
                  <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                    <span className="font-bold text-amber-600">+{formatVND(dp.amount)}</span>
                    {canEditTargetRow(record) && (
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined style={{ fontSize: 10 }} />}
                        onClick={() => handleDeleteDirectPayout(dp.id)}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null;

        return (
          <div className="flex items-center justify-end gap-1.5">
            {val > 0 ? (
              <Popover content={detailPop} trigger="hover" placement="topRight">
                <span className="font-bold text-xs text-amber-600 cursor-pointer underline decoration-dotted decoration-amber-300">
                  +{formatVND(val)}
                </span>
              </Popover>
            ) : (
              <span className="text-slate-300 text-xs">—</span>
            )}
            {canEditTargetRow(record) && data.period && (
              <Tooltip title={`Thêm thưởng cho ${record.name}`}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    formDirectPayout.setFieldsValue({
                      userId: record.userId,
                      date: dayjs().format('YYYY-MM-DD'),
                    });
                    setIsDirectPayoutModalVisible(true);
                  }}
                  className="w-6 h-6 rounded-md flex items-center justify-center bg-slate-50 hover:bg-amber-50 text-slate-400 hover:text-amber-600 border border-slate-200 transition-colors cursor-pointer"
                >
                  <PlusOutlined style={{ fontSize: 10 }} />
                </button>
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
            <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full inline-block">
              {src || 'Tâm chuyển'}
            </span>
            {record.delegateNote && (
              <div className="text-[10px] text-slate-400 italic mt-0.5 truncate max-w-[110px]">
                {record.delegateNote}
              </div>
            )}
          </div>
          <Button
            size="small"
            icon={<FileTextOutlined />}
            onClick={() => setPayslipRow(record)}
            className="text-xs flex-shrink-0"
          >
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
      width: 44,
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
      width: 200,
      fixed: 'left',
      render: (name: string, record: MatrixRow) => (
        <div className="cursor-pointer" onClick={() => setPayslipRow(record)}>
          <div className="font-bold text-slate-800 text-xs hover:text-[#007a73]">{name}</div>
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
      width: 105,
      fixed: 'left',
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
          <Popover
            placement="top"
            content={
              <div className="text-xs space-y-2 w-64">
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
                      <div className="flex items-center gap-1.5 flex-shrink-0">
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
                            size="small"
                            type="primary"
                            icon={<EditOutlined style={{ fontSize: 10 }} />}
                            className="h-5 px-1.5 text-[10px]"
                            onClick={() =>
                              handleOpenJobPayModal(record, {
                                assignmentId: j.assignmentId || j.id || '',
                                jobId: j.jobId,
                                jobTitle: j.jobTitle || `Job ngày ${dayNum}`,
                                dateLabel,
                                role: j.roleTitle || j.role || 'Thành viên',
                                dailyPay: pay,
                                status: j.status || 'APPROVED',
                              })
                            }
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            }
          >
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
          </Popover>
        );
      },
    });
  });

  gridColumns.push(
    {
      title: '∑ Phát Sinh',
      dataIndex: 'totalVariablePay',
      key: 'totalVariablePay',
      width: 115,
      fixed: 'right',
      align: 'right' as const,
      render: (val: number) => (
        <span className={`font-bold text-xs ${val > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
          {val > 0 ? `+${formatShort(val)}` : '—'}
        </span>
      ),
    },
    {
      title: 'Thực Lĩnh',
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      width: 135,
      fixed: 'right',
      align: 'right' as const,
      render: (val: number) => (
        <span className="font-extrabold text-xs text-[#007a73] bg-[#f0fdfa] px-2 py-1 rounded-md border border-[#99f6e4]">
          {formatVND(val)}
        </span>
      ),
    }
  );

  return (
    <div className="mp-container">

      <div className="mp-command-bar">
        <div className="mp-period-cluster">
          <div className="mp-period-stepper">
            <button
              type="button"
              className="mp-step-btn"
              onClick={() => handleStepPeriod(-1)}
              title="Tháng trước"
            >
              <LeftOutlined style={{ fontSize: 12 }} />
            </button>
            <Select
              value={`${data.month}-${data.year}`}
              onChange={(val) => {
                const [m, y] = val.split('-').map(Number);
                onSelectPeriod(m, y);
              }}
              variant="borderless"
              size="small"
              className="w-36 font-bold text-slate-800"
              options={Array.from({ length: 24 }, (_, idx) => {
                const m = (idx % 12) + 1;
                const y = 2025 + Math.floor(idx / 12);
                return {
                  value: `${m}-${y}`,
                  label: `Tháng ${String(m).padStart(2, '0')}/${y}`,
                };
              })}
            />
            <button
              type="button"
              className="mp-step-btn"
              onClick={() => handleStepPeriod(1)}
              title="Tháng sau"
            >
              <RightOutlined style={{ fontSize: 12 }} />
            </button>
          </div>

          <div className="mp-title-block">
            <div className="mp-title-row">
              <h2 className="mp-main-heading">
                {isEmployee
                  ? `Bảng Chấm Công & Thu Nhập Của Bạn Tháng ${data.month}/${data.year}`
                  : (data.period?.title || `Bảng Lương & Chấm Công Tháng ${data.month}/${data.year}`)}
              </h2>
              {isLocked ? (
                <span className="mp-badge mp-badge-approved">
                  <LockOutlined /> Đã duyệt & Khóa sổ
                </span>
              ) : (
                <span className="mp-badge mp-badge-pending">Chưa duyệt (Đang mở)</span>
              )}
            </div>
            <p className="mp-subtitle">
              {isEmployee
                ? 'Chi tiết số ca tác nghiệp theo ngày, thù lao phát sinh và các khoản thưởng cá nhân trong kỳ.'
                : isLocked
                ? `Bảng lương đã được phê duyệt${data.period?.approvedBy ? ` bởi ${data.period.approvedBy}` : ''} và khóa chỉnh sửa. Chỉ Thống Trị mới có quyền mở lại.`
                : 'Tổng hợp tự động từ lương cứng, chấm công sự kiện theo ngày và các khoản thưởng trực tiếp'}
            </p>
          </div>
        </div>

        <div className="mp-action-cluster">
          {isAdmin && (
            <Button
              icon={<FileExcelOutlined />}
              onClick={handleExportExcel}
              style={{ color: '#047857', borderColor: '#a7f3d0', background: '#ecfdf5' }}
            >
              Xuất Excel
            </Button>
          )}

          {canEditPayroll && data.period && (
            <>
              <Button
                icon={<PlusOutlined />}
                onClick={() => {
                  formDirectPayout.resetFields();
                  setIsDirectPayoutModalVisible(true);
                }}
                style={{ color: '#b45309', borderColor: '#fde68a', background: '#fffbeb' }}
              >
                Thêm Thưởng
              </Button>

              <Popconfirm
                title="Xác nhận duyệt và khóa bảng lương?"
                description="Sau khi duyệt, bảng lương sẽ khóa hoàn toàn. Admin không thể sửa nữa (chỉ Thống Trị mới mở lại được)."
                onConfirm={handleApprovePeriod}
                okText="Duyệt & Khóa Sổ"
                cancelText="Hủy"
              >
                <Button type="primary" icon={<CheckCircleOutlined />}>
                  Duyệt Bảng Lương
                </Button>
              </Popconfirm>
            </>
          )}

          {isLocked && isSuperAdmin && data.period && (
            <Popconfirm
              title="Mở khóa & chuyển về trạng thái Chưa duyệt?"
              description="Bảng lương sẽ được mở lại để Admin chỉnh sửa lương cứng, thưởng và chấm công."
              onConfirm={handleReopenPeriod}
              okText="Mở Khóa & Hủy Duyệt"
              cancelText="Đóng"
            >
              <Button danger icon={<UnlockOutlined />} className="font-semibold">
                Mở Lại (Chuyển Về Chưa Duyệt)
              </Button>
            </Popconfirm>
          )}

          {isLocked && !isSuperAdmin && isAdmin && (
            <Tooltip title="Bảng lương đã được duyệt. Chỉ tài khoản Thống Trị mới có quyền mở khóa lại.">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg select-none">
                <LockOutlined /> Đã chốt sổ (Chỉ Thống Trị mở lại)
              </span>
            </Tooltip>
          )}
        </div>
      </div>

      {!isEmployee && (
        <div className="mp-bento-grid">
          <div className="mp-bento-card primary-card">
            <div className="mp-bento-top">
              <span className="mp-bento-label" style={{ color: '#005f5a' }}>
                Tổng Thực Chi Kỳ Lương
              </span>
              <div className="mp-bento-icon" style={{ background: '#007a73', color: '#ffffff' }}>
                <WalletOutlined />
              </div>
            </div>
            <div className="mp-bento-amount" style={{ color: '#005f5a' }}>
              {formatVND(summaryGrandTotal)}
            </div>
            <div className="mp-bento-footer">
              <div className="mp-progress-track">
                <div className="mp-progress-fill" style={{ width: '100%', background: '#007a73' }} />
              </div>
              <div className="mp-bento-meta">
                <span>{`${eligibleRows.length} nhân sự trong bảng lương`}</span>
                <span className="font-bold text-[#005f5a]">100% ngân sách</span>
              </div>
            </div>
          </div>

          <div className="mp-bento-card fixed-card">
            <div className="mp-bento-top">
              <span className="mp-bento-label">
                Quỹ Lương Cứng (Fixed)
              </span>
              <div className="mp-bento-icon" style={{ background: '#0284c7', color: '#ffffff' }}>
                <BankOutlined />
              </div>
            </div>
            <div className="mp-bento-amount">{formatVND(summaryFixed)}</div>
            <div className="mp-bento-footer">
              <div className="mp-progress-track">
                <div
                  className="mp-progress-fill"
                  style={{ width: `${fixedPct}%`, background: '#0284c7' }}
                />
              </div>
              <div className="mp-bento-meta">
                <span>Định mức cố định hàng tháng</span>
                <span className="font-bold text-sky-700">{fixedPct}% tỷ trọng</span>
              </div>
            </div>
          </div>

          <div className="mp-bento-card variable-card">
            <div className="mp-bento-top">
              <span className="mp-bento-label">
                Thù Lao Chạy Job (Variable)
              </span>
              <div className="mp-bento-icon" style={{ background: '#059669', color: '#ffffff' }}>
                <ThunderboltOutlined />
              </div>
            </div>
            <div className="mp-bento-amount" style={{ color: '#047857' }}>
              +{formatVND(summaryVariable)}
            </div>
            <div className="mp-bento-footer">
              <div className="mp-progress-track">
                <div
                  className="mp-progress-fill"
                  style={{ width: `${varPct}%`, background: '#059669' }}
                />
              </div>
              <div className="mp-bento-meta">
                <span>{`Tổng hợp từ ${data.summary.totalActiveJobs} sự kiện`}</span>
                <span className="font-bold text-emerald-700">{varPct}% tỷ trọng</span>
              </div>
            </div>
          </div>

          <div className="mp-bento-card direct-card">
            <div className="mp-bento-top">
              <span className="mp-bento-label">
                Thưởng & Chi Trực Tiếp
              </span>
              <div className="mp-bento-icon" style={{ background: '#d97706', color: '#ffffff' }}>
                <GiftOutlined />
              </div>
            </div>
            <div className="mp-bento-amount" style={{ color: '#b45309' }}>
              +{formatVND(summaryDirect)}
            </div>
            <div className="mp-bento-footer">
              <div className="mp-progress-track">
                <div
                  className="mp-progress-fill"
                  style={{ width: `${directPct}%`, background: '#d97706' }}
                />
              </div>
              <div className="mp-bento-meta">
                <span>Phụ cấp & thưởng nóng sự kiện</span>
                <span className="font-bold text-amber-700">{directPct}% tỷ trọng</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mp-toolbar">
        {!isEmployee ? (
          <div className="mp-dept-pills">
            {Object.entries(DEPT_META).map(([key, meta]) => {
              const count =
                key === 'ALL'
                  ? eligibleRows.length
                  : eligibleRows.filter((r) => r.department === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterDepartment(key)}
                  className={`mp-dept-pill ${filterDepartment === key ? 'active' : ''}`}
                >
                  <span>{meta.short}</span>
                  <span className="mp-dept-count">{count}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-2 py-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
            Bảng chấm công cá nhân của:{' '}
            <strong className="text-slate-900 font-bold">{currentUser?.name}</strong> ({currentUser?.department})
          </div>
        )}

        <div className="mp-toolbar-right">
          {!isEmployee && (
            <Input
              placeholder="Tìm tên nhân sự, STK, nguồn chi..."
              prefix={<SearchOutlined className="text-slate-400 text-xs" />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="w-full sm:w-64"
            />
          )}

          <div className="mp-view-switcher">
            {isEmployee ? (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode('daily')}
                  className={`mp-view-btn ${viewMode === 'daily' ? 'active' : ''}`}
                >
                  <CalendarOutlined />
                  <span>Dọc Theo Từng Ngày</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('board')}
                  className={`mp-view-btn ${viewMode === 'board' ? 'active' : ''}`}
                >
                  <AppstoreOutlined />
                  <span>Bảng Tổng Hợp</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode('board')}
                  className={`mp-view-btn ${viewMode === 'board' ? 'active' : ''}`}
                >
                  <AppstoreOutlined />
                  <span>Bảng Tổng Hợp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`mp-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                >
                  <TableOutlined />
                  <span>Lưới Theo Ngày</span>
                </button>
              </>
            )}
          </div>

          {!isEmployee && viewMode === 'grid' && (
            <div className="mp-view-switcher">
              <button
                type="button"
                onClick={() => setFilterActiveDaysOnly(true)}
                className={`mp-view-btn ${filterActiveDaysOnly ? 'active' : ''}`}
              >
                Ngày có Job
              </button>
              <button
                type="button"
                onClick={() => setFilterActiveDaysOnly(false)}
                className={`mp-view-btn ${!filterActiveDaysOnly ? 'active' : ''}`}
              >
                Đủ 30 ngày
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mp-board-card">
        {viewMode === 'daily' ? (
          <div>
            <Table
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
                  <div>
                    Lương cứng: <strong className="text-slate-900 font-bold">{formatVND(myRow.fixedSalary)}</strong>
                  </div>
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
                      {formatVND(myRow.totalSalary)}
                    </strong>
                  </div>
                  <Button
                    type="primary"
                    size="small"
                    icon={<FileTextOutlined />}
                    onClick={() => setPayslipRow(myRow)}
                    style={{ backgroundColor: '#007a73', borderColor: '#005f5a' }}
                  >
                    Xem Phiếu Lương
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'board' ? (
          <Table
            dataSource={filteredRows}
            columns={boardColumns}
            rowKey="userId"
            loading={loading}
            pagination={false}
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
                          <Table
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
          <Table
            bordered
            dataSource={filteredRows}
            columns={gridColumns}
            rowKey="userId"
            loading={loading}
            pagination={false}
            size="small"
            scroll={{ x: filterActiveDaysOnly ? 1200 : 2200, y: 540 }}
          />
        )}
      </div>

      <Drawer
        title={
          activePayslipRow && (
            <div className="flex items-center justify-between pr-4">
              <div>
                <div className="font-bold text-slate-900 text-base" style={{ fontFamily: 'var(--font-display)' }}>
                  Phiếu Lương Cá Nhân — {activePayslipRow.name}
                </div>
                <div className="text-xs text-slate-500 font-normal mt-0.5">
                  Kỳ lương Tháng {data.month}/{data.year} · Bộ phận:{' '}
                  {DEPT_META[activePayslipRow.department]?.label || activePayslipRow.department}
                </div>
              </div>
            </div>
          )
        }
        placement="right"
        width={540}
        onClose={() => setPayslipRow(null)}
        open={Boolean(activePayslipRow)}
      >
        {activePayslipRow && (
          <div className="space-y-4">

            <div className="p-4 rounded-xl bg-[#e6f7f5] border border-[#80cbc4]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#007a73]">
                    Tổng Thực Lĩnh Tháng {data.month}/{data.year}
                  </div>
                  <div className="text-2xl font-black text-[#005f5a] mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                    {formatVND(activePayslipRow.totalSalary)}
                  </div>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white border border-[#99f6e4] text-[#007a73]">
                  {activePayslipRow.payoutSource || 'Tâm chuyển'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-[#ccfbf1]">
                <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold">Lương cứng</div>
                  <div className="text-xs font-bold text-slate-800 mt-0.5">
                    {formatVND(activePayslipRow.fixedSalary)}
                  </div>
                </div>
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
              {canEditTargetRow(activePayslipRow) && (
                <Button
                  size="small"
                  icon={<EditOutlined />}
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
                  Sửa lương cứng
                </Button>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <CalendarOutlined className="text-[#00a299]" />
                  Chi Tiết Ca Quay / Sự Kiện ({getRowWorkedJobs(activePayslipRow).length} ca)
                </span>
              </div>
              <div className="space-y-2">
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
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                                Đã xong
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300 flex-shrink-0">
                                Đang làm
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Ngày {j.dateLabel}/{data.year} · Vai trò:{' '}
                            <span className="font-semibold text-[#007a73]">{j.role}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {isDone ? (
                            isEmployee ? (
                              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                ✓ Đã tính công
                              </span>
                            ) : hasPay ? (
                              <span className="font-extrabold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                +{formatVND(j.dailyPay)}
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                Chờ nhập lương
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Chưa xong Job
                            </span>
                          )}

                          {editable && isDone && (
                            <Button
                              size="small"
                              type={hasPay ? 'default' : 'primary'}
                              icon={<EditOutlined />}
                              onClick={() => handleOpenJobPayModal(activePayslipRow, j)}
                              className="text-xs"
                            >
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
      </Drawer>

      <Modal
        title={`Nhập / Điều chỉnh thù lao Job — ${selectedJobForPay?.row.name}`}
        open={isJobPayModalVisible}
        onOk={handleSaveJobPay}
        onCancel={() => {
          setIsJobPayModalVisible(false);
          setSelectedJobForPay(null);
        }}
        okText="Lưu Thù Lao"
        cancelText="Đóng"
      >
        {selectedJobForPay && (
          <div className="space-y-3 mt-2">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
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
                  ? '⚡ Đã duyệt đặc cách bởi Thống Trị (Mở khóa nhập thù lao)'
                  : '✅ Đã hoàn thành Job đủ Check-in / Check-out Timemark'}
              </div>
              {(selectedJobForPay.checkInProofUrl || selectedJobForPay.checkOutProofUrl) && (
                <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200 mt-1.5">
                  {selectedJobForPay.checkInProofUrl && (
                    <a
                      href={selectedJobForPay.checkInProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:underline"
                    >
                      📍 Xem Timemark Check-in ↗
                    </a>
                  )}
                  {selectedJobForPay.checkOutProofUrl && (
                    <a
                      href={selectedJobForPay.checkOutProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:underline"
                    >
                      🏁 Xem Timemark Check-out ↗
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
              >
                <InputNumber
                  className="w-full"
                  formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
                  min={0}
                  step={50000}
                  placeholder="VD: 200,000"
                />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      <Modal
        title={`Điều chỉnh lương cứng — ${selectedUserForSalary?.name}`}
        open={isSalaryModalVisible}
        onOk={handleSaveFixedSalary}
        onCancel={() => setIsSalaryModalVisible(false)}
        okText="Lưu Thay Đổi"
        cancelText="Đóng"
      >
        <Form form={formSalary} layout="vertical" className="mt-2">
          <Form.Item
            name="fixedSalary"
            label="Lương cứng kỳ này (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập mức lương cứng!' }]}
          >
            <InputNumber
              className="w-full"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
              min={0}
              step={100000}
            />
          </Form.Item>
          <Form.Item name="payoutSource" label="Nguồn chi trả">
            <Select
              options={[
                { value: 'Tâm chuyển', label: 'Tâm chuyển' },
                { value: 'Ngọc chuyển', label: 'Ngọc chuyển' },
                { value: 'Nc', label: 'Nc' },
                { value: 'Chủ nhiệm duyệt', label: 'Chủ nhiệm duyệt' },
              ]}
            />
          </Form.Item>
          <Form.Item name="delegateNote" label="Ghi chú ủy quyền chi trả">
            <Input placeholder="VD: Tâm chuyển 19.920.000 VNĐ cho Thiện Nhân..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Thêm khoản chi trực tiếp / Thưởng sự kiện"
        open={isDirectPayoutModalVisible}
        onOk={handleAddDirectPayout}
        onCancel={() => setIsDirectPayoutModalVisible(false)}
        okText="Thêm Khoản Chi"
        cancelText="Hủy"
      >
        <Form form={formDirectPayout} layout="vertical" className="mt-2">
          <Form.Item
            name="userId"
            label="Nhân sự nhận chi trả"
            rules={[{ required: true, message: 'Vui lòng chọn nhân sự!' }]}
          >
            <Select
              placeholder="Chọn nhân sự"
              showSearch
              optionFilterProp="label"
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
            <InputNumber
              className="w-full"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
              min={0}
              step={50000}
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Nội dung / Lý do chi"
            rules={[{ required: true, message: 'Vui lòng nhập lý do chi!' }]}
          >
            <Input placeholder="VD: Thù lao Khai giảng Hải Yến, Tiền phòng Bảo Trân..." />
          </Form.Item>
          <Form.Item name="date" label="Ngày chi (YYYY-MM-DD)">
            <Input placeholder="2026-11-12" defaultValue={dayjs().format('YYYY-MM-DD')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
