import React, { useState } from 'react';
import {
  Table,
  Button,
  Tag,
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
  FilterOutlined,
  DownloadOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { MatrixResponse, MatrixRow, User } from '../types';
import dayjs from 'dayjs';
import { payrollApi } from '../services/supabaseApi';
import './MatrixHeader.css';
import './MatrixTable.css';

interface MatrixPayrollProps {
  data: MatrixResponse | null;
  loading: boolean;
  currentUser: User | null;
  onRefresh: () => void;
  onSelectPeriod: (month: number, year: number) => void;
}

export const MatrixPayroll: React.FC<MatrixPayrollProps> = ({
  data,
  loading,
  currentUser,
  onRefresh,
  onSelectPeriod,
}) => {
  const [selectedUserForSalary, setSelectedUserForSalary] = useState<MatrixRow | null>(null);
  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);
  const [isDirectPayoutModalVisible, setIsDirectPayoutModalVisible] = useState(false);
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const [filterActiveDaysOnly, setFilterActiveDaysOnly] = useState<boolean>(true);
  const [formSalary] = Form.useForm();
  const [formDirectPayout] = Form.useForm();

  const isAdmin = currentUser?.role === 'ADMIN';

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const formatShort = (num: number = 0) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}tr`;
    if (num >= 1000) return `${Math.round(num / 1000)}k`;
    return `${num}`;
  };

  const handleExportExcel = () => {
    if (!data) return;
    window.open(payrollApi.exportExcelUrl(data.month, data.year), '_blank');
    message.success('Đang tạo và tải file Excel bảng lương UTH-TV...');
  };

  const handleApprovePeriod = async () => {
    if (!data || !data.period) return;
    try {
      await payrollApi.approvePeriod(data.period.id, currentUser?.name || 'Admin Tâm');
      message.success('Đã duyệt toàn bộ bảng lương kỳ này!');
      onRefresh();
    } catch {
      message.error('Duyệt bảng lương thất bại!');
    }
  };

  const handleToggleLock = async () => {
    if (!data || !data.period) return;
    try {
      await payrollApi.lockPeriod(data.period.id, !data.period.isLocked);
      message.success(data.period.isLocked ? 'Đã mở khóa kỳ lương!' : 'Đã khóa bảng lương an toàn!');
      onRefresh();
    } catch {
      message.error('Thao tác khóa thất bại!');
    }
  };

  const handleSaveFixedSalary = async () => {
    if (!data || !data.period || !selectedUserForSalary) return;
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
    } catch {
      message.error('Lưu thông tin thất bại!');
    }
  };

  const handleAddDirectPayout = async () => {
    if (!data || !data.period) return;
    try {
      const values = await formDirectPayout.validateFields();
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
    } catch {
      message.error('Thêm khoản chi thất bại!');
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

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spin tip="Đang tải dữ liệu bảng lương..." />
      </div>
    );
  }

  const isApproved = data.period?.status === 'APPROVED';

  const filteredRows = (data.rows || []).filter((row) => {
    // If EMPLOYEE role, only show their own row
    if (currentUser?.role === 'EMPLOYEE' && row.userId !== currentUser.id) {
      return false;
    }
    
    const matchesDept = filterDepartment === 'ALL' || row.userRole === filterDepartment;
    const userName = row.userName || '';
    const payoutSource = row.payoutSource || '';
    const delegateNote = row.delegateNote || '';
    
    const matchesSearch =
      userName.toLowerCase().includes(searchText.toLowerCase()) ||
      payoutSource.toLowerCase().includes(searchText.toLowerCase()) ||
      delegateNote.toLowerCase().includes(searchText.toLowerCase());
    return matchesDept && matchesSearch;
  });

  // Dept dot color
  const deptColor: Record<string, string> = {
    CONTENT: '#f59e0b',
    MC: '#ec4899',
    TECHNICAL: '#3b82f6',
    LOGISTICS: '#10b981',
    DESIGN: '#8b5cf6',
  };

  // ── Columns ──
  const columns: any[] = [
    {
      title: <span className="text-xs text-slate-600 font-bold">#</span>,
      key: 'index',
      width: 46,
      fixed: 'left',
      align: 'center' as const,
      render: (_: any, __: any, i: number) => (
        <span className="text-slate-500 font-bold text-xs">{i + 1}</span>
      ),
    },
    {
      title: <span className="text-sm font-bold text-slate-800">Họ và Tên</span>,
      dataIndex: 'name',
      key: 'name',
      width: 210,
      fixed: 'left',
      render: (name: string, record: MatrixRow) => (
        <div className="py-1">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: deptColor[record.department] || '#94a3b8' }}
            />
            <span className="font-bold text-slate-800 text-sm">{name}</span>
            {record.role === 'ADMIN' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-600 leading-none">Admin</span>
            )}
            {record.role === 'TEAM_LEAD' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 leading-none">Lead</span>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1 ml-4 truncate">
            {record.bankNumber
              ? `${record.bankName} · ${record.bankNumber}`
              : <span className="italic text-slate-400">Chưa nhập tài khoản</span>}
          </div>
        </div>
      ),
    },
    {
      title: (
        <div className="text-center leading-tight">
          <div className="text-xs font-bold text-slate-800">Lương Cứng</div>
          <div className="text-[10px] text-slate-500 font-normal">Fixed</div>
        </div>
      ),
      dataIndex: 'fixedSalary',
      key: 'fixedSalary',
      width: 110,
      fixed: 'left',
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => (
        <div className="flex items-center justify-end gap-1.5">
          <span className={`font-bold text-sm ${val > 0 ? 'text-indigo-700' : 'text-slate-300'}`}>
            {val > 0 ? formatShort(val) : '—'}
          </span>
          {isAdmin && (
            <Tooltip title="Chỉnh lương cứng">
              <button
                onClick={() => {
                  setSelectedUserForSalary(record);
                  formSalary.setFieldsValue({
                    fixedSalary: record.fixedSalary,
                    payoutSource: record.payoutSource,
                    delegateNote: record.delegateNote,
                  });
                  setIsSalaryModalVisible(true);
                }}
                className="w-6 h-6 rounded flex items-center justify-center hover:bg-blue-100 transition-all cursor-pointer"
              >
                <EditOutlined style={{ fontSize: 12, color: '#3b82f6' }} />
              </button>
            </Tooltip>
          )}
        </div>
      ),
    },
  ];

  // Helper: map dayNum to list of distinct job titles happening on that day
  const getJobsOnDay = (dayNum: number): string[] => {
    const titlesSet = new Set<string>();
    data.rows.forEach((r) => {
      const cell = r.dailyData[dayNum];
      if (cell && cell.jobs) {
        cell.jobs.forEach((j: any) => {
          if (j.jobTitle) titlesSet.add(j.jobTitle);
        });
      }
    });
    return Array.from(titlesSet);
  };

  // Group columns by Date with individual Jobs underneath (Excel SRS format)
  if (data.jobs && data.jobs.length > 0) {
    // Group jobs by date
    const jobsByDate = new Map<string, typeof data.jobs>();
    data.jobs.forEach((j) => {
      if (!jobsByDate.has(j.date)) jobsByDate.set(j.date, []);
      jobsByDate.get(j.date)!.push(j);
    });

    // Sort dates
    const sortedDates = Array.from(jobsByDate.keys()).sort();

    sortedDates.forEach((dateStr) => {
      const dayJobs = jobsByDate.get(dateStr)!;
      const parsedDate = dayjs(dateStr);
      const formattedDate = parsedDate.isValid() ? parsedDate.format('DD/MM/YYYY') : dateStr;

      columns.push({
        title: (
          <div className="text-center font-bold text-xs py-1 text-slate-700 tracking-wide">
            {formattedDate}
          </div>
        ),
        key: `group_${dateStr}`,
        children: dayJobs.map((job) => ({
          title: (
            <Tooltip title={job.title} placement="top">
              <div
                className="text-center text-xs font-semibold text-slate-700 py-1 px-1 leading-snug line-clamp-2 max-h-[38px] overflow-hidden select-none hover:text-[#00529b]"
                title={job.title}
              >
                {job.title}
              </div>
            </Tooltip>
          ),
          key: `job_${job.id}`,
          width: 140,
          align: 'center' as const,
          render: (_: any, record: MatrixRow) => {
            const dayNum = parsedDate.date();
            const cell = record.dailyData[dayNum];
            if (!cell || !cell.jobs) return <span className="text-slate-300 text-sm select-none">·</span>;

            // Find matching assignment in this specific job
            const myAssignment = cell.jobs.find((j: any) => j.jobId === job.id);
            if (!myAssignment || myAssignment.dailyPay === 0) {
              return <span className="text-slate-300 text-sm select-none">·</span>;
            }

            const popContent = (
              <div className="w-56 p-1">
                <div className="text-xs font-bold text-slate-800 pb-1.5 mb-1.5 border-b border-slate-100 flex justify-between items-center">
                  <span>{job.title}</span>
                  <span className="text-emerald-600 font-black">+{formatVND(myAssignment.dailyPay)}</span>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>Ngày: <strong className="text-slate-700">{formattedDate}</strong></div>
                  <div>Vai trò: <span className="font-semibold text-blue-600">{myAssignment.roleTitle || myAssignment.role}</span></div>
                  {job.location && <div>Địa điểm: <span className="text-slate-600">{job.location}</span></div>}
                  {job.shiftTime && <div>Thời gian: <span className="text-slate-600">{job.shiftTime}</span></div>}
                </div>
              </div>
            );

            return (
              <Popover content={popContent} trigger="hover" placement="top" title={null}>
                <div
                  className="text-xs font-bold cursor-pointer rounded-md px-2 py-0.5 mx-auto w-fit leading-5 hover:scale-105 transition-transform"
                  style={{ background: '#ecfdf5', color: '#065f46' }}
                >
                  {formatShort(myAssignment.dailyPay)}
                </div>
              </Popover>
            );
          },
        })),
      });
    });
  } else {
    // Fallback: Day columns
    const daysToRender = filterActiveDaysOnly
      ? (data.days || []).filter((dayNum) => (data.rows || []).some((r) => r.dailyData?.[dayNum]?.amount > 0))
      : (data.days || []);

    daysToRender.forEach((dayNum) => {
      const jobsOnThisDay = getJobsOnDay(dayNum);
      const hasJob = jobsOnThisDay.length > 0;
      const primaryJobTitle = jobsOnThisDay[0] || '';
      const extraJobsCount = jobsOnThisDay.length - 1;

      columns.push({
        title: (
          <Tooltip
            title={
              hasJob ? (
                <div className="text-xs">
                  <div className="font-bold border-b border-white/20 pb-1 mb-1">
                    Ngày {dayNum}/{data.month} — {jobsOnThisDay.length} Job:
                  </div>
                  {jobsOnThisDay.map((t, idx) => (
                    <div key={idx} className="py-0.5">• {t}</div>
                  ))}
                </div>
              ) : undefined
            }
          >
            <div className="flex flex-col items-center justify-center py-0.5 leading-tight select-none">
              <span
                className={`text-[12px] font-black ${
                  hasJob ? 'text-[#f97316]' : 'text-slate-400'
                }`}
              >
                N{dayNum}
              </span>
              {hasJob ? (
                <div className="mt-0.5 max-w-[85px] w-full text-center">
                  <span
                    className="inline-block text-[10px] font-semibold text-slate-700 bg-amber-50 border border-amber-200/80 px-1 py-0.2 rounded truncate w-full"
                    title={primaryJobTitle}
                  >
                    {primaryJobTitle}
                  </span>
                  {extraJobsCount > 0 && (
                    <span className="text-[9px] font-bold text-amber-600 block -mt-0.5">
                      +{extraJobsCount} job khác
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[9px] text-slate-300 font-normal mt-0.5">—</span>
              )}
            </div>
          </Tooltip>
        ),
        dataIndex: ['dailyData', dayNum],
        key: `day_${dayNum}`,
        width: hasJob ? 95 : 44,
        align: 'center' as const,
        render: (dailyInfo: { amount: number; jobs: any[] }) => {
          if (!dailyInfo || dailyInfo.amount === 0) {
            return <span className="text-slate-200 text-xs select-none">·</span>;
          }
          return (
            <div
              className="text-[11px] font-bold cursor-pointer rounded-md px-1.5 py-0.5 mx-auto w-fit leading-5 hover:scale-105 transition-transform"
              style={{ background: '#ecfdf5', color: '#065f46' }}
            >
              {formatShort(dailyInfo.amount)}
            </div>
          );
        },
      });
    });
  }

  // Summary columns
  columns.push(
    {
      title: (
        <div className="text-center leading-tight">
          <div className="text-xs font-bold text-slate-800">Tổng Phát Sinh</div>
          <div className="text-[10px] text-slate-500 font-normal">∑ Variable</div>
        </div>
      ),
      dataIndex: 'totalVariablePay',
      key: 'totalVariablePay',
      width: 130,
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => (
        <div className="text-right">
          <div className={`font-bold text-sm ${val > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
            {val > 0 ? `+${formatVND(val)}` : '—'}
          </div>
          {record.totalWorkDays > 0 && (
            <div className="text-xs text-slate-400">{record.totalWorkDays} ngày</div>
          )}
        </div>
      ),
    },
    {
      title: (
        <div className="text-center leading-tight">
          <div className="text-xs font-bold text-slate-800">Chi Trực Tiếp</div>
          <div className="text-[10px] text-slate-500 font-normal">Extra / Thưởng</div>
        </div>
      ),
      dataIndex: 'totalDirectPayout',
      key: 'totalDirectPayout',
      width: 130,
      align: 'right' as const,
      render: (val: number, record: MatrixRow) => {
        if (val === 0) return <span className="text-slate-300 text-sm">—</span>;
        const detailPop = (
          <div className="w-56">
            <div className="text-xs font-bold text-slate-700 pb-2 mb-2 border-b border-slate-100">
              Khoản chi trực tiếp / Thưởng
            </div>
            {record.directPayouts.map((dp: any) => (
              <div key={dp.id} className="flex justify-between items-start py-1.5 border-b border-slate-100 text-xs last:border-0">
                <div>
                  <div className="font-medium text-slate-700 leading-snug">{dp.reason}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{dp.date}</div>
                </div>
                <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                  <span className="font-bold text-orange-600">{formatVND(dp.amount)}</span>
                  {isAdmin && (
                    <Button
                      type="text" danger size="small"
                      icon={<DeleteOutlined style={{ fontSize: 10 }} />}
                      onClick={() => handleDeleteDirectPayout(dp.id)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        );
        return (
          <Popover content={detailPop} trigger="hover" placement="topRight">
            <span className="font-bold text-sm text-orange-600 cursor-pointer underline decoration-dotted decoration-orange-300">
              +{formatVND(val)}
            </span>
          </Popover>
        );
      },
    },
    {
      title: (
        <div className="text-center leading-tight">
          <div className="text-xs font-black text-[#00529b]">TỔNG LƯƠNG</div>
          <div className="text-[10px] text-slate-500 font-normal">Fixed + Var + Extra</div>
        </div>
      ),
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      width: 150,
      align: 'right' as const,
      render: (val: number) => (
        <span className="font-black text-sm text-[#00529b] bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 inline-block">
          {formatVND(val)}
        </span>
      ),
    },
    {
      title: <span className="text-xs font-bold text-slate-800">Nguồn Chi</span>,
      dataIndex: 'payoutSource',
      key: 'payoutSource',
      width: 170,
      render: (src: string, record: MatrixRow) => (
        <div>
          <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full inline-block">
            {src || 'Tâm chuyển'}
          </span>
          {record.delegateNote && (
            <div className="text-[11px] text-slate-500 italic mt-1 leading-snug">
              {record.delegateNote}
            </div>
          )}
        </div>
      ),
    }
  );

  return (
    <div className="matrix-payroll-page space-y-3 w-full">

      {/* ── Top Controls Bar (Sử dụng MatrixHeader.css) ── */}
      <div className="matrix-top-panel">
        {/* Row 1: Title, Period Selector & Actions */}
        <div className="matrix-top-row1">
          {/* Left: Title + status */}
          <div className="matrix-title-badge">
            <div className="matrix-title-icon">
              <SafetyOutlined />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="matrix-title-text">{data.period?.title || `Kỳ lương ${data.month}/${data.year}`}</h2>
                {isApproved ? (
                  <span className="matrix-status-pill matrix-status-approved">
                    <CheckCircleOutlined /> Đã duyệt
                  </span>
                ) : (
                  <span className="matrix-status-pill matrix-status-pending">
                    ⏳ Chờ duyệt
                  </span>
                )}
                {data.period?.isLocked && (
                  <span className="matrix-status-pill matrix-status-locked">
                    <LockOutlined /> Đã khóa
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="matrix-actions-group">
            <Select
              value={`${data.month}-${data.year}`}
              onChange={(val) => {
                const [m, y] = val.split('-').map(Number);
                onSelectPeriod(m, y);
              }}
              size="small"
              className="w-32"
              options={[
                { value: '1-2024', label: 'Tháng 01/2024' },
                { value: '2-2024', label: 'Tháng 02/2024' },
                { value: '3-2024', label: 'Tháng 03/2024' },
                { value: '4-2024', label: 'Tháng 04/2024' },
                { value: '5-2024', label: 'Tháng 05/2024' },
                { value: '6-2024', label: 'Tháng 06/2024' },
                { value: '7-2024', label: 'Tháng 07/2024' },
                { value: '8-2024', label: 'Tháng 08/2024' },
                { value: '9-2024', label: 'Tháng 09/2024' },
                { value: '10-2024', label: 'Tháng 10/2024' },
                { value: '11-2024', label: 'Tháng 11/2024' },
                { value: '12-2024', label: 'Tháng 12/2024' },
                { value: '1-2025', label: 'Tháng 01/2025' },
                { value: '2-2025', label: 'Tháng 02/2025' },
                { value: '3-2025', label: 'Tháng 03/2025' },
                { value: '4-2025', label: 'Tháng 04/2025' },
                { value: '5-2025', label: 'Tháng 05/2025' },
                { value: '6-2025', label: 'Tháng 06/2025' },
                { value: '7-2025', label: 'Tháng 07/2025' },
                { value: '8-2025', label: 'Tháng 08/2025' },
                { value: '9-2025', label: 'Tháng 09/2025' },
                { value: '10-2025', label: 'Tháng 10/2025' },
                { value: '11-2025', label: 'Tháng 11/2025' },
                { value: '12-2025', label: 'Tháng 12/2025' },
                { value: '1-2026', label: 'Tháng 01/2026' },
                { value: '2-2026', label: 'Tháng 02/2026' },
                { value: '3-2026', label: 'Tháng 03/2026' },
                { value: '4-2026', label: 'Tháng 04/2026' },
                { value: '5-2026', label: 'Tháng 05/2026' },
                { value: '6-2026', label: 'Tháng 06/2026' },
                { value: '7-2026', label: 'Tháng 07/2026' },
                { value: '8-2026', label: 'Tháng 08/2026' },
                { value: '9-2026', label: 'Tháng 09/2026' },
                { value: '10-2026', label: 'Tháng 10/2026' },
                { value: '11-2026', label: 'Tháng 11/2026' },
                { value: '12-2026', label: 'Tháng 12/2026' },
                { value: '1-2027', label: 'Tháng 01/2027' },
                { value: '2-2027', label: 'Tháng 02/2027' },
                { value: '3-2027', label: 'Tháng 03/2027' },
                { value: '4-2027', label: 'Tháng 04/2027' },
                { value: '5-2027', label: 'Tháng 05/2027' },
                { value: '6-2027', label: 'Tháng 06/2027' },
                { value: '7-2027', label: 'Tháng 07/2027' },
                { value: '8-2027', label: 'Tháng 08/2027' },
                { value: '9-2027', label: 'Tháng 09/2027' },
                { value: '10-2027', label: 'Tháng 10/2027' },
                { value: '11-2027', label: 'Tháng 11/2027' },
                { value: '12-2027', label: 'Tháng 12/2027' },
              ]}
            />

            <Button
              size="small"
              icon={<FileExcelOutlined />}
              onClick={handleExportExcel}
              style={{ color: '#059669', borderColor: '#a7f3d0', background: '#f0fdf4', fontWeight: 600, fontSize: 11 }}
            >
              Xuất Excel
            </Button>

            {isAdmin && (
              <>
                <Button
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => setIsDirectPayoutModalVisible(true)}
                  disabled={!data.period}
                  style={{ color: '#d97706', borderColor: '#fde68a', background: '#fffbeb', fontWeight: 600, fontSize: 11 }}
                >
                  Thêm Thưởng
                </Button>

                {!isApproved && data.period && (
                  <Popconfirm
                    title="Xác nhận duyệt toàn bộ bảng lương?"
                    description="Hành động này sẽ chốt công và tiền thù lao cho tất cả nhân sự."
                    onConfirm={handleApprovePeriod}
                    okText="Duyệt" cancelText="Hủy"
                  >
                    <Button
                      size="small"
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      style={{ background: '#00529b', borderColor: '#00529b', fontWeight: 600, fontSize: 11 }}
                    >
                      Duyệt
                    </Button>
                  </Popconfirm>
                )}

                {data.period && (
                  <Button
                    size="small"
                    icon={data.period.isLocked ? <UnlockOutlined /> : <LockOutlined />}
                    onClick={handleToggleLock}
                    danger={!data.period.isLocked}
                    style={{ fontWeight: 600, fontSize: 11 }}
                  >
                    {data.period.isLocked ? 'Mở Khóa' : 'Khóa'}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 2: 4 KPI Summary Badges */}
        <div className="matrix-kpi-grid">
          {[
            {
              label: 'Tổng chi bảng lương',
              value: formatVND(data.summary.grandTotal),
              color: '#00529b',
            },
            {
              label: 'Tổng lương cứng',
              value: formatVND(data.summary.totalFixedSalary),
              color: '#6d28d9',
            },
            {
              label: `Phát sinh Job (${data.summary.totalActiveJobs} sự kiện)`,
              value: formatVND(data.summary.totalVariableSalary),
              color: '#065f46',
            },
            {
              label: 'Chi trực tiếp / Thưởng',
              value: formatVND(data.summary.totalDirectSalary),
              color: '#92400e',
            },
          ].map((item, i) => (
            <div key={i} className="matrix-kpi-badge">
              <span className="matrix-kpi-label">{item.label}:</span>
              <span className="matrix-kpi-value" style={{ color: item.color }}>
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* Row 3: Filter Bar - Hide for employees since they only see their own row */}
        {currentUser?.role !== 'EMPLOYEE' && (
          <div className="matrix-filter-row">
            <div className="matrix-filter-left">
              <FilterOutlined className="text-slate-400 text-xs" />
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
              <span className="text-slate-400 text-[11px]">
                {filteredRows.length}/{data.rows.length} người
              </span>

              {/* Toggle compact days vs full month */}
              <div className="matrix-toggle-days">
                <button
                  type="button"
                  onClick={() => setFilterActiveDaysOnly(true)}
                  className={`matrix-toggle-btn ${filterActiveDaysOnly ? 'active' : ''}`}
                >
                  Gọn ({data.days.filter((d) => data.rows.some((r) => r.dailyData[d]?.amount > 0)).length} ngày)
                </button>
                <button
                  type="button"
                  onClick={() => setFilterActiveDaysOnly(false)}
                  className={`matrix-toggle-btn ${!filterActiveDaysOnly ? 'active' : ''}`}
                >
                  Đầy đủ (30 ngày)
                </button>
              </div>
            </div>

            <div className="matrix-filter-right">
              <div className="hidden sm:flex items-center gap-2.5 text-[10px] text-slate-500">
                {Object.entries(deptColor).map(([dept, color]) => (
                  <span key={dept} className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
                    {dept}
                </span>
              ))}
            </div>
            <Input
              placeholder="Tìm tên, nguồn chi..."
              prefix={<SearchOutlined className="text-slate-400 text-[10px]" />}
              size="small"
              className="w-44"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
        </div>
        )}
      </div>

      {/* ── Section 2: Matrix Table (Sử dụng MatrixTable.css) ── */}
      <div className="matrix-table-card">
        <Table
          bordered
          dataSource={filteredRows}
          columns={columns}
          rowKey="userId"
          loading={loading}
          pagination={false}
          scroll={{ x: filterActiveDaysOnly ? 1450 : 2200, y: 530 }}
          size="small"
          className="matrix-data-table"
        />
      </div>

      {/* ── Modal: Lương cứng ── */}
      <Modal
        title={`✏️ Điều chỉnh lương cứng — ${selectedUserForSalary?.name}`}
        open={isSalaryModalVisible}
        onOk={handleSaveFixedSalary}
        onCancel={() => setIsSalaryModalVisible(false)}
        okText="Lưu Thay Đổi"
        cancelText="Đóng"
        okButtonProps={{ style: { background: '#00529b', borderColor: '#00529b' } }}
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

      {/* ── Modal: Chi trực tiếp ── */}
      <Modal
        title="🎁 Thêm khoản chi trực tiếp / Thưởng sự kiện"
        open={isDirectPayoutModalVisible}
        onOk={handleAddDirectPayout}
        onCancel={() => setIsDirectPayoutModalVisible(false)}
        okText="Thêm Khoản Chi"
        cancelText="Hủy"
        okButtonProps={{ style: { background: '#d97706', borderColor: '#b45309' } }}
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
              options={data.rows.map((r) => ({
                value: r.userId,
                label: `${r.name} (${r.department})`,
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
            <Input placeholder="2026-09-08" defaultValue="2026-09-08" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
