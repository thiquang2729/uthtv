import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Image,
  Tooltip,
  Popconfirm,
} from 'antd';
import { Button } from '@/components/ui/button';
import { ButtonGroup, ButtonGroupText } from '@/components/ui/button-group';
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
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
  IdcardOutlined,
  FolderOpenOutlined,
  PlusOutlined,
  DeleteOutlined,
  TeamOutlined,
  AimOutlined,
  CameraOutlined,
  FlagOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd';
import dayjs from 'dayjs';
import { User, MatrixResponse, Job, JobAssignment, DeviceAssignment, Device } from '../../models/entities';
import {
  devicesApi,
  jobsApi,
  authApi,
  payrollApi,
  jobLevelsApi,
  evaluateAssignmentCompletionReadiness,
  checkUserUsesPersonalDevice,
  calculateJobPayWithDeviceAllowance,
  isLogisticsRole,
} from '../../controllers';
import { useCatalogs } from '../../hooks';
import { parseUserDepartments, userHasDepartment, formatUserDepartmentsLabel } from '../../controllers';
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

  const [allMonthJobs, setAllMonthJobs] = useState<Job[]>([]);
  const [allDevices, setAllDevices] = useState<Device[]>([]);
  const [personalJobs, setPersonalJobs] = useState<any[]>([]);
  const [personalDevices, setPersonalDevices] = useState<any[]>([]);
  const [jobFilter, setJobFilter] = useState<'ALL' | 'OPEN_PROJECTS' | 'APPROVED'>('ALL');
  const [jobSearch, setJobSearch] = useState<string>('');

  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [isBankEditModalVisible, setIsBankEditModalVisible] = useState(false);
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [isDeliverableModalVisible, setIsDeliverableModalVisible] = useState(false);
  const [isJoinModalVisible, setIsJoinModalVisible] = useState(false);
  const [isBorrowDeviceModalVisible, setIsBorrowDeviceModalVisible] = useState(false);

  const isSubmittingDeliverableRef = useRef(false);
  const [isSubmittingDeliverable, setIsSubmittingDeliverable] = useState(false);
  const isSubmittingJoinRef = useRef(false);
  const [isSubmittingJoin, setIsSubmittingJoin] = useState(false);
  const isSubmittingBorrowRef = useRef(false);
  const [isSubmittingBorrow, setIsSubmittingBorrow] = useState(false);

  const [selectedJobForDeliverable, setSelectedJobForDeliverable] = useState<any | null>(null);
  const [selectedJobForJoin, setSelectedJobForJoin] = useState<Job | null>(null);
  const [selectedJobForBorrow, setSelectedJobForBorrow] = useState<any | null>(null);
  const [selectedDeviceAssignment, setSelectedDeviceAssignment] = useState<any | null>(null);

  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [avatarFileList, setAvatarFileList] = useState<UploadFile[]>([]);

  const [formReturn] = Form.useForm();
  const [formBank] = Form.useForm();
  const [formPassword] = Form.useForm();
  const [formDeliverable] = Form.useForm();
  const [formJoin] = Form.useForm();
  const [formBorrowDevice] = Form.useForm();
  const [formCheckInOut] = Form.useForm();

  const [checkInOutModal, setCheckInOutModal] = useState<{
    open: boolean;
    mode: 'EVENT_CHECKIN' | 'EVENT_CHECKOUT' | 'DEVICE_CHECKIN';
    jobTitle?: string;
    location?: string;
    driveFolderUrl?: string;
    assignment?: JobAssignment;
    deviceAssignment?: DeviceAssignment;
  }>({
    open: false,
    mode: 'EVENT_CHECKIN',
  });
  const [isSubmittingCheckInOut, setIsSubmittingCheckInOut] = useState(false);
  const [isFetchingGps, setIsFetchingGps] = useState(false);

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const loadPersonalData = async (m: number = selectedMonth, y: number = selectedYear) => {
    if (!currentUser) return;
    setLoadingPortal(true);
    try {
      const [jobs, assignments, devicesList, matrixRes] = await Promise.all([
        jobsApi.getJobs({ month: m, year: y }).catch(() => []),
        devicesApi.getAssignments().catch(() => []),
        devicesApi.getAll().catch(() => []),
        payrollApi.getMatrix(m, y).catch(() => null),
      ]);

      if (matrixRes) {
        setLocalMatrix(matrixRes);
      }

      setAllMonthJobs(jobs);
      setAllDevices(devicesList);

      const myJobs: any[] = [];
      jobs.forEach((j) => {
        const myAssignments = j.assignments.filter((a) => a.userId === currentUser.id);
        myAssignments.forEach((myAssignment) => {
          myJobs.push({
            assignmentId: myAssignment.id,
            assignment: myAssignment,
            jobId: j.id,
            date: j.date,
            endDate: j.endDate || j.date,
            title: j.title,
            description: j.description,
            location: j.location,
            shiftTime: j.shiftTime,
            campaignName: j.campaign?.name,
            level: j.level,
            maxParticipants: j.maxParticipants,
            department: j.department || 'TECHNICAL',
            role: myAssignment.roleTitle || myAssignment.role,
            roleCode: myAssignment.role,
            roleTitle: myAssignment.roleTitle,
            dailyPay: myAssignment.dailyPay,
            status: myAssignment.status,
            jobStatus: j.status,
            allAssignments: j.assignments || [],
            deliverables: j.deliverables || [],
            deviceAssignments: j.deviceAssignments || [],
            driveFolderUrl:
              j.driveFolderUrl ||
              (j.deliverables && j.deliverables.length > 0 ? j.deliverables[0].driveUrl : undefined),
          });
        });
      });

      const today = dayjs().format('YYYY-MM-DD');
      // Ưu tiên đưa Job hôm nay / đang làm lên đầu, sau đó mới sắp xếp theo ngày mới nhất
      myJobs.sort((a, b) => {
        const aActive = (a.endDate || a.date) >= today && a.status !== 'APPROVED' ? 1 : 0;
        const bActive = (b.endDate || b.date) >= today && b.status !== 'APPROVED' ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        return b.date.localeCompare(a.date);
      });

      setPersonalJobs(myJobs);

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
    };
    return dept ? map[dept] || dept : 'Thành viên';
  };

  const getRoleMeta = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return { label: 'Thống Trị (Super Admin)' };
      case 'ADMIN':
        return { label: 'Ban Quản Lý (Admin)' };
      default:
        return { label: 'Thành Viên / CTV' };
    }
  };

  const handleCopyAccount = () => {
    if (!currentUser?.bankNumber) return;
    navigator.clipboard.writeText(currentUser.bankNumber);
    toast.success(`Đã sao chép số tài khoản ${currentUser.bankNumber}!`);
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

  const openJoinModal = (job: Job) => {
    if (!currentUser) return;
    if ((job.assignments || []).some((a) => a.userId === currentUser.id)) {
      toast.warning('Bạn đã tham gia dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.');
      return;
    }
    const jobDept = job.department || 'TECHNICAL';
    if (jobDept !== 'ALL' && !userHasDepartment(currentUser.department, jobDept)) {
      const deptName =
        jobDept === 'LOGISTICS'
          ? 'Khối Hậu Cần'
          : jobDept === 'CONTENT'
          ? 'Khối Biên Tập'
          : 'Khối Kỹ Thuật';
      toast.warning(`Dự án này chỉ dành cho nhân sự thuộc ${deptName}! Bạn đang thuộc ${formatUserDepartmentsLabel(currentUser.department)}.`);
      return;
    }
    const userDept = currentUser.department || job.department || 'TECHNICAL';
    const preferredRole = userDept === 'ALL' ? 'TECHNICAL' : userDept;

    setSelectedJobForJoin(job);
    formJoin.setFieldsValue({
      role: preferredRole,
      roleTitle: '',
      deviceIds: [],
      notes: '',
    });
    setIsJoinModalVisible(true);
  };

  const handleSelfJoinJob = async () => {
    if (!selectedJobForJoin || !currentUser || isSubmittingJoinRef.current) return;
    try {
      const values = await formJoin.validateFields();
      isSubmittingJoinRef.current = true;
      setIsSubmittingJoin(true);

      const currentCrewCount = (selectedJobForJoin.assignments || []).length;
      if (selectedJobForJoin.maxParticipants && currentCrewCount >= selectedJobForJoin.maxParticipants) {
        toast.warning(
          `Dự án này đã đủ số lượng người tham gia (${currentCrewCount}/${selectedJobForJoin.maxParticipants} người)!`
        );
        return;
      }

      const userDepts = parseUserDepartments(currentUser.department);
      const matchedRole = userDepts.includes(selectedJobForJoin.department)
        ? selectedJobForJoin.department
        : userDepts[0] || 'TECHNICAL';
      const assignedRole = values.role || matchedRole;

      const alreadyInJob = (selectedJobForJoin.assignments || []).some(
        (a) => a.userId === currentUser.id
      );
      if (alreadyInJob) {
        toast.warning('Bạn đã có tên trong Ekip của dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.');
        return;
      }

      const isLogistics = assignedRole === 'LOGISTICS' || isLogisticsRole(assignedRole) || isLogisticsRole(values.roleTitle);
      const selectedDeviceIds: string[] = (!isLogistics && Array.isArray(values.deviceIds))
        ? values.deviceIds.filter(Boolean)
        : [];
      const hasPersonalDevice = !isLogistics && allDevices.some(
        (d) => selectedDeviceIds.includes(d.id) && d.ownership === 'PERSONAL'
      );
      const basePay = jobLevelsApi.getRateForLevelSync(selectedJobForJoin.level);
      const defaultPay = calculateJobPayWithDeviceAllowance(basePay, hasPersonalDevice);

      await jobsApi.assignUser(selectedJobForJoin.id, {
        userId: currentUser.id,
        role: assignedRole,
        roleTitle: values.roleTitle?.trim() || undefined,
        dailyPay: defaultPay > 0 ? defaultPay : 0,
        status: 'PENDING',
        notes: values.notes?.trim() || undefined,
      });

      for (const devId of selectedDeviceIds) {
        try {
          const devItem = allDevices.find((d) => d.id === devId);
          await devicesApi.assignDevice({
            jobId: selectedJobForJoin.id,
            deviceId: devId,
            operatorId: currentUser.id,
            borrowDate: selectedJobForJoin.date,
            shiftTime: selectedJobForJoin.shiftTime,
            ownershipType: devItem?.ownership === 'PERSONAL' ? 'PERSONAL' : 'UTH_MEDIA',
          });
        } catch (devErr: any) {
          toast.warning(devErr?.message || 'Không thể mượn một thiết bị đã chọn!');
        }
      }

      toast.success(
        `Đã tham gia dự án "${selectedJobForJoin.title}"${
          selectedDeviceIds.length > 0 ? ` và chọn ${selectedDeviceIds.length} thiết bị` : ''
        }!`
      );
      setIsJoinModalVisible(false);
      formJoin.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Tham gia dự án thất bại!');
    } finally {
      isSubmittingJoinRef.current = false;
      setIsSubmittingJoin(false);
    }
  };

  const handleBorrowDevicesForJob = async () => {
    if (!selectedJobForBorrow || !currentUser || isSubmittingBorrowRef.current) return;
    if (isLogisticsRole(selectedJobForBorrow.roleCode || selectedJobForBorrow.role)) {
      toast.warning('Bạn đang tham gia vai trò Hậu cần nên không cần mượn thiết bị máy móc!');
      return;
    }
    try {
      const values = await formBorrowDevice.validateFields();
      isSubmittingBorrowRef.current = true;
      setIsSubmittingBorrow(true);

      const deviceIds: string[] = Array.isArray(values.deviceIds)
        ? values.deviceIds.filter(Boolean)
        : [values.deviceIds].filter(Boolean);

      for (const devId of deviceIds) {
        await devicesApi.assignDevice({
          jobId: selectedJobForBorrow.jobId,
          deviceId: devId,
          operatorId: currentUser.id,
          borrowDate: selectedJobForBorrow.date,
          shiftTime: selectedJobForBorrow.shiftTime,
          handoverNote: values.handoverNote,
        });
      }

      toast.success('Đã chọn mượn thiết bị thành công! Hãy nhớ Check-in Timemark khi nhận máy.');
      setIsBorrowDeviceModalVisible(false);
      formBorrowDevice.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Chọn mượn thiết bị thất bại!');
    } finally {
      isSubmittingBorrowRef.current = false;
      setIsSubmittingBorrow(false);
    }
  };

  const handleSelfLeaveJob = async (assignmentId: string) => {
    try {
      await jobsApi.removeAssignment(assignmentId);
      toast.success('Đã hủy tham gia dự án!');
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch {
      toast.error('Hủy tham gia thất bại!');
    }
  };

  const handleSubmitDeliverable = async () => {
    if (!selectedJobForDeliverable || !currentUser || isSubmittingDeliverableRef.current) return;
    try {
      const values = await formDeliverable.validateFields();
      const finalDriveUrl = (values.driveUrl || selectedJobForDeliverable.driveFolderUrl || '').trim();
      if (!finalDriveUrl) {
        toast.error('Vui lòng đính kèm link Google Drive để nộp bài!');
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
      toast.success('Đã nộp sản phẩm Media thành công!');
      setIsDeliverableModalVisible(false);
      formDeliverable.resetFields();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Nộp sản phẩm thất bại!');
    } finally {
      isSubmittingDeliverableRef.current = false;
      setIsSubmittingDeliverable(false);
    }
  };

  const fetchPortalGpsLocation = (targetForm: any, fallbackLocation?: string) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (fallbackLocation) targetForm.setFieldsValue({ location: fallbackLocation });
      return;
    }
    setIsFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const locPrefix = fallbackLocation ? `${fallbackLocation} ` : '';
        targetForm.setFieldsValue({
          location: `${locPrefix}(GPS: ${lat}, ${lng})`,
        });
        setIsFetchingGps(false);
      },
      () => {
        if (fallbackLocation && !targetForm.getFieldValue('location')) {
          targetForm.setFieldsValue({ location: fallbackLocation });
        }
        setIsFetchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const openPortalCheckInOutModal = (
    mode: 'EVENT_CHECKIN' | 'EVENT_CHECKOUT' | 'DEVICE_CHECKIN',
    params: {
      jobTitle?: string;
      location?: string;
      driveFolderUrl?: string;
      assignment?: JobAssignment;
      deviceAssignment?: DeviceAssignment;
    }
  ) => {
    const defaultDriveUrl = params.driveFolderUrl || '';
    formCheckInOut.resetFields();
    formCheckInOut.setFieldsValue({
      proofUrl:
        mode === 'EVENT_CHECKIN'
          ? params.assignment?.checkInProofUrl || defaultDriveUrl
          : mode === 'EVENT_CHECKOUT'
          ? params.assignment?.checkOutProofUrl || defaultDriveUrl
          : params.deviceAssignment?.checkInProofUrl || defaultDriveUrl,
      location:
        mode === 'EVENT_CHECKIN'
          ? params.assignment?.checkInLocation || params.location || ''
          : mode === 'EVENT_CHECKOUT'
          ? params.assignment?.checkOutLocation || params.location || ''
          : '',
    });
    setCheckInOutModal({
      open: true,
      mode,
      ...params,
    });
    if (mode === 'EVENT_CHECKIN' || mode === 'EVENT_CHECKOUT') {
      fetchPortalGpsLocation(formCheckInOut, params.location);
    }
  };

  const handlePortalCheckInOut = async () => {
    if (!checkInOutModal.open || isSubmittingCheckInOut) return;
    try {
      const values = await formCheckInOut.validateFields();
      setIsSubmittingCheckInOut(true);
      const { mode, assignment, deviceAssignment } = checkInOutModal;

      if (mode === 'EVENT_CHECKIN' && assignment) {
        await jobsApi.checkInAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success('📍 Đã Check-in có mặt tại sự kiện!');
      } else if (mode === 'EVENT_CHECKOUT' && assignment) {
        await jobsApi.checkOutAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success('🏁 Đã Check-out kết thúc sự kiện!');
      } else if (mode === 'DEVICE_CHECKIN' && deviceAssignment) {
        await devicesApi.checkInDevice(deviceAssignment.id, {
          proofUrl: values.proofUrl,
        });
        toast.success(`📷 Đã Check-in nhận thiết bị "${deviceAssignment.device?.name}"!`);
      }

      setCheckInOutModal((prev) => ({ ...prev, open: false }));
      formCheckInOut.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Lưu thông tin Check-in / Check-out thất bại!');
    } finally {
      setIsSubmittingCheckInOut(false);
    }
  };

  const handlePortalCompleteJob = async (jobItem: any) => {
    if (!jobItem?.assignment) return;
    try {
      await jobsApi.completeAssignment(jobItem.assignment, jobItem.deviceAssignments || [], {
        isSuperAdminOverride: false,
        jobLevel: jobItem.level,
      });
      const usesPersonal = checkUserUsesPersonalDevice(
        currentUser?.id || jobItem.assignment.userId,
        jobItem.deviceAssignments || []
      );
      const levelRate = jobLevelsApi.getRateForLevelSync(jobItem.level);
      const finalRate = calculateJobPayWithDeviceAllowance(levelRate, usesPersonal);
      const payNotice = !isEmployee && finalRate > 0
        ? ` Đã ghi nhận mức thù lao ${finalRate.toLocaleString('vi-VN')} ₫${usesPersonal ? ' (đã bao gồm +15% máy cá nhân)' : ''}.`
        : '';
      toast.success(
        `✅ Đã hoàn thành Job "${jobItem.title}"!${payNotice}`
      );
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      toast.error(err?.message || 'Chưa đủ điều kiện Check-in / Check-out để ấn Hoàn thành Job!');
    }
  };

  const handleReturnDevice = async () => {
    if (!selectedDeviceAssignment) return;
    try {
      const values = await formReturn.validateFields();
      await devicesApi.returnDevice(selectedDeviceAssignment.id, {
        deviceCondition: values.deviceCondition,
        returnNote: values.returnNote,
        checkOutProofUrl: values.checkOutProofUrl,
        checkInProofUrl: !selectedDeviceAssignment.checkInProofUrl ? values.checkInProofUrl : undefined,
      });
      toast.success('📷 Đã Check-out & trả thiết bị thành công!');
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Hoàn trả thất bại!');
    }
  };

  const handleChangePassword = async () => {
    if (!currentUser) return;
    try {
      const values = await formPassword.validateFields();
      await authApi.changePassword(values.currentPassword, values.newPassword);
      toast.success('Đổi mật khẩu thành công!');
      setIsPasswordModalVisible(false);
      formPassword.resetFields();
    } catch (error: any) {
      toast.error(error.message || 'Đổi mật khẩu thất bại!');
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
      toast.success('Đã cập nhật hồ sơ & tài khoản ngân hàng!');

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
      toast.error(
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

  const isEmployee = currentUser?.role === 'EMPLOYEE';
  const fixedSalary = isEmployee ? 0 : (userRow ? userRow.fixedSalary : currentUser?.baseSalary || 0);
  const variablePay = userRow
    ? userRow.totalVariablePay
    : personalJobs
        .filter((j) => j.status === 'APPROVED')
        .reduce((s, j) => s + (j.dailyPay || 0), 0);
  const directPayout = userRow ? userRow.totalDirectPayout : 0;
  const totalIncome = isEmployee ? (variablePay + directPayout) : (fixedSalary + variablePay + directPayout);

  const approvedJobCount = personalJobs.filter((j) => j.status === 'APPROVED').length;
  const pendingJobCount = personalJobs.filter((j) => j.status !== 'APPROVED').length;

  const todayStr = dayjs().format('YYYY-MM-DD');
  const activeBorrowedDevices = personalDevices.filter((d) => d.status === 'BORROWED');

  const userDept = currentUser?.department || 'TECHNICAL';
  const openProjects = allMonthJobs.filter(
    (j) =>
      (j.endDate || j.date) >= todayStr &&
      j.status !== 'COMPLETED' &&
      (!j.maxParticipants || (j.assignments?.length || 0) < j.maxParticipants) &&
      (!j.department || j.department === 'ALL' || userHasDepartment(currentUser?.department, j.department))
  );

  const filteredOpenProjects = openProjects.filter((j) => {
    if (jobSearch.trim()) {
      const term = jobSearch.toLowerCase();
      return (
        j.title.toLowerCase().includes(term) ||
        (j.location && j.location.toLowerCase().includes(term)) ||
        (j.campaign?.name && j.campaign.name.toLowerCase().includes(term))
      );
    }
    return true;
  });

  const filteredPersonalJobs = personalJobs.filter((j) => {
    if (jobFilter === 'APPROVED' && j.status !== 'APPROVED') return false;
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

  const getRoleDisplayLabel = (roleCode?: string, roleTitle?: string) => {
    const deptLabel = getDeptLabel(roleCode);
    if (roleTitle && roleTitle.trim() && roleTitle.trim() !== roleCode) {
      return `${roleTitle.trim()} (${deptLabel})`;
    }
    return deptLabel;
  };

  const getDeviceOptionForDate = (d: Device, rawTargetDate?: string) => {
    const isUnderMaintenance = d.status === 'MAINTENANCE' || d.status === 'RETIRED';
    const targetDate = rawTargetDate ? String(rawTargetDate).slice(0, 10) : '';
    const borrowedOnSameDay =
      !isUnderMaintenance &&
      Boolean(
        targetDate &&
          ((d.assignments || []).some((a) => {
            if (a.status !== 'BORROWED' || a.isActive === false) return false;
            const aDate = (a.job?.date || a.borrowDate || '').slice(0, 10);
            return aDate === targetDate;
          }) ||
            allMonthJobs.some(
              (j) =>
                String(j.date).slice(0, 10) === targetDate &&
                (j.deviceAssignments || []).some(
                  (da) => da.deviceId === d.id && da.status === 'BORROWED' && da.isActive !== false
                )
            ))
      );
    const borrowedOnOtherDay =
      !isUnderMaintenance &&
      !borrowedOnSameDay &&
      ((d.assignments || []).some((a) => a.status === 'BORROWED' && a.isActive !== false) ||
        d.status === 'IN_USE');

    const statusLabel = isUnderMaintenance
      ? 'Đang bảo trì'
      : borrowedOnSameDay
      ? `Đã có người mượn ngày ${dayjs(targetDate).format('DD/MM')}`
      : borrowedOnOtherDay
      ? 'Sẵn sàng cho ngày này (Đang mượn ngày khác)'
      : 'Sẵn sàng';

    return {
      value: d.id,
      disabled: isUnderMaintenance || borrowedOnSameDay,
      label: `[${d.code}] ${d.name} (${
        d.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'
      }) — [${statusLabel}]`,
    };
  };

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
        {/* CỘT TRÁI: HỒ SƠ, NGÂN HÀNG & THIẾT BỊ ĐANG GIỮ */}
        <div className="xl:col-span-4 space-y-4 ep-left-scroll">
          {/* 1. Thẻ Hồ Sơ Cá Nhân */}
          <div className="ep-id-card">
            <div className="ep-id-header">
              <div className="flex items-center gap-2">
                <IdcardOutlined className="text-base" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Hồ Sơ Cá Nhân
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
                >
                  <KeyOutlined /> Đổi mật khẩu
                </button>
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#005f5a] hover:bg-[#004d40] text-[#ccfbf1] border border-[#004d40] cursor-pointer flex items-center gap-1 transition-colors"
                >
                  <EditOutlined /> Sửa hồ sơ
                </button>
              </div>
            </div>

            <div className="ep-id-body">
              <div className="flex items-center gap-3.5">
                <div className="ep-avatar-box flex-shrink-0">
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

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className="text-base font-bold text-slate-900 m-0 leading-snug truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {currentUser?.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#ecfdf5] text-[#047857] border border-[#6ee7b7]">
                      <SafetyCertificateOutlined /> Đang hoạt động
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#007a73] mt-0.5">
                    {roleMeta.label}
                  </div>
                </div>
              </div>

              <div className="ep-info-list">
                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <MailOutlined className="text-slate-400" /> Email
                  </span>
                  <span className="font-bold text-slate-800 truncate max-w-[200px]">
                    {currentUser?.email}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <PhoneOutlined className="text-slate-400" /> Số điện thoại
                  </span>
                  <span className="font-bold text-slate-800 font-mono">
                    {currentUser?.phone || 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 flex items-center gap-2 font-medium">
                    <CalendarOutlined className="text-slate-400" /> Công việc T{selectedMonth}/{selectedYear}
                  </span>
                  <span className="font-bold text-[#007a73]">
                    {approvedJobCount} đã xong · {pendingJobCount} đang làm
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Thẻ Ngân Hàng Nhận Lương */}
          <div className="ep-bank-card">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] flex items-center justify-center flex-shrink-0">
                  <BankOutlined className="text-base" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tài Khoản Ngân Hàng (VietQR)
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                    {currentUser?.bankName || 'Chưa cập nhật ngân hàng'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditProfileModal}
                className="text-xs font-bold px-2.5 py-1 rounded bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] cursor-pointer transition-colors"
              >
                <EditOutlined /> Cập nhật
              </button>
            </div>

            <div className="ep-bank-number-box">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-sky-800">
                  Số Tài Khoản
                </div>
                <div className="text-base font-black tracking-wider font-mono text-[#0369a1] mt-0.5 truncate">
                  {currentUser?.bankNumber || 'CHƯA CÓ SỐ TÀI KHOẢN'}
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
                  Chủ Tài Khoản
                </div>
                <div className="text-xs font-extrabold font-mono text-slate-900 mt-0.5 truncate">
                  {currentUser?.bankHolder || currentUser?.name?.toUpperCase()}
                </div>
              </div>

              {qrCodeUrl ? (
                <div className="ep-bank-qr-frame">
                  <Image
                    src={qrCodeUrl}
                    alt="Mã QR"
                    width={60}
                    height={60}
                    className="rounded object-contain"
                    preview={{ mask: <div className="text-[10px] font-bold">Xem QR</div> }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="px-3 py-2 rounded-lg border border-dashed border-[#7dd3fc] bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] flex items-center gap-1.5 text-xs font-bold cursor-pointer flex-shrink-0"
                >
                  <QrcodeOutlined />
                  <span>Tải ảnh QR</span>
                </button>
              )}
            </div>
          </div>

          {/* 3. Thiết Bị Tôi Đang Mượn */}
          <div className="ep-section-card">
            <div className="ep-section-header">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-[#007a73] text-white flex items-center justify-center text-xs">
                  <VideoCameraOutlined />
                </div>
                <h3
                  className="text-sm font-bold text-slate-900 m-0"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Thiết Bị Tôi Đang Giữ
                </h3>
              </div>

              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded border ${
                  activeBorrowedDevices.length > 0
                    ? 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]'
                    : 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]'
                }`}
              >
                {activeBorrowedDevices.length} máy đang mượn
              </span>
            </div>

            <div className="p-3.5 space-y-2.5">
              {activeBorrowedDevices.length > 0 ? (
                activeBorrowedDevices.map((da) => (
                  <div
                    key={da.id}
                    className="p-3 rounded-lg border border-amber-200 bg-amber-50/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-xs text-slate-900">
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-mono mr-1.5">
                          {da.device?.code}
                        </span>
                        {da.device?.name}
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 flex-shrink-0">
                        Đang giữ
                      </span>
                    </div>

                    <div className="text-xs text-slate-600">
                      Dùng cho Job: <strong className="text-slate-800">{da.job?.title || 'Job Media'}</strong>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-amber-200/70">
                      {da.checkInProofUrl ? (
                        <a
                          href={da.checkInProofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200"
                        >
                          ✓ 1. Đã Check-in nhận máy
                        </a>
                      ) : (
                        <Button variant="outline"
                          size="sm"
                          icon={<CameraOutlined />}
                          onClick={() =>
                            openPortalCheckInOutModal('DEVICE_CHECKIN', {
                              jobTitle: da.job?.title,
                              location: da.job?.location,
                              deviceAssignment: da,
                            })
                          }
                          className="text-xs !border-sky-300 !text-sky-700 !bg-sky-50 font-semibold"
                        >
                          1. Check-in Nhận Máy
                        </Button>
                      )}

                      <Button
                        variant="default"
                        size="sm"
                        icon={<RollbackOutlined />}
                        onClick={() => {
                          setSelectedDeviceAssignment(da);
                          formReturn.resetFields();
                          formReturn.setFieldsValue({
                            deviceCondition: 'AVAILABLE',
                            checkInProofUrl: da.checkInProofUrl || '',
                            checkOutProofUrl: da.checkOutProofUrl || '',
                          });
                          setIsReturnModalVisible(true);
                        }}
                        style={{ backgroundColor: '#059669', borderColor: '#047857' }}
                        className="text-xs font-semibold"
                      >
                        2. Check-out & Trả Máy
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-5 text-center text-xs text-slate-500">
                  Hiện bạn không giữ thiết bị nào của kho.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: HOẠT ĐỘNG & CÔNG VIỆC CỦA TÔI */}
        <div className="xl:col-span-8 space-y-4 ep-right-scroll">
          {/* 1. Thẻ Thống Kê Hoạt Động (Nhân viên) / Thu Nhập (Quản lý) */}
          {isEmployee ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl p-3.5 bg-white border border-emerald-200 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>CA ĐÃ HOÀN THÀNH</span>
                  <CheckCircleOutlined className="text-emerald-600" />
                </div>
                <div className="text-xl font-black text-emerald-700 mt-1">{approvedJobCount} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Đã được nghiệm thu</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-blue-200 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>CA ĐANG THỰC HIỆN</span>
                  <ThunderboltOutlined className="text-blue-600" />
                </div>
                <div className="text-xl font-black text-blue-700 mt-1">{pendingJobCount} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Đang chờ tác nghiệp/Check-out</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-amber-200 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>TỔNG JOB THAM GIA</span>
                  <CalendarOutlined className="text-amber-600" />
                </div>
                <div className="text-xl font-black text-amber-700 mt-1">{personalJobs.length} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Trong tháng {selectedMonth}/{selectedYear}</div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#f0fdfa] border border-[#5eead4] shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-[#005f5a]">
                  <span>THIẾT BỊ ĐANG GIỮ</span>
                  <VideoCameraOutlined className="text-[#007a73]" />
                </div>
                <div className="text-xl font-black text-[#005f5a] mt-1">{activeBorrowedDevices.length} máy</div>
                <div className="text-[11px] text-[#007a73] mt-0.5">Kho thiết bị Media</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl p-3.5 bg-white border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>LƯƠNG CỨNG</span>
                  <WalletOutlined className="text-sky-600" />
                </div>
                <div className="text-lg font-black text-sky-700 mt-1">{formatVND(fixedSalary)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Mức cố định hàng tháng</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>LƯƠNG CHẠY JOB</span>
                  <ThunderboltOutlined className="text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-700 mt-1">+{formatVND(variablePay)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Từ {approvedJobCount} ca đã hoàn thành
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>THƯỞNG / PHỤ CẤP</span>
                  <GiftOutlined className="text-amber-600" />
                </div>
                <div className="text-lg font-black text-amber-700 mt-1">+{formatVND(directPayout)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Khoản cộng thêm trong kỳ</div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#f0fdfa] border border-[#5eead4] shadow-xs">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#005f5a]">
                  <span>TỔNG THỰC LĨNH T{selectedMonth}/{selectedYear}</span>
                  <CheckCircleOutlined className="text-[#007a73]" />
                </div>
                <div className="text-lg font-black text-[#005f5a] mt-1">{formatVND(totalIncome)}</div>
                <div className="text-[11px] font-semibold text-[#007a73] mt-0.5">
                  {periodLocked ? '✓ Đã chốt lương tháng' : '⏳ Tạm tính kỳ hiện tại'}
                </div>
              </div>
            </div>
          )}

          {/* 2. Hướng dẫn 3 bước cực ngắn gọn */}
          <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-950">
            <span className="font-extrabold text-[#005f5a]">
              💡 3 bước hoàn thành Job:
            </span>
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span className="px-2 py-0.5 rounded bg-white border border-teal-200">
                ① Check-in đến sự kiện
              </span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded bg-white border border-teal-200">
                ② Check-in & trả thiết bị (nếu có mượn máy)
              </span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded bg-white border border-teal-200">
                ③ Check-out & Ấn Hoàn thành Job
              </span>
            </div>
          </div>

          {/* 3. Bảng Công Việc Duy Nhất (Gọn gàng, không lặp lại) */}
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
                    Công Việc & Lịch Chấm Công Của Tôi
                  </h3>
                  <div className="text-[11px] text-slate-500">
                    Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <ButtonGroup>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleStepPeriod(-1)}
                    title="Tháng trước"
                  >
                    <LeftOutlined style={{ fontSize: 11 }} />
                  </Button>
                  <ButtonGroupText className="bg-background px-1">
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
                  </ButtonGroupText>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleStepPeriod(1)}
                    title="Tháng sau"
                  >
                    <RightOutlined style={{ fontSize: 11 }} />
                  </Button>
                </ButtonGroup>

                <button
                  type="button"
                  onClick={() => loadPersonalData(selectedMonth, selectedYear)}
                  disabled={loadingPortal}
                  className="w-8 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer flex items-center justify-center"
                  title="Tải lại"
                >
                  <ReloadOutlined spin={loadingPortal} className="text-xs" />
                </button>

                <Input
                  placeholder="Tìm tên Job, địa điểm..."
                  prefix={<SearchOutlined className="text-slate-400 text-xs" />}
                  size="small"
                  allowClear
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  className="w-full sm:w-48"
                />
              </div>
            </div>

            {/* 3 Tab lọc đơn giản, dễ hiểu */}
            <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <Tabs
                value={jobFilter}
                onValueChange={(val) => setJobFilter(val as 'ALL' | 'OPEN_PROJECTS' | 'APPROVED')}
              >
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="ALL" className="text-xs font-semibold">
                    📋 Việc của tôi ({personalJobs.length})
                  </TabsTrigger>
                  <TabsTrigger value="OPEN_PROJECTS" className="text-xs font-semibold">
                    🟢 Nhận thêm việc mới ({openProjects.length})
                  </TabsTrigger>
                  <TabsTrigger value="APPROVED" className="text-xs font-semibold">
                    ✅ Đã hoàn thành ({approvedJobCount})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="p-4">
              {loadingPortal ? (
                <div className="py-12 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                    <Spinner className="size-6 text-[#007a73]" />
                    <span className="text-xs font-medium">Đang tải công việc...</span>
                  </div>
                </div>
              ) : jobFilter === 'OPEN_PROJECTS' ? (
                filteredOpenProjects.length > 0 ? (
                  <div className="space-y-3">
                    {filteredOpenProjects.map((proj) => {
                      const dObj = dayjs(proj.date);
                      const endD =
                        proj.endDate && proj.endDate !== proj.date ? dayjs(proj.endDate) : null;
                      const totalCrew = (proj.assignments || []).length;
                      const maxCrew = proj.maxParticipants;
                      const myRolesInProj = (proj.assignments || []).filter(
                        (a) => a.userId === currentUser?.id
                      );
                      const hasJoined = myRolesInProj.length > 0;

                      return (
                        <div key={proj.id} className="ep-job-item">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="ep-date-badge">
                                <span className="text-sm font-black text-slate-900 leading-none">
                                  {endD
                                    ? `${dObj.format('DD')}→${endD.format('DD')}`
                                    : dObj.format('DD')}
                                </span>
                                <span className="text-[10px] font-bold uppercase text-[#007a73] mt-1">
                                  T{dObj.format('MM')}
                                </span>
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-sm text-slate-900">
                                    {proj.title}
                                  </span>
                                  {(() => {
                                    const dept = proj.department || 'TECHNICAL';
                                    if (dept === 'LOGISTICS') {
                                      return (
                                        <Badge variant="gold" className="text-[10px] py-0 px-2 font-bold">
                                          📦 Hậu Cần
                                        </Badge>
                                      );
                                    }
                                    if (dept === 'CONTENT') {
                                      return (
                                        <Badge variant="purple" className="text-[10px] py-0 px-2 font-bold">
                                          ✍️ Biên Tập
                                        </Badge>
                                      );
                                    }
                                    if (dept === 'ALL') {
                                      return (
                                        <Badge variant="info" className="text-[10px] py-0 px-2 font-bold">
                                          🌐 Toàn Đội
                                        </Badge>
                                      );
                                    }
                                    return (
                                      <Badge variant="teal" className="text-[10px] py-0 px-2 font-bold">
                                        🛠️ Kỹ Thuật
                                      </Badge>
                                    );
                                  })()}
                                  <Badge variant="success" className="text-[11px] font-bold">
                                    Đã có {totalCrew}
                                    {maxCrew ? `/${maxCrew}` : ''} người
                                    {maxCrew ? ` (Còn ${maxCrew - totalCrew} chỗ)` : ''}
                                  </Badge>
                                  {hasJoined && (
                                    <Badge variant="teal" className="text-[11px] font-bold">
                                      ✓ Bạn đã tham gia
                                    </Badge>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(proj.location || 'Trường Đại học Giao thông Vận tải TP.HCM')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-[#007a73] hover:underline inline-flex items-center gap-1 text-slate-700"
                                    title="Xem vị trí đánh dấu trên Google Maps"
                                  >
                                    <span>📍</span>
                                    <span>{proj.location || 'Khuôn viên UTH'}</span>
                                  </a>
                                  {proj.shiftTime && <span>🕒 {proj.shiftTime}</span>}
                                  {proj.campaign?.name && (
                                    <span className="text-[#007a73] font-semibold">
                                      🎯 {proj.campaign.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {!periodLocked && (
                              <Button
                                size="sm"
                                variant={hasJoined ? "outline" : "outline"}
                                disabled={hasJoined}
                                icon={hasJoined ? <CheckCircleOutlined /> : <PlusOutlined />}
                                onClick={() => !hasJoined && openJoinModal(proj)}
                                style={hasJoined ? undefined : { backgroundColor: '#007a73', borderColor: '#005f5a' }}
                                className="text-xs font-semibold flex-shrink-0"
                              >
                                {hasJoined ? 'Đã tham gia' : 'Tham gia ngay'}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="ep-empty-box">
                    <div className="text-sm font-bold text-slate-800">
                      Hiện không có dự án mới nào đang mở đăng ký
                    </div>
                  </div>
                )
              ) : filteredPersonalJobs.length > 0 ? (
                <div className="space-y-3">
                  {filteredPersonalJobs.map((job) => {
                    const isApproved = job.status === 'APPROVED';
                    const effectiveEndDate = job.endDate || job.date;
                    const isPastJob = effectiveEndDate < todayStr;
                    const isToday = job.date <= todayStr && effectiveEndDate >= todayStr;
                    const dObj = dayjs(job.date);
                    const endD =
                      job.endDate && job.endDate !== job.date ? dayjs(job.endDate) : null;
                    const readiness = job.assignment
                      ? evaluateAssignmentCompletionReadiness(
                          job.assignment,
                          job.deviceAssignments || []
                        )
                      : null;
                    const myBorrowedForThisJob: DeviceAssignment[] = (
                      job.deviceAssignments || []
                    ).filter(
                      (da: DeviceAssignment) =>
                        da.operatorId === currentUser?.id && da.isActive !== false
                    );

                    return (
                      <div
                        key={job.assignmentId || `${job.jobId}-${job.role}`}
                        className={`ep-job-item ${
                          !isApproved && !isPastJob ? '!border-[#5eead4] !bg-[#f0fdfa]/25' : ''
                        }`}
                      >
                        {/* DÒNG 1: THÔNG TIN CHÍNH & CÁC NÚT PHỤ */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="ep-date-badge">
                              <span className="text-sm font-black text-slate-900 leading-none">
                                {endD
                                  ? `${dObj.format('DD')}→${endD.format('DD')}`
                                  : dObj.format('DD')}
                              </span>
                              <span className="text-[10px] font-bold uppercase text-[#007a73] mt-1">
                                T{dObj.format('MM')}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isApproved ? (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    ✅ ĐÃ HOÀN THÀNH
                                  </span>
                                ) : isPastJob ? (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                                    ⚪ ĐÃ QUA NGÀY
                                  </span>
                                ) : isToday ? (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-amber-500 text-white">
                                    🟠 LÀM HÔM NAY
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#007a73] text-white">
                                    🟢 SẮP TỚI
                                  </span>
                                )}

                                <span className="font-bold text-sm sm:text-base text-slate-900">
                                  {job.title}
                                </span>

                                {(() => {
                                  const dept = job.department || 'TECHNICAL';
                                  if (dept === 'LOGISTICS') {
                                    return (
                                      <Badge variant="gold" className="text-[10px] py-0 px-2 font-bold">
                                        📦 Hậu Cần
                                      </Badge>
                                    );
                                  }
                                  if (dept === 'CONTENT') {
                                    return (
                                      <Badge variant="purple" className="text-[10px] py-0 px-2 font-bold">
                                        ✍️ Biên Tập
                                      </Badge>
                                    );
                                  }
                                  if (dept === 'ALL') {
                                    return (
                                      <Badge variant="info" className="text-[10px] py-0 px-2 font-bold">
                                        🌐 Toàn Đội
                                      </Badge>
                                    );
                                  }
                                  return (
                                    <Badge variant="teal" className="text-[10px] py-0 px-2 font-bold">
                                      🛠️ Kỹ Thuật
                                    </Badge>
                                  );
                                })()}

                                <Badge variant="info" className="text-[11px] font-bold">
                                  🎯 Vai trò: {getRoleDisplayLabel(job.roleCode, job.roleTitle)}
                                </Badge>

                                {!isEmployee && isApproved && job.dailyPay > 0 && (
                                  <Badge variant="success" className="bg-emerald-600 text-white border-emerald-600 font-extrabold">
                                    +{formatVND(job.dailyPay)}
                                  </Badge>
                                )}

                                {checkUserUsesPersonalDevice(currentUser?.id || '', job.deviceAssignments || []) && (
                                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 shadow-xs">
                                    📷 Máy cá nhân (+15%)
                                  </span>
                                )}
                              </div>

                              {/* Dòng thông tin ngắn gọn: Địa điểm, Giờ, Drive, Người làm cùng */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1.5">
                                <a
                                   href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location || 'Trường Đại học Giao thông Vận tải TP.HCM')}`}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="hover:text-[#007a73] hover:underline inline-flex items-center gap-1 text-slate-700"
                                   title="Xem vị trí đánh dấu trên Google Maps"
                                 >
                                   <span>📍</span>
                                   <span>{job.location || 'Khuôn viên UTH'}</span>
                                 </a>
                                {job.shiftTime && <span>🕒 {job.shiftTime}</span>}
                                {endD && (
                                  <span>
                                    📅 {dObj.format('DD/MM/YYYY')} → {endD.format('DD/MM/YYYY')}
                                  </span>
                                )}
                                {job.driveFolderUrl && (
                                  <a
                                    href={job.driveFolderUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-[#007a73] hover:underline"
                                  >
                                    <FolderOpenOutlined /> Mở Drive dự án
                                  </a>
                                )}
                              </div>

                              {/* Danh sách người làm cùng gọn trên 1 dòng chip */}
                              {job.allAssignments && job.allAssignments.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                                    <TeamOutlined /> Ekip ({job.allAssignments.length} người):
                                  </span>
                                  {job.allAssignments.map((m: JobAssignment) => {
                                    const isMe = m.userId === currentUser?.id;
                                    const mName =
                                      m.user?.name || (isMe ? currentUser?.name : 'Thành viên');
                                    return (
                                      <span
                                        key={m.id}
                                        className={`text-[11px] px-2 py-0.5 rounded border ${
                                          isMe
                                            ? 'bg-teal-50 text-teal-900 border-teal-300 font-bold'
                                            : 'bg-slate-50 text-slate-700 border-slate-200'
                                        }`}
                                      >
                                        {mName}
                                        {isMe ? ' (Bạn)' : ''} · {m.roleTitle || getDeptLabel(m.role)}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* CÁC NÚT THAO TÁC PHỤ BÊN PHẢI: CHỌN THIẾT BỊ, NỘP BÀI, RỜI JOB */}
                          <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
                            {!isApproved && !isPastJob && !periodLocked && !isLogisticsRole(job.roleCode || job.role) && (
                              <Button variant="outline"
                                size="sm"
                                icon={<VideoCameraOutlined />}
                                onClick={() => {
                                  setSelectedJobForBorrow(job);
                                  formBorrowDevice.resetFields();
                                  setIsBorrowDeviceModalVisible(true);
                                }}
                                className="text-xs font-semibold !border-sky-300 !text-sky-700 !bg-sky-50"
                              >
                                + Chọn thiết bị
                              </Button>
                            )}

                            <Button variant="outline"
                              size="sm"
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
                              className="text-xs font-semibold"
                            >
                              Nộp sản phẩm
                            </Button>

                            {!isApproved && !isPastJob && !periodLocked && job.assignmentId && (
                              <Popconfirm
                                title="Hủy tham gia công việc này?"
                                onConfirm={() => handleSelfLeaveJob(job.assignmentId)}
                                okText="Rời Job"
                                cancelText="Giữ lại"
                              >
                                <Button variant="outline"
                                  size="sm"
                                  danger
                                  icon={<DeleteOutlined />}
                                  title="Rời khỏi Job"
                                  className="text-xs"
                                />
                              </Popconfirm>
                            )}
                          </div>
                        </div>

                        {/* DÒNG 2: THIẾT BỊ BẠN ĐÃ CHỌN MƯỢN TRONG JOB NÀY (NẾU CÓ) */}
                        {myBorrowedForThisJob.length > 0 && (
                          <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1.5">
                            <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                              <VideoCameraOutlined />
                              <span>
                                Thiết bị bạn mượn trong Job này ({myBorrowedForThisJob.length} máy):
                              </span>
                            </div>
                            {myBorrowedForThisJob.map((da) => (
                              <div
                                key={da.id}
                                className="flex flex-wrap items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-amber-200 text-xs"
                              >
                                <span className="font-bold text-slate-800">
                                  [{da.device?.code}] {da.device?.name}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {da.checkInProofUrl ? (
                                    <a
                                      href={da.checkInProofUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200"
                                    >
                                      ✓ Đã Check-in máy
                                    </a>
                                  ) : !periodLocked ? (
                                    <Button variant="outline"
                                      size="sm"
                                      icon={<CameraOutlined />}
                                      onClick={() =>
                                        openPortalCheckInOutModal('DEVICE_CHECKIN', {
                                          jobTitle: job.title,
                                          location: job.location,
                                          driveFolderUrl: job.driveFolderUrl,
                                          deviceAssignment: da,
                                        })
                                      }
                                      className="!text-[11px] !h-6 !border-sky-300 !text-sky-700 !bg-sky-50 font-semibold"
                                    >
                                      Check-in Nhận Máy
                                    </Button>
                                  ) : null}

                                  {da.status === 'RETURNED' && da.checkOutProofUrl ? (
                                    <a
                                      href={da.checkOutProofUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    >
                                      ✓ Đã trả máy
                                    </a>
                                  ) : !periodLocked ? (
                                    <Button
                                      size="sm"
                                      variant="default"
                                      icon={<RollbackOutlined />}
                                      onClick={() => {
                                        setSelectedDeviceAssignment(da);
                                        formReturn.resetFields();
                                        formReturn.setFieldsValue({
                                          deviceCondition: 'AVAILABLE',
                                          checkInProofUrl: da.checkInProofUrl || '',
                                          checkOutProofUrl: da.checkOutProofUrl || '',
                                        });
                                        setIsReturnModalVisible(true);
                                      }}
                                      style={{ backgroundColor: '#059669', borderColor: '#047857' }}
                                      className="!text-[11px] !h-6 font-semibold"
                                    >
                                      Check-out & Trả Máy
                                    </Button>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* DÒNG 3: THANH THAO TÁC 3 BƯỚC HOÀN THÀNH JOB (CHỈ HIỆN KHI CHƯA DUYỆT) */}
                        {!isApproved && !periodLocked && job.assignment && readiness && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Bước 1: Check-in sự kiện */}
                              {readiness.hasEventCheckIn ? (
                                <a
                                  href={job.assignment.checkInProofUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded bg-teal-50 text-[#007a73] border border-teal-200"
                                >
                                  ✓ ① Đã Check-in đến nơi
                                </a>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="default"
                                  icon={<AimOutlined />}
                                  onClick={() =>
                                    openPortalCheckInOutModal('EVENT_CHECKIN', {
                                      jobTitle: job.title,
                                      location: job.location,
                                      driveFolderUrl: job.driveFolderUrl,
                                      assignment: job.assignment,
                                    })
                                  }
                                  className="text-xs font-bold !bg-sky-600 hover:!bg-sky-700 !border-sky-600"
                                >
                                  ① Bấm Check-in Đến Sự Kiện
                                </Button>
                              )}

                              <span>→</span>

                              {/* Bước 2: Check-out sự kiện */}
                              {readiness.hasEventCheckOut ? (
                                <a
                                  href={job.assignment.checkOutProofUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                                >
                                  ✓ ② Đã Check-out xong việc
                                </a>
                              ) : (
                                <Button variant="outline"
                                  size="sm"
                                  disabled={!readiness.hasEventCheckIn}
                                  icon={<FlagOutlined />}
                                  onClick={() =>
                                    openPortalCheckInOutModal('EVENT_CHECKOUT', {
                                      jobTitle: job.title,
                                      location: job.location,
                                      driveFolderUrl: job.driveFolderUrl,
                                      assignment: job.assignment,
                                    })
                                  }
                                  className="text-xs font-bold"
                                >
                                  ② Bấm Check-out Xong Sự Kiện
                                </Button>
                              )}
                            </div>

                            {/* Bước 3: Ấn Hoàn Thành Job */}
                            <div className="flex items-center gap-2">
                              {readiness.canComplete ? (
                                <Button
                                  size="sm"
                                  variant="default"
                                  icon={<CheckCircleOutlined />}
                                  onClick={() => handlePortalCompleteJob(job)}
                                  className="text-xs font-bold !bg-emerald-600 hover:!bg-emerald-700 !border-emerald-600"
                                >
                                  ③ Ấn Hoàn Thành Job
                                </Button>
                              ) : (
                                <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded">
                                  👉 Cần làm tiếp: {readiness.missingReasons[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* DÒNG 4: SẢN PHẨM ĐÃ NỘP (NẾU CÓ) */}
                        {job.deliverables && job.deliverables.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-500">
                              Sản phẩm đã nộp ({job.deliverables.length}):
                            </span>
                            {job.deliverables.map((d: any) => (
                              <a
                                key={d.id}
                                href={d.driveUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold bg-[#e6f7f5] text-[#007a73] border border-[#80cbc4] rounded px-2 py-0.5 hover:underline"
                              >
                                <LinkOutlined /> {d.title}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="ep-empty-box">
                  <div className="w-11 h-11 rounded-xl bg-[#e6f7f5] border border-[#80cbc4] text-[#007a73] flex items-center justify-center mx-auto mb-2.5 text-lg">
                    <CalendarOutlined />
                  </div>
                  <div className="text-sm font-bold text-slate-800">
                    Bạn chưa có công việc nào trong Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                  </div>
                  {openProjects.length > 0 && (
                    <div className="mt-3">
                      <Button
                        size="sm"
                        variant="default"
                        icon={<PlusOutlined />}
                        onClick={() => setJobFilter('OPEN_PROJECTS')}
                        style={{ backgroundColor: '#007a73', borderColor: '#005f5a' }}
                      >
                        Xem & Nhận {openProjects.length} việc đang mở
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Đổi Mật Khẩu */}
      <Modal
        title="Đổi Mật Khẩu Tài Khoản"
        open={isPasswordModalVisible}
        onOk={handleChangePassword}
        onCancel={() => {
          setIsPasswordModalVisible(false);
          formPassword.resetFields();
        }}
        okText="Lưu Mật Khẩu Mới"
        cancelText="Hủy"
        width={440}
      >
        <Form form={formPassword} layout="vertical" className="mt-3">
          <Form.Item
            name="currentPassword"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
          >
            <Input.Password placeholder="Nhập mật khẩu hiện tại" />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự!' },
            ]}
          >
            <Input.Password placeholder="Nhập mật khẩu mới" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Nhập lại mật khẩu mới"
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
            <Input.Password placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Tự Chọn / Mượn Thiết Bị Cho Job */}
      <Modal
        title={`Chọn / Mượn Thiết Bị Tác Nghiệp: ${selectedJobForBorrow?.title || ''}`}
        open={isBorrowDeviceModalVisible}
        onOk={handleBorrowDevicesForJob}
        onCancel={() => {
          if (!isSubmittingBorrow) {
            setIsBorrowDeviceModalVisible(false);
          }
        }}
        confirmLoading={isSubmittingBorrow}
        okText="Xác Nhận Mượn Thiết Bị"
        cancelText="Hủy"
      >
        <Form form={formBorrowDevice} layout="vertical" className="mt-2">
          <Form.Item
            name="deviceIds"
            label="Chọn thiết bị sẵn sàng trong kho (Có thể chọn nhiều máy)"
            rules={[{ required: true, message: 'Vui lòng chọn ít nhất 1 thiết bị!' }]}
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn máy ảnh, ống kính, mic, gimbal..."
              options={allDevices.map((d) =>
                getDeviceOptionForDate(d, selectedJobForBorrow?.date)
              )}
            />
          </Form.Item>

          <Form.Item name="handoverNote" label="Ghi chú khi nhận máy (Tùy chọn)">
            <Input placeholder="VD: Đủ 2 pin, 1 thẻ nhớ 64GB..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Check-out & Trả Thiết Bị */}
      <Modal
        title={`📷 Check-out & Trả Thiết Bị: ${selectedDeviceAssignment?.device?.name}`}
        open={isReturnModalVisible}
        onOk={handleReturnDevice}
        onCancel={() => setIsReturnModalVisible(false)}
        okText="Xác Nhận Trả Máy"
        cancelText="Đóng"
      >
        <div className="mb-3 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
          Chụp ảnh thiết bị khi trả bằng ứng dụng <strong>Timemark</strong>, tải lên Google Drive và dán link vào bên dưới.
        </div>
        <Form form={formReturn} layout="vertical">
          {!selectedDeviceAssignment?.checkInProofUrl && (
            <Form.Item
              name="checkInProofUrl"
              label="Link ảnh Timemark lúc NHẬN thiết bị (Google Drive)"
              rules={[
                {
                  required: true,
                  message: 'Vui lòng dán link ảnh Timemark lúc nhận thiết bị!',
                },
              ]}
            >
              <Input
                prefix={<LinkOutlined className="text-slate-400" />}
                placeholder="https://drive.google.com/..."
              />
            </Form.Item>
          )}

          <Form.Item
            name="checkOutProofUrl"
            label="Link ảnh Timemark lúc TRẢ thiết bị (Google Drive)"
            rules={[
              {
                required: true,
                message: 'Vui lòng dán link ảnh Timemark lúc trả thiết bị!',
              },
            ]}
          >
            <Input
              prefix={<LinkOutlined className="text-slate-400" />}
              placeholder="https://drive.google.com/..."
            />
          </Form.Item>

          <Form.Item
            name="deviceCondition"
            label="Tình trạng thiết bị khi trả"
            initialValue="AVAILABLE"
          >
            <Select
              options={[
                { value: 'AVAILABLE', label: '✅ Hoạt động tốt, đầy đủ phụ kiện' },
                { value: 'MAINTENANCE', label: '⚠️ Có sự cố / cần bảo trì' },
              ]}
            />
          </Form.Item>

          <Form.Item name="returnNote" label="Ghi chú thêm (Tùy chọn)">
            <Input placeholder="Ghi chú pin, sạc, thẻ nhớ..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Cập Nhật Hồ Sơ & Ngân Hàng */}
      <Modal
        title="Cập Nhật Hồ Sơ & Tài Khoản Ngân Hàng"
        open={isBankEditModalVisible}
        onOk={handleUpdateBankInfo}
        onCancel={() => setIsBankEditModalVisible(false)}
        okText="Lưu Thay Đổi"
        cancelText="Hủy"
        width={640}
      >
        <div className="space-y-4">
          <div className="border-b border-slate-200 pb-3 flex items-center gap-4">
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
                  width={68}
                  height={68}
                  className="rounded-xl border border-slate-300 object-cover"
                />
                <Button
                  variant="link"
                  size="sm"
                  danger
                  onClick={() => setAvatarUrl('')}
                  className="px-0"
                >
                  Xóa ảnh đại diện
                </Button>
              </div>
            )}
          </div>

          <Form form={formBank} layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <Form.Item
                name="name"
                label="Họ và Tên"
                className="mb-3"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="phone"
                label="Số Điện Thoại"
                className="mb-3"
                rules={[{ required: true, message: 'Vui lòng nhập số điện thoại!' }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="bankName"
                label="Ngân Hàng"
                className="mb-3"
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
                className="mb-3"
                rules={[{ required: true, message: 'Vui lòng nhập số tài khoản!' }]}
              >
                <Input className="font-mono" placeholder="VD: 0123456789" />
              </Form.Item>

              <Form.Item
                name="bankHolder"
                label="Tên Chủ Tài Khoản (IN HOA)"
                className="mb-3 sm:col-span-2"
                rules={[{ required: true, message: 'Vui lòng nhập tên chủ tài khoản!' }]}
              >
                <Input
                  className="uppercase font-mono"
                  onChange={(e) =>
                    formBank.setFieldsValue({ bankHolder: e.target.value.toUpperCase() })
                  }
                />
              </Form.Item>
            </div>

            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-800 text-xs">
                  Ảnh Mã QR Nhận Lương (VietQR)
                </div>
                <div className="text-xs text-slate-500">
                  Tải ảnh QR ngân hàng để chuyển khoản nhanh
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
                      width={60}
                      height={60}
                      className="rounded border border-slate-300 object-contain bg-white p-1"
                    />
                    <Button
                      variant="link"
                      size="sm"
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

      {/* Modal Nộp Sản Phẩm */}
      <Modal
        title={`Nộp Sản Phẩm Media: ${selectedJobForDeliverable?.title}`}
        open={isDeliverableModalVisible}
        onOk={handleSubmitDeliverable}
        onCancel={() => {
          if (!isSubmittingDeliverable) {
            setIsDeliverableModalVisible(false);
          }
        }}
        confirmLoading={isSubmittingDeliverable}
        okText={isSubmittingDeliverable ? 'Đang gửi...' : 'Gửi Sản Phẩm'}
        cancelText="Hủy"
        width={520}
      >
        <Form form={formDeliverable} layout="vertical" className="mt-3">
          <Form.Item
            name="title"
            label="Tên sản phẩm bàn giao"
            rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm!' }]}
          >
            <Input placeholder="VD: Video Highlight TikTok, Bộ ảnh sự kiện..." />
          </Form.Item>

          <Form.Item
            name="driveUrl"
            label="Link lưu trữ Google Drive"
            rules={[
              { required: true, message: 'Vui lòng dán link Google Drive!' },
              {
                validator: (_, value) => {
                  if (!value || /^https?:\/\//i.test(value.trim())) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Link phải bắt đầu bằng http:// hoặc https://'));
                },
              },
            ]}
          >
            <Input
              prefix={<LinkOutlined className="text-slate-400" />}
              placeholder="https://drive.google.com/..."
            />
          </Form.Item>

          <Form.Item name="status" label="Trạng thái sản phẩm" initialValue="RAW">
            <Select
              options={[
                { value: 'RAW', label: '📁 File gốc (RAW)' },
                { value: 'EDITING', label: '🎬 Đang dựng' },
                { value: 'APPROVED', label: '✅ Đã hoàn thiện' },
                { value: 'PUBLISHED', label: '🌐 Đã đăng bài' },
              ]}
            />
          </Form.Item>

          <Form.Item name="publishedUrl" label="Link bài đăng thực tế (nếu có)">
            <Input
              prefix={<GlobalOutlined className="text-slate-400" />}
              placeholder="https://www.tiktok.com/@uthtv/..."
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Nhân Viên Tự Tham Gia Dự Án (Có chọn thiết bị luôn) */}
      <Modal
        title={`Tham Gia Công Việc: ${selectedJobForJoin?.title || ''}`}
        open={isJoinModalVisible}
        onOk={handleSelfJoinJob}
        onCancel={() => {
          if (isSubmittingJoin) return;
          setIsJoinModalVisible(false);
        }}
        confirmLoading={isSubmittingJoin}
        okButtonProps={{
          disabled: isSubmittingJoin,
          className: '!bg-emerald-600 hover:!bg-emerald-700 !border-emerald-600',
        }}
        okText="Xác Nhận Tham Gia"
        cancelText="Hủy"
      >
        <div className="mb-3 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
          <div className="text-xs text-slate-700">
            <span>Nhân sự đăng ký: </span>
            <strong className="text-slate-900 font-bold">👤 {currentUser?.name}</strong>
            {currentUser?.email ? (
              <span className="text-slate-500"> ({currentUser.email})</span>
            ) : null}
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 flex-shrink-0">
            Tự đăng ký (Không nhập hộ)
          </span>
        </div>

        <Form form={formJoin} layout="vertical" className="mt-2">
          <Form.Item name="role" hidden>
            <Input />
          </Form.Item>

          <Form.Item name="roleTitle" label="Vị trí / Nhiệm vụ cụ thể">
            <Input placeholder="VD: Quay phim, Dựng clip, Thiết kế ấn phẩm, MC dẫn talkshow... (Tùy chọn)" />
          </Form.Item>

          <Form.Item noStyle shouldUpdate={(prev, cur) => prev.role !== cur.role}>
            {({ getFieldValue }) => {
              const currentRole = getFieldValue('role');
              if (isLogisticsRole(currentRole)) {
                return (
                  <div className="mb-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                    <span className="text-base">📦</span>
                    <span>
                      <strong>Khối Hậu cần / Sản xuất:</strong> Không cần chọn thiết bị máy móc.
                    </span>
                  </div>
                );
              }
              return (
                <Form.Item
                  name="deviceIds"
                  label="Chọn thiết bị Media cần mượn cho Job này (Tùy chọn)"
                >
                  <Select
                    mode="multiple"
                    allowClear
                    placeholder="Chọn máy ảnh, ống kính, mic, gimbal sẵn sàng trong kho..."
                    options={allDevices.map((d) =>
                      getDeviceOptionForDate(d, selectedJobForJoin?.date)
                    )}
                  />
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú (Tùy chọn)">
            <Input placeholder="Ghi chú thêm..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Check-in / Check-out Sự Kiện & Nhận Thiết Bị */}
      <Modal
        title={
          checkInOutModal.mode === 'EVENT_CHECKIN'
            ? `📍 Check-in Đến Sự Kiện: ${checkInOutModal.jobTitle || ''}`
            : checkInOutModal.mode === 'EVENT_CHECKOUT'
            ? `🏁 Check-out Xong Sự Kiện: ${checkInOutModal.jobTitle || ''}`
            : `📷 Check-in Nhận Thiết Bị: ${checkInOutModal.deviceAssignment?.device?.name || ''}`
        }
        open={checkInOutModal.open}
        onOk={handlePortalCheckInOut}
        onCancel={() => {
          if (isSubmittingCheckInOut) return;
          setCheckInOutModal((prev) => ({ ...prev, open: false }));
        }}
        confirmLoading={isSubmittingCheckInOut}
        okText="Xác Nhận"
        cancelText="Hủy"
      >
        <div className="mb-3 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 space-y-1">
          <div>
            Chụp ảnh bằng ứng dụng <strong>Timemark</strong>, tải lên Google Drive và dán link vào ô bên dưới.
          </div>
          {checkInOutModal.driveFolderUrl && (
            <div className="pt-1">
              <a
                href={checkInOutModal.driveFolderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#007a73] hover:underline"
              >
                <FolderOpenOutlined /> Mở thư mục Google Drive của Job
              </a>
            </div>
          )}
        </div>

        <Form form={formCheckInOut} layout="vertical">
          <Form.Item
            name="proofUrl"
            label="Link ảnh Timemark trên Google Drive"
            rules={[
              {
                required: true,
                message: 'Vui lòng dán link ảnh Timemark trên Google Drive!',
              },
            ]}
          >
            <Input
              prefix={<LinkOutlined className="text-slate-400" />}
              placeholder="https://drive.google.com/..."
            />
          </Form.Item>

          {(checkInOutModal.mode === 'EVENT_CHECKIN' ||
            checkInOutModal.mode === 'EVENT_CHECKOUT') && (
            <Form.Item
              name="location"
              label={
                <div className="flex items-center justify-between w-full gap-2">
                  <span>Vị trí hiện tại / Tọa độ GPS</span>
                  <Button
                    variant="link"
                    size="sm"
                    loading={isFetchingGps}
                    icon={<AimOutlined />}
                    onClick={() => fetchPortalGpsLocation(formCheckInOut, checkInOutModal.location)}
                    className="!p-0 !h-auto text-xs"
                  >
                    Lấy lại GPS
                  </Button>
                </div>
              }
              rules={[
                {
                  required: true,
                  message: 'Vui lòng xác nhận vị trí!',
                },
              ]}
            >
              <Input
                prefix={<EnvironmentOutlined className="text-teal-600" />}
                placeholder="VD: Hội trường A UTH..."
              />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
};
