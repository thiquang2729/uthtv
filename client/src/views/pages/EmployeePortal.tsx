import React, { useState, useEffect, useRef } from 'react';
import {
  Tag,
  Button,
  Modal,
  Form,
  Input,
  Select,
  message,
  Upload,
  Image,
  Spin,
  Tooltip,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  VideoCameraOutlined,
  CalendarOutlined,
  RollbackOutlined,
  BankOutlined,
  UserOutlined,
  EditOutlined,
  QrcodeOutlined,
  UploadOutlined,
  PhoneOutlined,
  MailOutlined,
  LockOutlined,
  KeyOutlined,
  CloudUploadOutlined,
  LinkOutlined,
  GlobalOutlined,
  CopyOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  GiftOutlined,
  WalletOutlined,
  EnvironmentOutlined,
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
  FileDoneOutlined,
  IdcardOutlined,
  FolderOpenOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd';
import dayjs from 'dayjs';
import { User, MatrixResponse } from '../../models/entities';
import { devicesApi, jobsApi, authApi, payrollApi } from '../../controllers';
import { useCatalogs } from '../../hooks';
import { VIETNAM_BANKS } from '../../constants/banks';
import './EmployeePortal.css';

interface EmployeePortalProps {
  currentUser: User | null;
  matrixData: MatrixResponse | null;
  onRefresh: () => void;
}

export const EmployeePortal: React.FC<EmployeePortalProps> = ({
  currentUser,
  matrixData,
  onRefresh,
}) => {
  const { banks, specializations } = useCatalogs();

  const [selectedMonth, setSelectedMonth] = useState<number>(
    matrixData?.month || new Date().getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    matrixData?.year || new Date().getFullYear()
  );
  const [localMatrix, setLocalMatrix] = useState<MatrixResponse | null>(matrixData);
  const [loadingPortal, setLoadingPortal] = useState<boolean>(false);

  const [personalJobs, setPersonalJobs] = useState<any[]>([]);
  const [personalDevices, setPersonalDevices] = useState<any[]>([]);
  const [jobFilter, setJobFilter] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'DELIVERED'>('ALL');
  const [jobSearch, setJobSearch] = useState<string>('');

  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [isBankEditModalVisible, setIsBankEditModalVisible] = useState(false);
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [isDeliverableModalVisible, setIsDeliverableModalVisible] = useState(false);
  const isSubmittingDeliverableRef = useRef(false);
  const [isSubmittingDeliverable, setIsSubmittingDeliverable] = useState(false);
  const [selectedJobForDeliverable, setSelectedJobForDeliverable] = useState<any | null>(null);
  const [selectedDeviceAssignment, setSelectedDeviceAssignment] = useState<any | null>(null);

  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [avatarFileList, setAvatarFileList] = useState<UploadFile[]>([]);

  const [formReturn] = Form.useForm();
  const [formBank] = Form.useForm();
  const [formPassword] = Form.useForm();
  const [formDeliverable] = Form.useForm();

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const loadPersonalData = async (m: number = selectedMonth, y: number = selectedYear) => {
    if (!currentUser) return;
    setLoadingPortal(true);
    try {
      const [jobs, assignments, matrixRes] = await Promise.all([
        jobsApi.getJobs({ month: m, year: y }),
        devicesApi.getAssignments(),
        payrollApi.getMatrix(m, y).catch(() => null),
      ]);

      if (matrixRes) {
        setLocalMatrix(matrixRes);
      }

      const myJobs: any[] = [];
      jobs.forEach((j) => {
        const myAssignments = j.assignments.filter((a) => a.userId === currentUser.id);
        myAssignments.forEach((myAssignment) => {
          myJobs.push({
            assignmentId: myAssignment.id,
            jobId: j.id,
            date: j.date,
            title: j.title,
            location: j.location,
            shiftTime: j.shiftTime,
            campaignName: j.campaign?.name,
            level: j.level,
            maxParticipants: j.maxParticipants,
            role: myAssignment.roleTitle || myAssignment.role,
            dailyPay: myAssignment.dailyPay,
            status: myAssignment.status,
            deliverables: j.deliverables || [],
            driveFolderUrl: j.driveFolderUrl || (j.deliverables && j.deliverables.length > 0 ? j.deliverables[0].driveUrl : undefined),
          });
        });
      });
      setPersonalJobs(myJobs.sort((a, b) => b.date.localeCompare(a.date)));

      const myDevices = assignments.filter((a) => a.operatorId === currentUser.id);
      setPersonalDevices(myDevices);
    } finally {
      setLoadingPortal(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    setQrCodeUrl(currentUser.bankQRCode || '');
    setAvatarUrl(currentUser.avatarUrl || '');
    loadPersonalData(selectedMonth, selectedYear);
  }, [currentUser, selectedMonth, selectedYear]);

  const handleStepPeriod = (delta: number) => {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const getDeptLabel = (dept?: string) => {
    const specMatch = specializations.find((s) => s.code === dept);
    if (specMatch) return specMatch.name;
    const map: Record<string, string> = {
      CONTENT: 'Biên Tập / Content',
      MC: 'Dẫn Chương Trình (MC)',
      TECHNICAL: 'Kỹ Thuật / Quay Dựng',
      LOGISTICS: 'Hậu Cần / Sản Xuất',
      DESIGN: 'Thiết Kế Ấn Phẩm',
      KY_THUAT: 'Kỹ Thuật / Quay Dựng',
      HAU_CAN: 'Hậu Cần / Sản Xuất',
      THIET_KE: 'Thiết Kế Ấn Phẩm',
    };
    return dept ? map[dept] || dept : 'Thành viên Media';
  };

  const getRoleMeta = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return {
          label: 'Thống Trị (Super Admin)',
          short: 'THỐNG TRỊ',
          bg: '#e6f7f5',
          text: '#005f5a',
          border: '#80cbc4',
        };
      case 'ADMIN':
        return {
          label: 'Ban Quản Lý (Admin)',
          short: 'BAN QUẢN LÝ',
          bg: '#fef2f2',
          text: '#b91c1c',
          border: '#fecaca',
        };
      default:
        return {
          label: 'Thành Viên / CTV Sản Xuất',
          short: 'THÀNH VIÊN CTV',
          bg: '#eff6ff',
          text: '#1d4ed8',
          border: '#bfdbfe',
        };
    }
  };

  const handleCopyAccount = () => {
    if (!currentUser?.bankNumber) return;
    navigator.clipboard.writeText(currentUser.bankNumber);
    message.success(`Đã sao chép số tài khoản ${currentUser.bankNumber}!`);
  };

  const openEditProfileModal = () => {
    if (!currentUser) return;
    formBank.setFieldsValue({
      name: currentUser.name,
      phone: currentUser.phone,
      bankName: currentUser.bankName,
      bankNumber: currentUser.bankNumber,
      bankHolder: currentUser.bankHolder || currentUser.name?.toUpperCase(),
    });
    setFileList([]);
    setAvatarFileList([]);
    setIsBankEditModalVisible(true);
  };

  const handleSubmitDeliverable = async () => {
    if (!selectedJobForDeliverable || !currentUser || isSubmittingDeliverableRef.current) return;
    try {
      const values = await formDeliverable.validateFields();
      const finalDriveUrl = (selectedJobForDeliverable.driveFolderUrl || values.driveUrl || '').trim();
      if (!finalDriveUrl) {
        message.error('Job này chưa có link thư mục Google Drive để nộp bài!');
        return;
      }

      isSubmittingDeliverableRef.current = true;
      setIsSubmittingDeliverable(true);

      await jobsApi.addDeliverable(selectedJobForDeliverable.jobId, {
        title: values.title.trim(),
        driveUrl: finalDriveUrl,
        editorId: currentUser.id,
        status: values.status || 'RAW',
        publishedUrl: values.publishedUrl?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      });
      message.success('Đã nộp sản phẩm Media thành công!');
      setIsDeliverableModalVisible(false);
      formDeliverable.resetFields();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.message || 'Nộp sản phẩm thất bại!');
    } finally {
      isSubmittingDeliverableRef.current = false;
      setIsSubmittingDeliverable(false);
    }
  };

  const handleReturnDevice = async () => {
    if (!selectedDeviceAssignment) return;
    try {
      const values = await formReturn.validateFields();
      await devicesApi.returnDevice(selectedDeviceAssignment.id, values);
      message.success('Đã xác nhận hoàn trả thiết bị thành công!');
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch {
      message.error('Hoàn trả thất bại!');
    }
  };

  const handleChangePassword = async () => {
    if (!currentUser) return;
    try {
      const values = await formPassword.validateFields();
      await authApi.changePassword(values.currentPassword, values.newPassword);
      message.success('Đổi mật khẩu thành công!');
      setIsPasswordModalVisible(false);
      formPassword.resetFields();
    } catch (error: any) {
      message.error(error.message || 'Đổi mật khẩu thất bại!');
    }
  };

  const handleUpdateBankInfo = async () => {
    if (!currentUser) return;
    try {
      const values = await formBank.validateFields();

      const compressImage = (file: File, maxWidth = 800, quality = 0.6): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const img = document.createElement('img');
            img.onload = () => {
              try {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                  height = (height * maxWidth) / width;
                  width = maxWidth;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                  reject(new Error('Cannot get canvas context'));
                  return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
              } catch (error) {
                reject(error);
              }
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = e.target?.result as string;
          };
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
      };

      let qrBase64 = qrCodeUrl;
      if (fileList.length > 0 && fileList[0].originFileObj) {
        qrBase64 = await compressImage(fileList[0].originFileObj, 400, 0.7);
      }

      let avatarBase64 = avatarUrl;
      if (avatarFileList.length > 0 && avatarFileList[0].originFileObj) {
        avatarBase64 = await compressImage(avatarFileList[0].originFileObj, 300, 0.7);
      }

      const matchedBank = banks.find(
        (b) => b.shortName === values.bankName || b.name === values.bankName || b.code === values.bankName
      );

      const updateData = {
        name: values.name,
        phone: values.phone,
        bankId: matchedBank?.id || currentUser.bankId,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrBase64 || undefined,
        avatarUrl: avatarBase64 || undefined,
      };

      await authApi.updateUser(currentUser.id, updateData);
      message.success('Đã cập nhật thông tin cá nhân & tài khoản ngân hàng!');

      const updatedUser = {
        ...currentUser,
        name: values.name,
        phone: values.phone,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrBase64 || currentUser.bankQRCode,
        avatarUrl: avatarBase64 || currentUser.avatarUrl,
      };
      localStorage.setItem('uth_current_user', JSON.stringify(updatedUser));
      setIsBankEditModalVisible(false);

      if (qrBase64) setQrCodeUrl(qrBase64);
      if (avatarBase64) setAvatarUrl(avatarBase64);
      onRefresh();
    } catch (error: any) {
      message.error(
        'Cập nhật thất bại! ' + (error?.response?.data?.message || error?.message || 'Lỗi không xác định')
      );
    }
  };

  const handleUploadChange = ({ fileList: newFileList }: any) => {
    setFileList(newFileList.slice(-1));
  };

  const handleAvatarChange = ({ fileList: newFileList }: any) => {
    setAvatarFileList(newFileList.slice(-1));
  };

  const activeMatrix = localMatrix || matrixData;
  const userRow = activeMatrix?.rows.find((r) => r.userId === currentUser?.id);
  const periodLocked = Boolean(
    activeMatrix?.period?.status === 'APPROVED' || activeMatrix?.period?.isLocked
  );

  const fixedSalary = userRow ? userRow.fixedSalary : currentUser?.baseSalary || 0;
  const variablePay = userRow
    ? userRow.totalVariablePay
    : personalJobs
        .filter((j) => j.status === 'APPROVED')
        .reduce((s, j) => s + (j.dailyPay || 0), 0);
  const directPayout = userRow ? userRow.totalDirectPayout : 0;
  const totalIncome = fixedSalary + variablePay + directPayout;

  const safeDenom = totalIncome > 0 ? totalIncome : 1;
  const fixedPct = totalIncome > 0 ? Math.round((fixedSalary / safeDenom) * 100) : 100;
  const varPct = totalIncome > 0 ? Math.round((variablePay / safeDenom) * 100) : 0;
  const directPct = totalIncome > 0 ? Math.max(0, 100 - fixedPct - varPct) : 0;

  const approvedJobCount = personalJobs.filter((j) => j.status === 'APPROVED').length;
  const pendingJobCount = personalJobs.filter((j) => j.status !== 'APPROVED').length;
  const deliveredJobCount = personalJobs.filter(
    (j) => j.deliverables && j.deliverables.length > 0
  ).length;
  const totalDeliverablesCount = personalJobs.reduce(
    (sum, j) => sum + (j.deliverables?.length || 0),
    0
  );

  const activeBorrowedDevices = personalDevices.filter((d) => d.status === 'BORROWED');
  const returnedDevices = personalDevices.filter((d) => d.status !== 'BORROWED');

  const filteredPersonalJobs = personalJobs.filter((j) => {
    if (jobFilter === 'APPROVED' && j.status !== 'APPROVED') return false;
    if (jobFilter === 'PENDING' && j.status === 'APPROVED') return false;
    if (jobFilter === 'DELIVERED' && (!j.deliverables || j.deliverables.length === 0)) return false;
    if (jobSearch.trim()) {
      const term = jobSearch.toLowerCase();
      return (
        j.title.toLowerCase().includes(term) ||
        (j.location && j.location.toLowerCase().includes(term)) ||
        (j.role && j.role.toLowerCase().includes(term))
      );
    }
    return true;
  });

  const roleMeta = getRoleMeta(currentUser?.role);
  const initials =
    currentUser?.name
      ?.split(' ')
      .slice(-2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'U';

  return (
    <div className="ep-workspace">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start ep-main-grid">

        <div className="xl:col-span-4 space-y-5 ep-left-scroll">

          <div className="ep-id-card">
            <div className="ep-id-header">
              <div className="flex items-center gap-2">
                <IdcardOutlined className="text-base" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Thẻ Nhân Sự UTH-TV Media
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    formPassword.resetFields();
                    setIsPasswordModalVisible(true);
                  }}
                  className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#004d40] hover:bg-[#00382e] text-[#ccfbf1] border border-[#00382e] cursor-pointer flex items-center gap-1 transition-colors"
                  title="Đổi mật khẩu tài khoản"
                >
                  <KeyOutlined /> Đổi MK
                </button>
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#005f5a] hover:bg-[#004d40] text-[#ccfbf1] border border-[#004d40] cursor-pointer flex items-center gap-1 transition-colors"
                  title="Cập nhật thông tin hồ sơ & tài khoản ngân hàng"
                >
                  <EditOutlined /> Sửa hồ sơ
                </button>
              </div>
            </div>

            <div className="ep-id-body">
              <div className="ep-avatar-row">
                <div className="ep-avatar-box">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={currentUser?.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded bg-[#ecfdf5] text-[#047857] border border-[#6ee7b7]">
                    <SafetyCertificateOutlined /> Đang hoạt động
                  </span>
                </div>
              </div>

              <div>
                <h3
                  className="text-lg font-bold text-slate-900 m-0 leading-snug"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {currentUser?.name}
                </h3>
                <div className="text-xs font-semibold text-[#007a73] mt-0.5">
                  {getDeptLabel(currentUser?.department)} · {roleMeta.label}
                </div>
              </div>

              <div className="ep-info-list">
                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <MailOutlined className="text-slate-400" /> Email công vụ
                  </span>
                  <span className="font-bold text-slate-800 truncate max-w-[180px]">
                    {currentUser?.email}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <PhoneOutlined className="text-slate-400" /> Điện thoại liên hệ
                  </span>
                  <span className="font-bold text-slate-800 font-mono">
                    {currentUser?.phone || 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <FileDoneOutlined className="text-slate-400" /> Hiệu suất T{selectedMonth}/{selectedYear}
                  </span>
                  <span className="font-bold text-[#007a73]">
                    {personalJobs.length} ca quay · {totalDeliverablesCount} sản phẩm
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <SafetyCertificateOutlined className="text-emerald-500" /> Thiết bị đăng nhập
                  </span>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                    🟢 {currentUser?.deviceInfo || 'Thiết bị này'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="ep-bank-card">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] flex items-center justify-center flex-shrink-0">
                  <BankOutlined className="text-base" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tài Khoản Nhận Thanh Toán Lương
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                    {currentUser?.bankName || 'Chưa liên kết ngân hàng'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditProfileModal}
                className="text-xs font-bold px-2.5 py-1 rounded bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] cursor-pointer transition-colors"
              >
                <EditOutlined /> Sửa TK
              </button>
            </div>

            <div className="ep-bank-number-box">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-sky-800">
                  Số Tài Khoản Thụ Hưởng
                </div>
                <div className="text-base font-black tracking-wider font-mono text-[#0369a1] mt-0.5 truncate">
                  {currentUser?.bankNumber || 'CHƯA CẬP NHẬT STK'}
                </div>
              </div>

              {currentUser?.bankNumber && (
                <Tooltip title="Sao chép số tài khoản">
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="px-2.5 py-1.5 rounded bg-white hover:bg-[#e0f2fe] text-[#0284c7] border border-[#7dd3fc] text-xs font-bold cursor-pointer flex items-center gap-1 flex-shrink-0"
                  >
                    <CopyOutlined /> Copy
                  </button>
                </Tooltip>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Chủ Tài Khoản (In Hoa)
                </div>
                <div className="text-xs font-extrabold font-mono text-slate-900 mt-0.5 truncate">
                  {currentUser?.bankHolder || currentUser?.name?.toUpperCase()}
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#e6f7f5] text-[#005f5a] border border-[#80cbc4]">
                  <span>Nguồn chi:</span>
                  <strong className="text-[#007a73]">
                    {userRow?.payoutSource || 'Tâm chuyển'}
                  </strong>
                </div>
              </div>

              {qrCodeUrl ? (
                <div className="ep-bank-qr-frame">
                  <Image
                    src={qrCodeUrl}
                    alt="Mã QR Chuyển Khoản"
                    width={68}
                    height={68}
                    className="rounded object-contain"
                    preview={{ mask: <div className="text-[10px] font-bold">Phóng to</div> }}
                  />
                  <span className="text-[9px] font-extrabold text-[#0284c7] uppercase mt-1 flex items-center gap-0.5">
                    <QrcodeOutlined /> VietQR
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="w-20 h-20 rounded-lg border border-dashed border-[#7dd3fc] bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] flex flex-col items-center justify-center gap-1 text-[10px] font-bold cursor-pointer flex-shrink-0"
                >
                  <QrcodeOutlined className="text-base text-[#0284c7]" />
                  <span>Tải mã QR</span>
                </button>
              )}
            </div>
          </div>

          <div className="ep-section-card">
            <div className="ep-section-header">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-[#007a73] text-white flex items-center justify-center text-xs">
                  <VideoCameraOutlined />
                </div>
                <div>
                  <h3
                    className="text-sm font-bold text-slate-900 m-0"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Tủ Thiết Bị Giao Phụ Trách
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded border ${
                    activeBorrowedDevices.length > 0
                      ? 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]'
                      : 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]'
                  }`}
                >
                  {activeBorrowedDevices.length} đang giữ
                </span>
                {returnedDevices.length > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#ecfdf5] text-[#047857] border border-[#6ee7b7]">
                    {returnedDevices.length} đã trả
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 space-y-3 ep-locker-scroll">
              {personalDevices.length > 0 ? (
                personalDevices.map((da) => (
                  <div
                    key={da.id}
                    className="p-3.5 rounded-lg border border-slate-300 bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-xs text-slate-900">
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-mono mr-1.5">
                          {da.device?.code}
                        </span>
                        {da.device?.name}
                      </div>
                      <Tag
                        color={da.device?.ownership === 'PERSONAL' ? 'orange' : 'cyan'}
                        className="text-[10px] m-0"
                      >
                        {da.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
                      </Tag>
                    </div>

                    <div className="text-xs text-slate-600 mt-2 space-y-1">
                      <div>
                        Ca quay: <strong className="text-slate-800">{da.job?.title}</strong>
                      </div>
                      <div>
                        Ngày mượn: <strong className="text-slate-800">{da.borrowDate}</strong> (
                        {da.shiftTime || 'Cả ngày'})
                      </div>
                    </div>

                    <div className="pt-2.5 mt-2.5 border-t border-slate-200 flex items-center justify-between">
                      {da.status === 'BORROWED' ? (
                        <>
                          <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded">
                            ● Đang giữ máy
                          </span>
                          <Button
                            type="primary"
                            size="small"
                            icon={<RollbackOutlined />}
                            onClick={() => {
                              setSelectedDeviceAssignment(da);
                              setIsReturnModalVisible(true);
                            }}
                            style={{ backgroundColor: '#059669', borderColor: '#047857' }}
                            className="text-xs"
                          >
                            Báo Cáo Trả Máy
                          </Button>
                        </>
                      ) : (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded">
                          ✓ Đã bàn giao hoàn trả
                        </span>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="ep-empty-box">
                  <div className="w-10 h-10 rounded-lg bg-[#e6f7f5] border border-[#80cbc4] text-[#007a73] flex items-center justify-center mx-auto mb-2.5 text-lg">
                    <VideoCameraOutlined />
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    Không có thiết bị nào đang mượn
                  </div>
                  <p className="text-[11px] text-slate-500 m-0 mt-1 leading-relaxed">
                    Khi Ban Quản Lý bàn giao máy quay, ống kính hoặc âm thanh cho bạn theo Job, danh sách máy và nút báo trả sẽ hiển thị tại đây.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="xl:col-span-8 space-y-5 ep-right-scroll">

          {currentUser?.role !== 'SUPER_ADMIN' && (
            <div className="ep-payslip-card">
              <div className="ep-payslip-header">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#007a73] text-white flex items-center justify-center text-sm flex-shrink-0">
                    <WalletOutlined />
                  </div>
                  <div>
                    <h3
                      className="text-sm sm:text-base font-bold text-slate-900 m-0"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Phiếu Lương Điện Tử
                    </h3>
                    <div className="text-[11px] text-slate-500">
                      Đồng bộ từ Bảng Lương Ma Trận
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="ep-stepper">
                    <button
                      type="button"
                      className="ep-step-btn"
                      onClick={() => handleStepPeriod(-1)}
                      title="Tháng trước"
                    >
                      <LeftOutlined style={{ fontSize: 11 }} />
                    </button>
                    <Select
                      value={`${selectedMonth}/${selectedYear}`}
                      onChange={(val) => {
                        const [m, y] = val.split('/').map(Number);
                        setSelectedMonth(m);
                        setSelectedYear(y);
                      }}
                      variant="borderless"
                      size="small"
                      className="w-32 font-bold text-slate-900"
                      popupMatchSelectWidth={false}
                      options={[
                        ...[2027, 2026, 2025].flatMap((yr) =>
                          [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((mo) => ({
                            value: `${mo}/${yr}`,
                            label: `Tháng ${String(mo).padStart(2, '0')}/${yr}`,
                          }))
                        ),
                      ]}
                    />
                    <button
                      type="button"
                      className="ep-step-btn"
                      onClick={() => handleStepPeriod(1)}
                      title="Tháng sau"
                    >
                      <RightOutlined style={{ fontSize: 11 }} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadPersonalData(selectedMonth, selectedYear)}
                    disabled={loadingPortal}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer flex items-center justify-center"
                    title="Làm mới dữ liệu"
                  >
                    <ReloadOutlined spin={loadingPortal} className="text-xs" />
                  </button>

                  {periodLocked ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded bg-[#ecfdf5] text-[#047857] border border-[#6ee7b7]">
                      <CheckCircleOutlined /> Đã chốt sổ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded bg-[#fffbeb] text-[#b45309] border border-[#fcd34d]">
                      <ClockCircleOutlined /> Đang mở
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-4">

                <div className="ep-payslip-hero">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#005f5a]">
                        Tổng Thu Nhập Thực Lĩnh Dự Kiến (T{selectedMonth}/{selectedYear})
                      </div>
                      <div
                        className="text-2xl sm:text-3xl font-black text-[#0f172a] mt-1"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {formatVND(totalIncome)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="px-3 py-1.5 rounded-lg bg-white border border-[#80cbc4] text-xs">
                        <span className="text-slate-500">Nguồn thanh toán: </span>
                        <strong className="text-[#005f5a]">
                          {userRow?.payoutSource || 'Tâm chuyển'}
                        </strong>
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-[#007a73] text-white text-xs font-bold">
                        {approvedJobCount} ca đã duyệt công
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="ep-split-bar">
                      <div
                        className="ep-split-segment"
                        style={{ width: `${fixedPct}%`, backgroundColor: '#0284c7' }}
                        title={`Lương cứng: ${fixedPct}%`}
                      />
                      <div
                        className="ep-split-segment"
                        style={{ width: `${varPct}%`, backgroundColor: '#059669' }}
                        title={`Thù lao Job: ${varPct}%`}
                      />
                      <div
                        className="ep-split-segment"
                        style={{ width: `${directPct}%`, backgroundColor: '#d97706' }}
                        title={`Thưởng & Phụ cấp: ${directPct}%`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#0284c7] inline-block" />
                        Lương cứng: {fixedPct}%
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#059669] inline-block" />
                        Thù lao chạy Job: {varPct}%
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#d97706] inline-block" />
                        Thưởng & Phụ cấp: {directPct}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="ep-metric-box">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                        01. Lương Cứng (Fixed)
                      </span>
                      <span className="w-7 h-7 rounded bg-[#e0f2fe] text-[#0284c7] flex items-center justify-center text-xs font-bold">
                        <BankOutlined />
                      </span>
                    </div>
                    <div
                      className="text-xl font-black text-slate-900"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {formatVND(fixedSalary)}
                    </div>
                    <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      Định mức cố định hàng tháng theo vai trò
                    </div>
                  </div>

                  <div className="ep-metric-box">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-800">
                        02. Thù Lao Job (Variable)
                      </span>
                      <span className="w-7 h-7 rounded bg-[#d1fae5] text-[#059669] flex items-center justify-center text-xs font-bold">
                        <ThunderboltOutlined />
                      </span>
                    </div>
                    <div
                      className="text-xl font-black text-[#047857]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      +{formatVND(variablePay)}
                    </div>
                    <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      {approvedJobCount} ca đã duyệt · {pendingJobCount} ca chờ duyệt
                    </div>
                  </div>

                  <div className="ep-metric-box">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-amber-800">
                        03. Thưởng / Phụ Cấp
                      </span>
                      <span className="w-7 h-7 rounded bg-[#fef3c7] text-[#d97706] flex items-center justify-center text-xs font-bold">
                        <GiftOutlined />
                      </span>
                    </div>
                    <div
                      className="text-xl font-black text-[#b45309]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      +{formatVND(directPayout)}
                    </div>
                    <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      {userRow?.directPayouts?.length
                        ? `${userRow.directPayouts.length} khoản thưởng sự kiện trực tiếp`
                        : 'Khoản thưởng nóng & phụ cấp phát sinh'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="ep-section-card">
            <div className="ep-section-header">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#007a73] text-white flex items-center justify-center text-sm">
                  <CalendarOutlined />
                </div>
                <div>
                  <h3
                    className="text-sm sm:text-base font-bold text-slate-900 m-0"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Lịch Làm Việc, Chấm Công & Nộp Sản Phẩm Media
                  </h3>
                  <div className="text-[11px] text-slate-500">
                    Kỳ Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear} · Tổng cộng{' '}
                    <strong className="text-slate-800">{personalJobs.length}</strong> sự kiện tham gia
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {currentUser?.role === 'SUPER_ADMIN' && (
                  <div className="ep-stepper">
                    <button
                      type="button"
                      className="ep-step-btn"
                      onClick={() => handleStepPeriod(-1)}
                      title="Tháng trước"
                    >
                      <LeftOutlined style={{ fontSize: 11 }} />
                    </button>
                    <Select
                      value={`${selectedMonth}/${selectedYear}`}
                      onChange={(val) => {
                        const [m, y] = val.split('/').map(Number);
                        setSelectedMonth(m);
                        setSelectedYear(y);
                      }}
                      variant="borderless"
                      size="small"
                      className="w-32 font-bold text-slate-900"
                      popupMatchSelectWidth={false}
                      options={[
                        ...[2027, 2026, 2025].flatMap((yr) =>
                          [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((mo) => ({
                            value: `${mo}/${yr}`,
                            label: `Tháng ${String(mo).padStart(2, '0')}/${yr}`,
                          }))
                        ),
                      ]}
                    />
                    <button
                      type="button"
                      className="ep-step-btn"
                      onClick={() => handleStepPeriod(1)}
                      title="Tháng sau"
                    >
                      <RightOutlined style={{ fontSize: 11 }} />
                    </button>
                  </div>
                )}
                <Input
                  placeholder="Tìm tên sự kiện, địa điểm, vai trò..."
                  prefix={<SearchOutlined className="text-slate-400 text-xs" />}
                  size="small"
                  allowClear
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  className="w-full sm:w-60"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'ALL', label: `Tất cả ca quay (${personalJobs.length})` },
                  { key: 'APPROVED', label: `Đã duyệt công (${approvedJobCount})` },
                  { key: 'PENDING', label: `Chờ duyệt (${pendingJobCount})` },
                  { key: 'DELIVERED', label: `Đã nộp bài (${deliveredJobCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setJobFilter(tab.key as any)}
                    className={`ep-filter-tab ${jobFilter === tab.key ? 'active' : ''}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs font-semibold text-slate-500">
                Hiển thị <strong className="text-slate-800">{filteredPersonalJobs.length}</strong> ca làm việc
              </span>
            </div>

            <div className="p-5">
              {loadingPortal ? (
                <div className="py-14 text-center">
                  <Spin tip="Đang tải dữ liệu ca quay & chấm công..." />
                </div>
              ) : filteredPersonalJobs.length > 0 ? (
                <div className="space-y-3">
                  {filteredPersonalJobs.map((job) => {
                    const isApproved = job.status === 'APPROVED';
                    const dObj = dayjs(job.date);

                    return (
                      <div
                        key={job.assignmentId || `${job.jobId}-${job.role}`}
                        className="ep-job-item"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="ep-date-badge">
                              <span className="text-base font-black text-slate-900 leading-none">
                                {dObj.format('DD')}
                              </span>
                              <span className="text-[10px] font-bold uppercase text-[#007a73] mt-1">
                                T{dObj.format('MM')}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-slate-900">
                                  {job.title}
                                </span>
                                {job.level === 'LEVEL_1' && (
                                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-300">
                                    ⭐ Level 1
                                  </span>
                                )}
                                {job.level === 'LEVEL_2' && (
                                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                    🔷 Level 2
                                  </span>
                                )}
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                                  {job.role}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                                <span>
                                  <EnvironmentOutlined className="mr-1 text-slate-400" />
                                  {job.location || 'Khuôn viên UTH'}
                                </span>
                                {job.shiftTime && (
                                  <span>
                                    <ClockCircleOutlined className="mr-1 text-slate-400" />
                                    {job.shiftTime}
                                  </span>
                                )}
                                {job.campaignName && (
                                  <span className="text-[#007a73] font-semibold">
                                    🎯 {job.campaignName}
                                  </span>
                                )}
                                {job.driveFolderUrl && (
                                  <a
                                    href={job.driveFolderUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-[#007a73] hover:underline"
                                    title="Mở thư mục Google Drive nộp bài của Job"
                                  >
                                    <FolderOpenOutlined className="text-[#059669]" />
                                    Folder Drive
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            {isApproved ? (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#ecfdf5] text-[#047857] border border-[#6ee7b7]">
                                ✓ Đã duyệt công
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#fffbeb] text-[#b45309] border border-[#fcd34d]">
                                ⏳ Chờ nghiệm thu
                              </span>
                            )}

                              <Button
                                size="small"
                                type="primary"
                                icon={<CloudUploadOutlined />}
                                onClick={() => {
                                  setSelectedJobForDeliverable(job);
                                  formDeliverable.resetFields();
                                  const jobDriveUrl =
                                    job.driveFolderUrl ||
                                    job.deliverables?.find((d: any) => d.driveUrl)?.driveUrl ||
                                    '';
                                  formDeliverable.setFieldsValue({
                                    status: 'RAW',
                                    driveUrl: jobDriveUrl,
                                  });
                                  setIsDeliverableModalVisible(true);
                                }}
                                style={{ backgroundColor: '#007a73', borderColor: '#005f5a' }}
                                className="text-xs"
                              >
                                Nộp sản phẩm
                              </Button>
                            </div>
                        </div>

                        {job.deliverables && job.deliverables.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-500 uppercase">
                              Ấn phẩm đã nộp ({job.deliverables.length}):
                            </span>
                            {job.deliverables.map((d: any) => (
                              <div
                                key={d.id}
                                className="inline-flex items-center gap-2 text-xs bg-[#e6f7f5] border border-[#80cbc4] rounded-md px-2.5 py-1"
                              >
                                <span className="font-semibold text-slate-800">{d.title}</span>
                                <a
                                  href={d.driveUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[#007a73] font-bold hover:underline flex items-center gap-0.5"
                                >
                                  <LinkOutlined /> Drive
                                </a>
                                {d.publishedUrl && (
                                  <a
                                    href={d.publishedUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-blue-700 font-bold hover:underline flex items-center gap-0.5"
                                  >
                                    <GlobalOutlined /> Bài đăng
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="ep-empty-box">
                  <div className="w-12 h-12 rounded-xl bg-[#e6f7f5] border border-[#80cbc4] text-[#007a73] flex items-center justify-center mx-auto mb-3 text-xl">
                    <CalendarOutlined />
                  </div>
                  <div className="text-sm font-bold text-slate-800">
                    Chưa có ca làm việc nào trong Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4 leading-relaxed">
                    Khi bạn được phân công tham gia quay dựng, dẫn chương trình hoặc hậu cần trong kỳ này, chi tiết ca làm việc và mức thù lao sẽ tự động hiển thị tại đây.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button size="small" onClick={() => handleStepPeriod(-1)} icon={<LeftOutlined />}>
                      Xem tháng trước
                    </Button>
                    <Button
                      size="small"
                      onClick={() => handleStepPeriod(1)}
                      icon={<RightOutlined />}
                      iconPosition="end"
                    >
                      Xem tháng sau
                    </Button>
                    {(selectedMonth !== (matrixData?.month || new Date().getMonth() + 1) ||
                      selectedYear !== (matrixData?.year || new Date().getFullYear())) && (
                      <Button
                        size="small"
                        onClick={() => {
                          setSelectedMonth(matrixData?.month || new Date().getMonth() + 1);
                          setSelectedYear(matrixData?.year || new Date().getFullYear());
                        }}
                      >
                        Về kỳ hiện tại
                      </Button>
                    )}
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => loadPersonalData(selectedMonth, selectedYear)}
                      icon={<ReloadOutlined />}
                      style={{ backgroundColor: '#007a73', borderColor: '#005f5a' }}
                    >
                      Đồng bộ lại
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <LockOutlined className="text-[#007a73]" />
            <span>Đổi Mật Khẩu Tài Khoản</span>
          </div>
        }
        open={isPasswordModalVisible}
        onOk={handleChangePassword}
        onCancel={() => {
          setIsPasswordModalVisible(false);
          formPassword.resetFields();
        }}
        okText="Xác Nhận Đổi Mật Khẩu"
        cancelText="Hủy"
        width={480}
      >
        <Form form={formPassword} layout="vertical" className="mt-4">
          <Form.Item
            name="currentPassword"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder="Nhập mật khẩu hiện tại"
            />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined className="text-slate-400" />}
              placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp!'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined className="text-slate-400" />}
              placeholder="Nhập lại mật khẩu mới"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Báo Cáo Hoàn Trả Thiết Bị: ${selectedDeviceAssignment?.device?.name}`}
        open={isReturnModalVisible}
        onOk={handleReturnDevice}
        onCancel={() => setIsReturnModalVisible(false)}
        okText="Xác Nhận Hoàn Trả"
        cancelText="Đóng"
      >
        <Form form={formReturn} layout="vertical">
          <Form.Item
            name="deviceCondition"
            label="Tình trạng thiết bị khi bàn giao lại"
            initialValue="AVAILABLE"
          >
            <Select
              options={[
                { value: 'AVAILABLE', label: 'Tốt, nguyên vẹn, đầy đủ pin và thẻ nhớ' },
                { value: 'MAINTENANCE', label: 'Có sự cố / cần bảo dưỡng' },
              ]}
            />
          </Form.Item>

          <Form.Item name="returnNote" label="Báo cáo tình trạng chi tiết">
            <Input.TextArea
              rows={3}
              placeholder="Ghi chú số lượng pin, sạc, tình trạng thân máy..."
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <UserOutlined className="text-[#007a73]" />
            <span>Cập Nhật Hồ Sơ Cá Nhân & Tài Khoản Ngân Hàng</span>
          </div>
        }
        open={isBankEditModalVisible}
        onOk={handleUpdateBankInfo}
        onCancel={() => setIsBankEditModalVisible(false)}
        okText="Lưu Thay Đổi"
        cancelText="Hủy"
        width={660}
      >
        <div className="space-y-4">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2 mb-3">
              <UserOutlined className="text-[#007a73]" />
              <span className="font-bold text-slate-800 text-sm">Ảnh Đại Diện Nhân Sự</span>
            </div>

            <div className="flex items-center gap-4">
              <Upload
                listType="picture-circle"
                fileList={avatarFileList}
                onChange={handleAvatarChange}
                beforeUpload={() => false}
                maxCount={1}
                accept="image/*"
              >
                {avatarFileList.length === 0 && !avatarUrl && (
                  <div>
                    <UploadOutlined />
                    <div className="mt-1 text-xs">Tải ảnh</div>
                  </div>
                )}
              </Upload>

              {avatarUrl && avatarFileList.length === 0 && (
                <div className="flex items-center gap-3">
                  <Image
                    src={avatarUrl}
                    alt="Avatar"
                    width={72}
                    height={72}
                    className="rounded-xl border border-slate-300 object-cover"
                  />
                  <div className="text-xs text-slate-600">
                    <div className="font-semibold">Ảnh đại diện hiện tại</div>
                    <Button
                      type="link"
                      size="small"
                      danger
                      onClick={() => setAvatarUrl('')}
                      className="px-0"
                    >
                      Xóa ảnh
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <Form form={formBank} layout="vertical" className="mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-300">
                <div className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3">
                  Thông Tin Liên Hệ
                </div>

                <Form.Item
                  name="name"
                  label="Họ và Tên"
                  rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
                >
                  <Input prefix={<UserOutlined className="text-slate-400" />} />
                </Form.Item>

                <Form.Item
                  name="phone"
                  label="Số Điện Thoại"
                  rules={[{ required: true, message: 'Vui lòng nhập số điện thoại!' }]}
                  className="mb-0"
                >
                  <Input prefix={<PhoneOutlined className="text-slate-400" />} />
                </Form.Item>
              </div>

              <div className="bg-slate-50 rounded-lg p-4 border border-slate-300">
                <div className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3">
                  Tài Khoản Ngân Hàng Thụ Hưởng
                </div>

                <Form.Item
                  name="bankName"
                  label="Ngân Hàng"
                  rules={[{ required: true, message: 'Vui lòng chọn ngân hàng!' }]}
                >
                  <Select
                    showSearch
                    placeholder="Chọn ngân hàng"
                    optionFilterProp="label"
                    options={
                      banks.length > 0
                        ? banks.map((b) => ({
                            value: b.shortName || b.code,
                            label: `${b.shortName || b.code} - ${b.name}`,
                          }))
                        : VIETNAM_BANKS.map((bank) => ({
                            value: bank.code,
                            label: `${bank.code} - ${bank.name}`,
                          }))
                    }
                  />
                </Form.Item>

                <Form.Item
                  name="bankNumber"
                  label="Số Tài Khoản"
                  rules={[{ required: true, message: 'Vui lòng nhập số tài khoản!' }]}
                >
                  <Input className="font-mono" placeholder="VD: 9876543210" />
                </Form.Item>

                <Form.Item
                  name="bankHolder"
                  label="Tên Chủ Tài Khoản (IN HOA)"
                  rules={[{ required: true, message: 'Vui lòng nhập tên chủ tài khoản!' }]}
                  className="mb-0"
                >
                  <Input
                    className="uppercase font-mono"
                    onChange={(e) =>
                      formBank.setFieldsValue({ bankHolder: e.target.value.toUpperCase() })
                    }
                  />
                </Form.Item>
              </div>
            </div>

            <div className="mt-4 bg-slate-50 rounded-lg p-4 border border-slate-300 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Mã QR Chuyển Khoản (VietQR)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Tải lên ảnh mã QR ngân hàng để kế toán quét thanh toán nhanh
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Upload
                  listType="picture-card"
                  fileList={fileList}
                  onChange={handleUploadChange}
                  beforeUpload={() => false}
                  maxCount={1}
                  accept="image/*"
                >
                  {fileList.length === 0 && (
                    <div>
                      <UploadOutlined />
                      <div className="mt-1 text-xs">Tải QR</div>
                    </div>
                  )}
                </Upload>

                {qrCodeUrl && fileList.length === 0 && (
                  <div className="flex items-center gap-2">
                    <Image
                      src={qrCodeUrl}
                      alt="QR"
                      width={68}
                      height={68}
                      className="rounded border border-slate-300 object-contain bg-white p-1"
                    />
                    <Button
                      type="link"
                      size="small"
                      danger
                      onClick={() => setQrCodeUrl('')}
                    >
                      Xóa QR
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Form>
        </div>
      </Modal>

      <Modal
        title={`Nộp Sản Phẩm Bàn Giao Media: ${selectedJobForDeliverable?.title}`}
        open={isDeliverableModalVisible}
        onOk={handleSubmitDeliverable}
        onCancel={() => {
          if (!isSubmittingDeliverable) {
            setIsDeliverableModalVisible(false);
          }
        }}
        confirmLoading={isSubmittingDeliverable}
        okButtonProps={{ disabled: isSubmittingDeliverable, loading: isSubmittingDeliverable }}
        cancelButtonProps={{ disabled: isSubmittingDeliverable }}
        okText={isSubmittingDeliverable ? 'Đang gửi...' : 'Gửi Sản Phẩm'}
        cancelText="Hủy"
        width={520}
        maskClosable={!isSubmittingDeliverable}
        closable={!isSubmittingDeliverable}
      >
        <Form form={formDeliverable} layout="vertical" className="mt-3">
          <Form.Item
            name="title"
            label="Tên sản phẩm / Ấn phẩm bàn giao"
            rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm!' }]}
          >
            <Input placeholder="VD: Video Highlight TikTok, Source Raw Sony FX3..." />
          </Form.Item>

          <Form.Item
            name="driveUrl"
            label="Link lưu trữ (Google Drive / Frame.io / NAS)"
            rules={[
              { required: true, message: 'Vui lòng đính kèm link lưu trữ!' },
              {
                validator: (_, value) => {
                  if (!value || /^https?:\/\//i.test(value.trim())) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Link lưu trữ phải bắt đầu bằng http:// hoặc https://'));
                },
              },
            ]}
            extra={
              selectedJobForDeliverable?.driveFolderUrl ? (
                <div className="flex items-center justify-between text-xs text-[#007a73] mt-1.5 bg-[#f0fdf4] border border-[#bbf7d0] px-2.5 py-1.5 rounded-lg">
                  <span className="flex items-center gap-1 font-semibold text-emerald-800">
                    <LockOutlined className="text-amber-600" />
                    Link Google Drive cố định theo Job (không được phép sửa)
                  </span>
                  <a
                    href={selectedJobForDeliverable.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline text-[#007a73] hover:text-emerald-800"
                  >
                    Mở thư mục Drive để tải file lên ↗
                  </a>
                </div>
              ) : null
            }
          >
            <Input
              disabled={Boolean(selectedJobForDeliverable?.driveFolderUrl)}
              readOnly={Boolean(selectedJobForDeliverable?.driveFolderUrl)}
              prefix={selectedJobForDeliverable?.driveFolderUrl ? <LockOutlined className="text-amber-600" /> : <LinkOutlined className="text-slate-400" />}
              placeholder="https://drive.google.com/..."
              className={selectedJobForDeliverable?.driveFolderUrl ? "!bg-slate-100 !text-slate-700 !cursor-not-allowed font-mono text-xs" : ""}
            />
          </Form.Item>

          <Form.Item name="status" label="Trạng thái sản phẩm" initialValue="RAW">
            <Select
              options={[
                { value: 'RAW', label: '📁 File thô (RAW)' },
                { value: 'EDITING', label: '🎬 Đang hậu kỳ / dựng' },
                { value: 'APPROVED', label: '✅ Hoàn tất chờ nghiệm thu' },
                { value: 'PUBLISHED', label: '🌐 Đã đăng tải (Published)' },
              ]}
            />
          </Form.Item>

          <Form.Item name="publishedUrl" label="Link bài đăng thực tế (nếu có)">
            <Input
              prefix={<GlobalOutlined className="text-slate-400" />}
              placeholder="https://www.tiktok.com/@uthtv/..."
            />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú bàn giao">
            <Input.TextArea rows={2} placeholder="Thông số file, ghi chú cho biên tập..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
