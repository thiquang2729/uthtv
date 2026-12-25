import { ProofUploadField } from '../components/proof/ProofUploadField';
import { ProofPreviewModal } from '../components/proof/ProofPreviewModal';
import React, { useState, useEffect, useRef } from 'react';
import { getInitials } from '@/lib/utils';
import { validateEventCheckInTime, validateDeviceCheckOutDate } from '../../utils/checkInValidation';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { SelectField } from '@/components/ui/select-field';
import { MonthPicker } from '@/components/ui/date-picker';
import { Form } from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ImagePreview } from '@/components/ui/image-preview';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
import {
  CheckCircle2,
  Video,
  Calendar,
  Undo2,
  Landmark,
  Pencil,
  QrCode,
  Upload as UploadIcon,
  CloudUpload,
  Link2,
  Globe,
  Copy,
  Zap,
  Gift,
  Wallet,
  MapPin,
  FolderOpen,
  Plus,
  Trash2,
  Users,
  Crosshair,
  Camera,
  Flag,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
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
  isJobPastDate,
  isAssignmentCompleted,
  isUserLockedInJob,
} from '../../controllers';
import { useCatalogs } from '../../hooks';
import { parseUserDepartments, userHasDepartment, formatUserDepartmentsLabel } from '../../controllers';
import { VIETNAM_BANKS } from '../../constants/banks';
import { extractZaloPhone, isValidZaloUrl, normalizeZaloUrl } from '../../utils/zaloLink';
import { getGoogleMapsUrl, formatLocationDisplay } from '../../utils/locationHelper';
import { ZaloPhoneField } from '../components/ZaloPhoneField';
import './EmployeePortal.css';

interface PortalPasswordInputProps {
  id?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  'aria-invalid'?: boolean;
}

const PortalPasswordInput: React.FC<PortalPasswordInputProps> = ({
  id,
  value = '',
  onChange,
  placeholder,
  'aria-invalid': ariaInvalid,
}) => {
  const [visible, setVisible] = useState(false);
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={ariaInvalid}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        >
          {visible ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
};

interface PortalPrefixInputProps {
  id?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  prefixIcon: React.ReactNode;
  'aria-invalid'?: boolean;
}

const PortalPrefixInput: React.FC<PortalPrefixInputProps> = ({
  id,
  value = '',
  onChange,
  placeholder,
  prefixIcon,
  'aria-invalid': ariaInvalid,
}) => (
  <InputGroup>
    <InputGroupAddon align="inline-start">{prefixIcon}</InputGroupAddon>
    <InputGroupInput
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      aria-invalid={ariaInvalid}
    />
  </InputGroup>
);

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

  const isEmployee = currentUser?.role === 'EMPLOYEE';
  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  const [selectedMonth, setSelectedMonth] = useState<number>(
    matrixData?.month || new Date().getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    matrixData?.year || new Date().getFullYear()
  );
  const [localMatrix, setLocalMatrix] = useState<MatrixResponse | null>(matrixData);
  const [personalPayroll, setPersonalPayroll] = useState<{
    fixedSalary: number | null;
    totalDirectPayout: number;
    directPayouts: Array<{ id: string; amount: number; reason: string; date: string }>;
    isLocked: boolean;
  } | null>(null);
  const [isPeriodLockedRpc, setIsPeriodLockedRpc] = useState<boolean>(false);
  const [loadingPortal, setLoadingPortal] = useState<boolean>(false);

  const [allMonthJobs, setAllMonthJobs] = useState<Job[]>([]);
  const [allDevices, setAllDevices] = useState<Device[]>([]);
  const [personalJobs, setPersonalJobs] = useState<any[]>([]);
  const [personalDevices, setPersonalDevices] = useState<any[]>([]);
  const [jobFilter, setJobFilter] = useState<'ALL' | 'OPEN_PROJECTS' | 'APPROVED'>('ALL');
  const [jobSearch, setJobSearch] = useState<string>('');
  const [portalDeptFilter, setPortalDeptFilter] = useState<string>('ALL');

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
  const isSubmittingProfileRef = useRef(false);
  const [isSubmittingProfile, setIsSubmittingProfile] = useState(false);
  const isChangingPasswordRef = useRef(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const isSubmittingReturnRef = useRef(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  const [selectedJobForDeliverable, setSelectedJobForDeliverable] = useState<any | null>(null);
  const [selectedJobForJoin, setSelectedJobForJoin] = useState<Job | null>(null);
  const [selectedJobForBorrow, setSelectedJobForBorrow] = useState<any | null>(null);
  const [selectedDeviceAssignment, setSelectedDeviceAssignment] = useState<any | null>(null);
  const [selectedJobForReturn, setSelectedJobForReturn] = useState<any | null>(null);

  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');
  const [qrCleared, setQrCleared] = useState<boolean>(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string>('');
  const [avatarCleared, setAvatarCleared] = useState<boolean>(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  const [formReturn] = Form.useForm();
  const [formBank] = Form.useForm();
  const [formPassword] = Form.useForm();
  const [formDeliverable] = Form.useForm();
  const [formJoin] = Form.useForm();
  const [formBorrowDevice] = Form.useForm();
  const [formCheckInOut] = Form.useForm();

  const [proofPreviewState, setProofPreviewState] = useState<{
    open: boolean;
    url?: string | null;
    title?: string;
    operatorName?: string;
    deviceName?: string;
    timestamp?: string | null;
    location?: string | null;
    type?: string;
    canManageProof?: boolean;
    onEditProof?: () => void;
    onDeleteProof?: () => void;
  }>({ open: false });

  const openProofPreviewModal = (params: {
    url?: string | null;
    title?: string;
    operatorName?: string;
    deviceName?: string;
    timestamp?: string | null;
    location?: string | null;
    type?: string;
    canManageProof?: boolean;
    onEditProof?: () => void;
    onDeleteProof?: () => void;
  }) => {
    setProofPreviewState({
      open: true,
      ...params,
    });
  };

  const [checkInOutModal, setCheckInOutModal] = useState<{
    open: boolean;
    mode: 'EVENT_CHECKIN' | 'EVENT_CHECKOUT' | 'DEVICE_CHECKIN';
    jobTitle?: string;
    location?: string;
    driveFolderUrl?: string;
    date?: string;
    shiftTime?: string;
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
      const [jobs, assignments, devicesList, personalSummary] = await Promise.all([
        jobsApi.getJobs({ month: m, year: y }).catch(() => []),
        devicesApi.getAssignments().catch(() => []),
        devicesApi.getAll().catch(() => []),
        payrollApi.getPersonalPayrollSummary(currentUser.id, m, y).catch(() => null),
        jobLevelsApi.getJobLevels().catch(() => []),
      ]);

      setLocalMatrix(null);
      setPersonalPayroll(
        personalSummary
          ? {
              fixedSalary: personalSummary.fixedSalary,
              totalDirectPayout: personalSummary.totalDirectPayout,
              directPayouts: personalSummary.directPayouts,
              isLocked: personalSummary.isLocked,
            }
          : null
      );
      setIsPeriodLockedRpc(Boolean(personalSummary?.isLocked));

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

  const readFileAsDataUrl = (file: File, onLoaded: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onLoaded(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const openEditProfileModal = () => {
    if (!currentUser) return;
    formBank.setFieldsValue({
      name: currentUser.name,
      phone: currentUser.phone,
      zaloUrl: extractZaloPhone(currentUser.zaloUrl),
      bankName: currentUser.bankName,
      bankNumber: currentUser.bankNumber,
      bankHolder: currentUser.bankHolder || currentUser.name?.toUpperCase(),
    });
    setQrCodeUrl(currentUser.bankQRCode || '');
    setAvatarUrl(currentUser.avatarUrl || '');
    setQrFile(null);
    setQrPreviewUrl('');
    setQrCleared(false);
    setAvatarFile(null);
    setAvatarPreviewUrl('');
    setAvatarCleared(false);
    if (avatarFileInputRef.current) avatarFileInputRef.current.value = '';
    if (qrFileInputRef.current) qrFileInputRef.current.value = '';
    setIsBankEditModalVisible(true);
  };

  const closeEditProfileModal = () => {
    setIsBankEditModalVisible(false);
    setQrCodeUrl(currentUser?.bankQRCode || '');
    setAvatarUrl(currentUser?.avatarUrl || '');
    setQrFile(null);
    setQrPreviewUrl('');
    setQrCleared(false);
    setAvatarFile(null);
    setAvatarPreviewUrl('');
    setAvatarCleared(false);
  };

  const openJoinModal = (job: Job) => {
    if (!currentUser) return;
    if (job.status === 'COMPLETED') {
      toast.warning('Dự án này đã được xác nhận Xong Job, không thể đăng ký tham gia nữa!');
      return;
    }
    if (isJobPastDate(job)) {
      toast.warning('Dự án này đã qua ngày thực hiện, không thể đăng ký tham gia nữa!');
      return;
    }
    if ((job.assignments || []).some((a) => a.userId === currentUser.id && a.status !== 'REJECTED')) {
      toast.warning('Bạn đã tham gia dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.');
      return;
    }
    const jobDept = job.department || 'TECHNICAL';
    if (!isLeadOrAdmin && jobDept !== 'ALL' && !userHasDepartment(currentUser.department, jobDept)) {
      const deptName =
        jobDept === 'LOGISTICS'
          ? 'Ban Hậu Cần'
          : jobDept === 'CONTENT'
          ? 'Ban Biên Tập'
          : 'Ban Kỹ Thuật';
      toast.warning(`Dự án này chỉ dành cho nhân sự thuộc ${deptName}! Bạn đang thuộc ${formatUserDepartmentsLabel(currentUser.department)}.`);
      return;
    }
    const userDepts = parseUserDepartments(currentUser.department);
    const preferredRole =
      jobDept !== 'ALL' && (isLeadOrAdmin || userDepts.includes(jobDept))
        ? jobDept
        : userDepts.find((d) => d !== 'ALL') || 'TECHNICAL';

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
    if (selectedJobForJoin.status === 'COMPLETED') {
      toast.warning('Dự án này đã được xác nhận Xong Job, không thể đăng ký tham gia nữa!');
      return;
    }
    if (isJobPastDate(selectedJobForJoin)) {
      toast.warning('Dự án này đã qua ngày thực hiện, không thể đăng ký tham gia nữa!');
      return;
    }
    try {
      const values = await formJoin.validateFields();
      isSubmittingJoinRef.current = true;
      setIsSubmittingJoin(true);

      const activeAssignments = (selectedJobForJoin.assignments || []).filter(
        (a) => a.status !== 'REJECTED'
      );
      const currentCrewCount = activeAssignments.length;
      if (selectedJobForJoin.maxParticipants && currentCrewCount >= selectedJobForJoin.maxParticipants) {
        toast.warning(
          `Dự án này đã đủ số lượng người tham gia (${currentCrewCount}/${selectedJobForJoin.maxParticipants} người)!`
        );
        return;
      }

      const userDepts = parseUserDepartments(currentUser.department);
      const jobDept = selectedJobForJoin.department || 'TECHNICAL';
      const matchedRole =
        jobDept !== 'ALL' && (isLeadOrAdmin || userDepts.includes(jobDept))
          ? jobDept
          : userDepts.find((d) => d !== 'ALL') || 'TECHNICAL';
      const parsedChosenRole = values.role ? parseUserDepartments(values.role).find((d) => d !== 'ALL') : undefined;
      const assignedRole = parsedChosenRole || matchedRole;

      const alreadyInJob = activeAssignments.some(
        (a) => a.userId === currentUser.id
      );
      if (alreadyInJob) {
        toast.warning('Bạn đã có tên trong Ekip của dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.');
        return;
      }

      const isLogistics = assignedRole === 'LOGISTICS' || isLogisticsRole(assignedRole) || isLogisticsRole(values.roleTitle);
      const rawDeviceIds = values.deviceIds
        ? Array.isArray(values.deviceIds)
          ? values.deviceIds.filter(Boolean)
          : [values.deviceIds].filter(Boolean)
        : [];
      const selectedDeviceIds: string[] = !isLogistics ? rawDeviceIds : [];

      if (selectedDeviceIds.length > 1) {
        toast.warning('Mỗi người chỉ được cầm 1 thiết bị!');
        return;
      }
      const hasPersonalDevice = !isLogistics && allDevices.some(
        (d) => selectedDeviceIds.includes(d.id) && d.ownership === 'PERSONAL'
      );
      const basePay = jobLevelsApi.getRateForLevelSync(
        selectedJobForJoin.level,
        selectedJobForJoin.department,
        assignedRole
      );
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
    const isCompleted =
      selectedJobForBorrow.jobStatus === 'COMPLETED' ||
      selectedJobForBorrow.status === 'APPROVED' ||
      selectedJobForBorrow.status === 'COMPLETED' ||
      isAssignmentCompleted(selectedJobForBorrow.assignment) ||
      Boolean(selectedJobForBorrow.assignment?.completedAt) ||
      isUserLockedInJob(selectedJobForBorrow.allAssignments, currentUser.id);

    if (isCompleted) {
      toast.warning('Bạn đã hoàn thành công việc trong Job này nên không thể mượn thêm thiết bị!');
      return;
    }

    if (isLogisticsRole(selectedJobForBorrow.roleCode || selectedJobForBorrow.role)) {
      toast.warning('Bạn đang tham gia vai trò Hậu cần nên không cần mượn thiết bị máy móc!');
      return;
    }
    try {
      const alreadyHoldingDev = (selectedJobForBorrow.deviceAssignments || []).find(
        (da: any) =>
          da.operatorId === currentUser.id &&
          da.isActive !== false &&
          da.status === 'BORROWED'
      );
      if (alreadyHoldingDev) {
        const isHoldingMedia =
          alreadyHoldingDev.ownershipType !== 'PERSONAL' &&
          alreadyHoldingDev.device?.ownership !== 'PERSONAL';
        toast.warning(
          isHoldingMedia
            ? `Bạn đã chọn máy Media UTH ("${alreadyHoldingDev.device?.name || 'máy'}") cho Job này rồi, không thể chọn thêm máy cá nhân!`
            : `Bạn đã đăng ký máy cá nhân ("${alreadyHoldingDev.device?.name || 'máy'}") cho Job này rồi, không thể chọn thêm máy Media UTH!`
        );
        return;
      }

      const values = await formBorrowDevice.validateFields();
      isSubmittingBorrowRef.current = true;
      setIsSubmittingBorrow(true);

      const isPersonal = values.ownershipType === 'PERSONAL';
      let deviceIds: string[] = Array.isArray(values.deviceIds)
        ? values.deviceIds.filter(Boolean)
        : values.deviceIds
          ? [values.deviceIds]
          : [];

      if (
        isPersonal &&
        values.customPersonalDevice?.trim() &&
        deviceIds.length > 0
      ) {
        toast.warning(
          'Mỗi người chỉ được cầm 1 thiết bị! Vui lòng chỉ nhập tên máy mới HOẶC chọn máy có sẵn trong danh sách.'
        );
        isSubmittingBorrowRef.current = false;
        setIsSubmittingBorrow(false);
        return;
      }

      if (isPersonal && values.customPersonalDevice?.trim()) {
        const customName = values.customPersonalDevice.trim();
        const personalCategory = values.personalDeviceCategory || 'CAMERA';
        const personalAccessories = values.personalDeviceAccessories?.trim() || '';
        let existingPersonalDev = allDevices.find(
          (d) =>
            d.ownership === 'PERSONAL' &&
            d.name.toLowerCase() === customName.toLowerCase() &&
            (!d.ownerId || d.ownerId === currentUser.id),
        );
        if (!existingPersonalDev) {
          existingPersonalDev = await devicesApi.create({
            name: customName,
            category: personalCategory,
            specs: personalAccessories || undefined,
            ownership: 'PERSONAL',
            ownerId: currentUser.id,
            ownerName: currentUser.name || 'Cá nhân',
            status: 'IN_USE',
            notes: `Thiết bị cá nhân do thành viên tự mang tác nghiệp${personalAccessories ? ` (Phụ kiện: ${personalAccessories})` : ''}`,
          });
        }
        if (existingPersonalDev && !deviceIds.includes(existingPersonalDev.id)) {
          deviceIds.push(existingPersonalDev.id);
        }
      }

      if (deviceIds.length > 1) {
        toast.warning('Mỗi người chỉ được cầm 1 thiết bị!');
        isSubmittingBorrowRef.current = false;
        setIsSubmittingBorrow(false);
        return;
      }

      if (deviceIds.length === 0) {
        toast.warning(
          isPersonal
            ? 'Vui lòng nhập tên thiết bị cá nhân mang theo hoặc chọn thiết bị cá nhân có sẵn!'
            : 'Vui lòng chọn ít nhất 1 thiết bị từ kho Media UTH!',
        );
        isSubmittingBorrowRef.current = false;
        setIsSubmittingBorrow(false);
        return;
      }

      const categoryLabels: Record<string, string> = {
        CAMERA: 'Máy ảnh / Camera',
        LENS: 'Ống kính / Lens',
        GIMBAL: 'Gimbal / Chống rung',
        AUDIO: 'Micro / Thu âm',
        LIGHT: 'Đèn quay phim',
        DRONE: 'Flycam / Drone',
        ACCESSORY: 'Phụ kiện',
        OTHER_TECH: 'Thiết bị công nghệ khác',
      };
      const catLabel = categoryLabels[values.personalDeviceCategory] || 'Thiết bị cá nhân';
      const personalDetailNote = isPersonal && values.customPersonalDevice
        ? `Thiết bị cá nhân: ${values.customPersonalDevice.trim()} [${catLabel}]${values.personalDeviceAccessories?.trim() ? ` · Phụ kiện: ${values.personalDeviceAccessories.trim()}` : ''}`
        : undefined;

      for (const devId of deviceIds) {
        const devItem = allDevices.find((d) => d.id === devId);
        const itemOwnership = isPersonal || devItem?.ownership === 'PERSONAL' ? 'PERSONAL' : 'UTH_MEDIA';
        await devicesApi.assignDevice({
          jobId: selectedJobForBorrow.jobId,
          deviceId: devId,
          operatorId: currentUser.id,
          borrowDate: selectedJobForBorrow.date,
          shiftTime: selectedJobForBorrow.shiftTime,
          handoverNote: values.handoverNote || personalDetailNote,
          ownershipType: itemOwnership,
        });
      }

      // Tự động cộng 15% thù lao nếu sử dụng thiết bị cá nhân
      // (Employee được trigger DB tự động cập nhật; chỉ Admin/Lead cập nhật trực tiếp từ client)
      if (!isEmployee && selectedJobForBorrow.assignmentId) {
        const basePay = jobLevelsApi.getRateForLevelSync(
          selectedJobForBorrow.level,
          selectedJobForBorrow.department,
          selectedJobForBorrow.roleCode
        );
        if (isPersonal) {
          const boosted = calculateJobPayWithDeviceAllowance(basePay, true);
          await jobsApi.updateAssignment(selectedJobForBorrow.assignmentId, { dailyPay: boosted });
        } else {
          await jobsApi.updateAssignment(selectedJobForBorrow.assignmentId, { dailyPay: basePay });
        }
      }

      toast.success(
        isPersonal
          ? 'Đã chọn sử dụng thiết bị cá nhân cho Job thành công!'
          : 'Đã chọn mượn thiết bị từ kho Media UTH thành công! Hãy nhớ Check-in Timemark khi nhận máy.'
      );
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
      const targetJob = personalJobs.find((j) => j.assignmentId === assignmentId);
      const activeBorrowedOnJob = (targetJob?.deviceAssignments || []).some(
        (da: any) =>
          da.operatorId === currentUser?.id &&
          da.isActive !== false &&
          da.status === 'BORROWED'
      );
      if (activeBorrowedOnJob) {
        toast.warning('Bạn đang cầm thiết bị cho dự án này! Vui lòng gỡ hoặc trả thiết bị trước khi rời Job.');
        return;
      }
      await jobsApi.removeAssignment(assignmentId, { selfLeave: true });
      toast.success('Đã hủy tham gia dự án!');
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      toast.error(err?.message || 'Hủy tham gia thất bại!');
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
      date?: string;
      shiftTime?: string;
      assignment?: JobAssignment;
      deviceAssignment?: DeviceAssignment;
    }
  ) => {
    if (mode === 'EVENT_CHECKIN') {
      const timeCheck = validateEventCheckInTime(params.date, params.shiftTime);
      if (!timeCheck.arrived) {
        toast.warning(
          timeCheck.errorMessage || 'Chưa đến thời gian diễn ra sự kiện!'
        );
        return;
      }
    }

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
        const timeCheck = validateEventCheckInTime(
          checkInOutModal.date,
          checkInOutModal.shiftTime
        );
        if (!timeCheck.arrived) {
          toast.warning(
            timeCheck.errorMessage || 'Chưa đến thời gian diễn ra sự kiện!'
          );
          setIsSubmittingCheckInOut(false);
          return;
        }
        const isUpdate = Boolean(assignment.checkInProofUrl);
        await jobsApi.checkInAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success(
          isUpdate
            ? 'Đã cập nhật ảnh Check-in sự kiện mới!'
            : 'Đã Check-in có mặt tại sự kiện!'
        );
      } else if (mode === 'EVENT_CHECKOUT' && assignment) {
        const isUpdate = Boolean(assignment.checkOutProofUrl);
        await jobsApi.checkOutAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success(
          isUpdate
            ? 'Đã cập nhật ảnh Check-out sự kiện mới!'
            : 'Đã Check-out kết thúc sự kiện!'
        );
      } else if (mode === 'DEVICE_CHECKIN' && deviceAssignment) {
        const isUpdate = Boolean(deviceAssignment.checkInProofUrl);
        await devicesApi.checkInDevice(deviceAssignment.id, {
          proofUrl: values.proofUrl,
        });
        toast.success(
          isUpdate
            ? `Đã cập nhật ảnh nhận thiết bị "${deviceAssignment.device?.name}"!`
            : `Đã Check-in nhận thiết bị "${deviceAssignment.device?.name}"!`
        );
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

  const handlePortalDeleteProof = async (
    type: string,
    target: { assignment?: JobAssignment; deviceAssignment?: DeviceAssignment }
  ) => {
    try {
      if (type === 'EVENT_CHECKIN' && target.assignment) {
        await jobsApi.clearAssignmentProof(target.assignment.id, 'CHECKIN');
        toast.success('Đã xóa ảnh Check-in sự kiện! Bạn có thể nộp lại ảnh mới.');
      } else if (type === 'EVENT_CHECKOUT' && target.assignment) {
        await jobsApi.clearAssignmentProof(target.assignment.id, 'CHECKOUT');
        toast.success('Đã xóa ảnh Check-out sự kiện! Bạn có thể nộp lại ảnh mới.');
      } else if (type === 'DEVICE_CHECKIN' && target.deviceAssignment) {
        await devicesApi.clearDeviceAssignmentProof(target.deviceAssignment.id, 'CHECKIN');
        toast.success(`Đã xóa ảnh nhận máy "${target.deviceAssignment.device?.name || 'thiết bị'}"! Bạn có thể nộp lại ảnh mới.`);
      }
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      toast.error(err?.message || 'Xóa ảnh minh chứng thất bại!');
    }
  };

  const handlePortalUnassignDevice = async (jobItem: any, da: DeviceAssignment) => {
    try {
      await devicesApi.unassignDevice(da.id);
      const isPersonal = da.ownershipType === 'PERSONAL' || da.device?.ownership === 'PERSONAL';
      if (!isEmployee && isPersonal && da.operatorId && jobItem?.assignment) {
        const remainingPersonalDevs = (jobItem.deviceAssignments || []).filter(
          (d: any) =>
            d.id !== da.id &&
            d.operatorId === da.operatorId &&
            d.isActive !== false &&
            (d.ownershipType === 'PERSONAL' || d.device?.ownership === 'PERSONAL')
        );
        if (remainingPersonalDevs.length === 0) {
          const baseLevelRate = jobLevelsApi.getRateForLevelSync(
            jobItem.level,
            jobItem.department,
            jobItem.roleCode
          );
          await jobsApi.updateAssignment(jobItem.assignment.id, {
            dailyPay: baseLevelRate,
          });
        }
      }
      toast.success(
        isPersonal
          ? 'Đã gỡ máy cá nhân và khôi phục thù lao chuẩn của Job!'
          : `Đã hoàn trả thiết bị "${da.device?.name || 'thiết bị'}" về kho Media UTH!`
      );
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể gỡ thiết bị!');
    }
  };

  const handlePortalCompleteJob = async (jobItem: any) => {
    if (!jobItem?.assignment) return;
    try {
      await jobsApi.completeAssignment(jobItem.assignment, jobItem.deviceAssignments || [], {
        isSuperAdminOverride: false,
        jobLevel: jobItem.level,
        jobDepartment: jobItem.department,
        skipDailyPayUpdate: isEmployee,
      });
      const usesPersonal = checkUserUsesPersonalDevice(
        currentUser?.id || jobItem.assignment.userId,
        jobItem.deviceAssignments || []
      );
      const levelRate = jobLevelsApi.getRateForLevelSync(
        jobItem.level,
        jobItem.department,
        jobItem.roleCode
      );
      const finalRate = calculateJobPayWithDeviceAllowance(levelRate, usesPersonal);
      const payNotice = !isEmployee && finalRate > 0
        ? ` Đã ghi nhận mức thù lao ${finalRate.toLocaleString('vi-VN')} ₫${usesPersonal ? ' (đã bao gồm +15% máy cá nhân)' : ''}.`
        : '';
      toast.success(
        `Đã hoàn thành Job "${jobItem.title}"!${payNotice}`
      );
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      toast.error(err?.message || 'Chưa đủ điều kiện Check-in / Check-out để ấn Hoàn thành Job!');
    }
  };

  const handleReturnDevice = async () => {
    if (!selectedDeviceAssignment || isSubmittingReturnRef.current) return;
    try {
      const targetJobDate =
        selectedJobForReturn?.date ||
        selectedDeviceAssignment.job?.date;
      if (targetJobDate) {
        const dateCheck = validateDeviceCheckOutDate(targetJobDate);
        if (!dateCheck.arrived) {
          toast.warning(
            dateCheck.errorMessage || 'Chưa đến ngày diễn ra sự kiện để trả máy!'
          );
          return;
        }
      }

      const values = await formReturn.validateFields();
      isSubmittingReturnRef.current = true;
      setIsSubmittingReturn(true);

      const isUpdate = Boolean(selectedDeviceAssignment.checkOutProofUrl);
      await devicesApi.returnDevice(selectedDeviceAssignment.id, {
        jobDate: targetJobDate,
        deviceCondition: values.deviceCondition,
        returnNote: values.returnNote,
        checkOutProofUrl: values.checkOutProofUrl,
        checkInProofUrl: values.checkInProofUrl || selectedDeviceAssignment.checkInProofUrl || undefined,
      });
      toast.success(
        isUpdate
          ? 'Đã cập nhật ảnh trả thiết bị mới thành công!'
          : 'Đã Check-out & trả thiết bị thành công!'
      );
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      onRefresh();
      loadPersonalData(selectedMonth, selectedYear);
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Hoàn trả thất bại!');
    } finally {
      isSubmittingReturnRef.current = false;
      setIsSubmittingReturn(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentUser || isChangingPasswordRef.current) return;
    try {
      const values = await formPassword.validateFields();
      isChangingPasswordRef.current = true;
      setIsChangingPassword(true);
      await authApi.changePassword(values.currentPassword, values.newPassword);
      toast.success('Đổi mật khẩu thành công!');
      setIsPasswordModalVisible(false);
      formPassword.resetFields();
    } catch (error: any) {
      if (error?.errorFields) return;
      toast.error(error.message || 'Đổi mật khẩu thất bại!');
    } finally {
      isChangingPasswordRef.current = false;
      setIsChangingPassword(false);
    }
  };

  const handleUpdateBankInfo = async () => {
    if (!currentUser || isSubmittingProfileRef.current) return;
    try {
      const values = await formBank.validateFields();
      isSubmittingProfileRef.current = true;
      setIsSubmittingProfile(true);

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
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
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

      let qrBase64: string | null = qrCleared ? null : qrCodeUrl || null;
      if (qrFile) {
        qrBase64 = await compressImage(qrFile, 400, 0.7);
      }

      let avatarBase64: string | null = avatarCleared ? null : avatarUrl || null;
      if (avatarFile) {
        avatarBase64 = await compressImage(avatarFile, 300, 0.7);
      }

      const matchedBank = banks.find(
        (b) => b.shortName === values.bankName || b.name === values.bankName || b.code === values.bankName
      );

      const cleanZaloUrl = values.zaloUrl?.trim() ? normalizeZaloUrl(values.zaloUrl) : undefined;

      const updateData: any = {
        name: values.name,
        phone: values.phone,
        zaloUrl: cleanZaloUrl,
        bankId: matchedBank?.id || currentUser.bankId,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrCleared ? null : qrBase64 || undefined,
        avatarUrl: avatarCleared ? null : avatarBase64 || undefined,
      };

      await authApi.updateUser(currentUser.id, updateData);
      toast.success('Đã cập nhật hồ sơ & tài khoản ngân hàng!');

      const updatedUser = {
        ...currentUser,
        name: values.name,
        phone: values.phone,
        zaloUrl: cleanZaloUrl ?? currentUser.zaloUrl,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrCleared ? undefined : qrBase64 || currentUser.bankQRCode,
        avatarUrl: avatarCleared ? undefined : avatarBase64 || currentUser.avatarUrl,
      };
      localStorage.setItem('uth_current_user', JSON.stringify(updatedUser));
      setIsBankEditModalVisible(false);
      setQrCleared(false);
      setAvatarCleared(false);
      setQrFile(null);
      setAvatarFile(null);
      setQrPreviewUrl('');
      setAvatarPreviewUrl('');
      setQrCodeUrl(qrBase64 || '');
      setAvatarUrl(avatarBase64 || '');
      onRefresh();
    } catch (error: any) {
      if (error?.errorFields) return;
      toast.error(
        'Cập nhật thất bại! ' + (error?.response?.data?.message || error?.message || 'Lỗi không xác định')
      );
    } finally {
      isSubmittingProfileRef.current = false;
      setIsSubmittingProfile(false);
    }
  };

  const handleQrInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrCleared(false);
    setQrFile(file);
    readFileAsDataUrl(file, setQrPreviewUrl);
  };

  const handleAvatarInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarCleared(false);
    setAvatarFile(file);
    readFileAsDataUrl(file, setAvatarPreviewUrl);
  };

  const activeMatrix = localMatrix || matrixData;
  const userRow = activeMatrix?.rows.find((r) => r.userId === currentUser?.id);
  const periodLocked = Boolean(
    isPeriodLockedRpc ||
      activeMatrix?.period?.status === 'APPROVED' ||
      activeMatrix?.period?.isLocked
  );

  const fixedSalary = isEmployee
    ? 0
    : personalPayroll?.fixedSalary !== undefined && personalPayroll?.fixedSalary !== null
    ? personalPayroll.fixedSalary
    : userRow
    ? userRow.fixedSalary
    : currentUser?.baseSalary || 0;
  const variablePay = userRow
    ? userRow.totalVariablePay
    : personalJobs
        .filter((j) => j.status === 'APPROVED')
        .reduce((s, j) => s + (j.dailyPay || 0), 0);
  const directPayout =
    personalPayroll !== null
      ? personalPayroll.totalDirectPayout
      : userRow
      ? userRow.totalDirectPayout
      : 0;
  const totalIncome = isEmployee ? (variablePay + directPayout) : (fixedSalary + variablePay + directPayout);

  const approvedJobCount = personalJobs.filter((j) => j.status === 'APPROVED').length;
  const pendingJobCount = personalJobs.filter((j) => j.status === 'PENDING').length;

  const todayStr = dayjs().format('YYYY-MM-DD');
  const activeBorrowedDevices = personalDevices.filter((d) => d.status === 'BORROWED');

  const openProjects = allMonthJobs.filter(
    (j) =>
      (j.endDate || j.date) >= todayStr &&
      j.status !== 'COMPLETED' &&
      (!j.maxParticipants ||
        (j.assignments || []).filter((a) => a.status !== 'REJECTED').length < j.maxParticipants) &&
      (!j.department || j.department === 'ALL' || isLeadOrAdmin || userHasDepartment(currentUser?.department, j.department))
  );

  const filteredOpenProjects = openProjects.filter((j) => {
    if (portalDeptFilter !== 'ALL') {
      const d = j.department || 'TECHNICAL';
      if (portalDeptFilter === 'SHARED') {
        if (d !== 'ALL') return false;
      } else {
        if (d !== portalDeptFilter && d !== 'ALL') return false;
      }
    }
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
  const initials = getInitials(currentUser?.name);

  return (
    <div className="ep-workspace">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start ep-main-grid">
        {/* CỘT TRÁI: HỒ SƠ, NGÂN HÀNG & THIẾT BỊ ĐANG GIỮ */}
        <div className="xl:col-span-4 space-y-4 ep-left-scroll">
          {/* 1. Thẻ Hồ Sơ Cá Nhân */}
          <Card className="gap-0">
            <CardHeader className="flex flex-row items-center justify-between gap-2 bg-[#007a73] px-4 py-3 text-white">
              <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                Hồ Sơ Cá Nhân
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    formPassword.resetFields();
                    setIsPasswordModalVisible(true);
                  }}
                  className="bg-white/15 text-white hover:bg-white/25 hover:text-white border border-white/20"
                >
                  Đổi mật khẩu
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={openEditProfileModal}
                  className="bg-white/15 text-white hover:bg-white/25 hover:text-white border border-white/20"
                >
                  Sửa hồ sơ
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-4 flex flex-col gap-4">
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

                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className="text-base font-bold text-slate-900 m-0 leading-snug truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {currentUser?.name}
                    </h3>
                    <Badge variant="success" className="text-[10px] py-0 px-2">
                      Đang hoạt động
                    </Badge>
                  </div>
                  <div className="text-xs font-semibold text-[#007a73]">
                    {roleMeta.label}
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col gap-2">
                <div className="ep-info-item">
                  <span className="text-slate-500 font-medium">Email</span>
                  <span className="font-bold text-slate-800 truncate max-w-[200px]">
                    {currentUser?.email}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 font-medium">Số điện thoại</span>
                  <span className="font-bold text-slate-800 font-mono">
                    {currentUser?.phone || 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="ep-info-item">
                  <span className="text-slate-500 font-medium">
                    Công việc T{selectedMonth}/{selectedYear}
                  </span>
                  <span className="font-bold text-[#007a73]">
                    {approvedJobCount} đã xong · {pendingJobCount} đang làm
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Thẻ Ngân Hàng Nhận Lương */}
          <div className="ep-bank-card">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] flex items-center justify-center flex-shrink-0">
                  <Landmark className="size-4" />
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
                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd] cursor-pointer transition-colors"
              >
                <Pencil className="size-3" /> Cập nhật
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
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="px-2.5 py-1.5 rounded bg-white hover:bg-[#e0f2fe] text-[#0284c7] border border-[#7dd3fc] text-xs font-bold cursor-pointer flex items-center gap-1 flex-shrink-0"
                      />
                    }
                  >
                    <Copy className="size-3.5" /> Copy
                  </TooltipTrigger>
                  <TooltipContent>Sao chép số tài khoản</TooltipContent>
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
                  <ImagePreview
                    src={qrCodeUrl}
                    alt="Mã QR"
                    previewTitle="Mã VietQR Nhận Lương"
                    width={60}
                    height={60}
                    className="h-[60px] w-[60px] rounded object-contain"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="px-3 py-2 rounded-lg border border-dashed border-[#7dd3fc] bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0284c7] flex items-center gap-1.5 text-xs font-bold cursor-pointer flex-shrink-0"
                >
                  <QrCode className="size-3.5" />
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
                  <Video className="size-3.5" />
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
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<Camera />}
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

                      {(() => {
                        const dateCheck = validateDeviceCheckOutDate(da.job?.date);
                        return (
                          <Button
                            variant={dateCheck.arrived ? "default" : "outline"}
                            size="sm"
                            icon={<Undo2 />}
                            onClick={() => {
                              if (!dateCheck.arrived) {
                                toast.warning(
                                  dateCheck.errorMessage ||
                                    'Chưa đến ngày diễn ra sự kiện để trả máy!'
                                );
                                return;
                              }
                              setSelectedDeviceAssignment(da);
                              setSelectedJobForReturn(da.job || null);
                              formReturn.resetFields();
                              formReturn.setFieldsValue({
                                deviceCondition: 'AVAILABLE',
                                checkInProofUrl: da.checkInProofUrl || '',
                                checkOutProofUrl: da.checkOutProofUrl || '',
                              });
                              setIsReturnModalVisible(true);
                            }}
                            style={
                              dateCheck.arrived
                                ? { backgroundColor: '#059669', borderColor: '#047857' }
                                : undefined
                            }
                            className={
                              dateCheck.arrived
                                ? "text-xs font-semibold"
                                : "text-xs font-semibold !bg-slate-100 !text-slate-500 !border-slate-300"
                            }
                            title={
                              dateCheck.arrived
                                ? "Bấm để Check-out & Trả Máy"
                                : `Sự kiện diễn ra vào ngày ${dateCheck.formattedDate}. Chỉ được Check-out trả máy từ ngày sự kiện!`
                            }
                          >
                            {dateCheck.arrived ? "2. Check-out & Trả Máy" : "2. Chưa tới ngày trả"}
                          </Button>
                        );
                      })()}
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
                  <CheckCircle2 className="size-4 text-emerald-600" />
                </div>
                <div className="text-xl font-black text-emerald-700 mt-1">{approvedJobCount} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Đã được nghiệm thu</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-blue-200 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>CA ĐANG THỰC HIỆN</span>
                  <Zap className="size-4 text-blue-600" />
                </div>
                <div className="text-xl font-black text-blue-700 mt-1">{pendingJobCount} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Đang chờ tác nghiệp/Check-out</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-amber-200 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>TỔNG JOB THAM GIA</span>
                  <Calendar className="size-4 text-amber-600" />
                </div>
                <div className="text-xl font-black text-amber-700 mt-1">{personalJobs.length} ca</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Trong tháng {selectedMonth}/{selectedYear}</div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#f0fdfa] border border-[#5eead4] shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-[#005f5a]">
                  <span>THIẾT BỊ ĐANG GIỮ</span>
                  <Video className="size-4 text-[#007a73]" />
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
                  <Wallet className="size-4 text-sky-600" />
                </div>
                <div className="text-lg font-black text-sky-700 mt-1">{formatVND(fixedSalary)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Mức cố định hàng tháng</div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>LƯƠNG CHẠY JOB</span>
                  <Zap className="size-4 text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-700 mt-1">+{formatVND(variablePay)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Từ {approvedJobCount} ca đã hoàn thành
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-white border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>THƯỞNG / PHỤ CẤP</span>
                  <Gift className="size-4 text-amber-600" />
                </div>
                <div className="text-lg font-black text-amber-700 mt-1">+{formatVND(directPayout)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Khoản cộng thêm trong kỳ</div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#f0fdfa] border border-[#5eead4] shadow-xs">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#005f5a]">
                  <span>TỔNG THỰC LĨNH T{selectedMonth}/{selectedYear}</span>
                  <CheckCircle2 className="size-4 text-[#007a73]" />
                </div>
                <div className="text-lg font-black text-[#005f5a] mt-1">{formatVND(totalIncome)}</div>
                <div className="text-[11px] font-semibold text-[#007a73] mt-0.5">
                  {periodLocked ? '✓ Đã chốt lương tháng' : 'Tạm tính kỳ hiện tại'}
                </div>
              </div>
            </div>
          )}

          {/* 2. Hướng dẫn 3 bước cực ngắn gọn */}
          <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-xs text-foreground">
            <span className="font-extrabold text-[#005f5a]">
              3 bước hoàn thành Job:
            </span>
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span className="px-2.5 py-0.5 rounded-md bg-card text-foreground border border-teal-200">
                ① Check-in đến sự kiện
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="px-2.5 py-0.5 rounded-md bg-card text-foreground border border-teal-200">
                ② Check-in & trả thiết bị (nếu có mượn máy)
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="px-2.5 py-0.5 rounded-md bg-card text-foreground border border-teal-200">
                ③ Check-out & Ấn Hoàn thành Job
              </span>
            </div>
          </div>

          {/* 3. Bảng Công Việc Duy Nhất (Gọn gàng, không lặp lại) */}
          <Card className="gap-0">
            <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-0.5">
                <CardTitle
                  className="text-base font-bold text-slate-900"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Công Việc & Lịch Chấm Công Của Tôi
                </CardTitle>
                <CardDescription>
                  Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ButtonGroup>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    onClick={() => handleStepPeriod(-1)}
                    title="Tháng trước"
                  >
                    Trước
                  </Button>
                  <MonthPicker
                    month={selectedMonth}
                    year={selectedYear}
                    onChange={(m, y) => {
                      setSelectedMonth(m);
                      setSelectedYear(y);
                    }}
                    size="sm"
                    showIcon={false}
                    className="h-8 w-[142px] rounded-none border-x-0 font-semibold shadow-none"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    onClick={() => handleStepPeriod(1)}
                    title="Tháng sau"
                  >
                    Sau
                  </Button>
                </ButtonGroup>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => loadPersonalData(selectedMonth, selectedYear)}
                  loading={loadingPortal}
                >
                  Tải lại
                </Button>

                <Input
                  placeholder="Tìm tên Job, địa điểm..."
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  className="h-8 w-full sm:w-52 text-xs"
                />
              </div>
            </CardHeader>

            <Separator />

            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
              <Tabs
                value={jobFilter}
                onValueChange={(val) => setJobFilter(val as 'ALL' | 'OPEN_PROJECTS' | 'APPROVED')}
              >
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="ALL" className="text-xs font-semibold gap-1.5">
                    <span>Việc của tôi</span>
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-bold">
                      {personalJobs.length}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger value="OPEN_PROJECTS" className="text-xs font-semibold gap-1.5">
                    <span>Nhận thêm việc mới</span>
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-bold">
                      {openProjects.length}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger value="APPROVED" className="text-xs font-semibold gap-1.5">
                    <span>Đã hoàn thành</span>
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-bold">
                      {approvedJobCount}
                    </Badge>
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {jobFilter === 'OPEN_PROJECTS' && isLeadOrAdmin && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
                    Chuyên môn:
                  </span>
                  {[
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'TECHNICAL', label: 'Kỹ Thuật' },
                    { key: 'CONTENT', label: 'Biên Tập' },
                    { key: 'LOGISTICS', label: 'Hậu Cần' },
                  ].map((dept) => (
                    <button
                      key={dept.key}
                      type="button"
                      onClick={() => setPortalDeptFilter(dept.key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer border transition-colors ${
                        portalDeptFilter === dept.key
                          ? 'bg-[#007a73] text-white border-[#007a73] shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {dept.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            <CardContent className="pt-5">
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
                                        <Badge
                                          data-dept-fixed="true"
                                          variant="outline"
                                          className="text-[10px] py-0 px-2 font-bold border-[#5EEAD4] bg-[#F0FDFA] text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-300"
                                        >
                                          Hậu Cần
                                        </Badge>
                                      );
                                    }
                                    if (dept === 'CONTENT') {
                                      return (
                                        <Badge
                                          data-dept-fixed="true"
                                          variant="outline"
                                          className="text-[10px] py-0 px-2 font-bold border-[#F2BC8E] bg-[#FFF4EB] text-[#9A460E] dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-300"
                                        >
                                          Biên Tập
                                        </Badge>
                                      );
                                    }
                                    if (dept === 'ALL') {
                                      return (
                                        <Badge variant="neutral" className="text-[10px] py-0 px-2 font-bold">
                                          Toàn Đội
                                        </Badge>
                                      );
                                    }
                                    return (
                                      <Badge
                                        data-dept-fixed="true"
                                        variant="outline"
                                        className="text-[10px] py-0 px-2 font-bold border-[#93C5FD] bg-[#EFF6FF] text-[#14467D] dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300"
                                      >
                                        Kỹ Thuật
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
                                    href={getGoogleMapsUrl(proj.location)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-[#007a73] hover:underline inline-flex items-center gap-1 text-slate-700"
                                    title={`Xem vị trí đánh dấu trên Google Maps (${formatLocationDisplay(proj.location)})`}
                                  >
                                    <span>{formatLocationDisplay(proj.location)}</span>
                                  </a>
                                  {proj.shiftTime && <span>{proj.shiftTime}</span>}
                                  {proj.campaign?.name && (
                                    <span className="text-[#007a73] font-semibold">
                                      {proj.campaign.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {!periodLocked && (
                              <Button
                                size="sm"
                                variant={hasJoined ? 'outline' : 'default'}
                                disabled={hasJoined || proj.status === 'COMPLETED' || (proj.endDate || proj.date) < todayStr}
                                icon={hasJoined ? <CheckCircle2 /> : <Plus />}
                                onClick={() =>
                                  !hasJoined &&
                                  proj.status !== 'COMPLETED' &&
                                  (proj.endDate || proj.date) >= todayStr &&
                                  openJoinModal(proj)
                                }
                                style={
                                  hasJoined || proj.status === 'COMPLETED' || (proj.endDate || proj.date) < todayStr
                                    ? undefined
                                    : { backgroundColor: '#007a73', borderColor: '#005f5a' }
                                }
                                className="text-xs font-semibold flex-shrink-0"
                              >
                                {hasJoined
                                  ? 'Đã tham gia'
                                  : proj.status === 'COMPLETED'
                                  ? 'Đã xong Job'
                                  : (proj.endDate || proj.date) < todayStr
                                  ? 'Đã qua ngày'
                                  : 'Tham gia ngay'}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
                    <div className="text-sm font-semibold text-foreground">
                      Hiện không có dự án mới nào đang mở đăng ký
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Khi có lịch quay hoặc dự án cần thêm nhân sự, danh sách sẽ hiển thị tại đây.
                    </div>
                  </div>
                )
              ) : filteredPersonalJobs.length > 0 ? (
                <div className="space-y-3">
                  {filteredPersonalJobs.map((job) => {
                    const isApproved =
                      job.status === 'APPROVED' ||
                      job.status === 'COMPLETED' ||
                      isAssignmentCompleted(job.assignment) ||
                      Boolean(job.assignment?.completedAt);
                    const isJobCompleted = job.jobStatus === 'COMPLETED';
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
                                    ĐÃ HOÀN THÀNH
                                  </span>
                                ) : isPastJob ? (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                                    ĐÃ QUA NGÀY
                                  </span>
                                ) : isToday ? (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-amber-500 text-white">
                                    LÀM HÔM NAY
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#007a73] text-white">
                                    SẮP TỚI
                                  </span>
                                )}

                                <span className="font-bold text-sm sm:text-base text-slate-900">
                                  {job.title}
                                </span>

                                {(() => {
                                  const dept = job.department || 'TECHNICAL';
                                  if (dept === 'LOGISTICS') {
                                    return (
                                      <Badge
                                        data-dept-fixed="true"
                                        variant="outline"
                                        className="text-[10px] py-0 px-2 font-bold border-[#5EEAD4] bg-[#F0FDFA] text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-300"
                                      >
                                        Hậu Cần
                                      </Badge>
                                    );
                                  }
                                  if (dept === 'CONTENT') {
                                    return (
                                      <Badge
                                        data-dept-fixed="true"
                                        variant="outline"
                                        className="text-[10px] py-0 px-2 font-bold border-[#F2BC8E] bg-[#FFF4EB] text-[#9A460E] dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-300"
                                      >
                                        Biên Tập
                                      </Badge>
                                    );
                                  }
                                  if (dept === 'ALL') {
                                    return (
                                      <Badge variant="neutral" className="text-[10px] py-0 px-2 font-bold">
                                        Toàn Đội
                                      </Badge>
                                    );
                                  }
                                  return (
                                    <Badge
                                      data-dept-fixed="true"
                                      variant="outline"
                                      className="text-[10px] py-0 px-2 font-bold border-[#93C5FD] bg-[#EFF6FF] text-[#14467D] dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300"
                                    >
                                      Kỹ Thuật
                                    </Badge>
                                  );
                                })()}

                                <Badge variant="info" className="text-[11px] font-bold">
                                  Vai trò: {getRoleDisplayLabel(job.roleCode, job.roleTitle)}
                                </Badge>

                                {!isEmployee && isApproved && job.dailyPay > 0 && (
                                  <Badge variant="success" className="bg-emerald-600 text-white border-emerald-600 font-extrabold">
                                    +{formatVND(job.dailyPay)}
                                  </Badge>
                                )}

                                {checkUserUsesPersonalDevice(currentUser?.id || '', job.deviceAssignments || []) && (
                                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 shadow-xs">
                                    Máy cá nhân
                                  </span>
                                )}
                              </div>

                              {/* Dòng thông tin ngắn gọn: Địa điểm, Giờ, Drive, Người làm cùng */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1.5">
                                <a
                                  href={getGoogleMapsUrl(job.location)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-[#007a73] hover:underline inline-flex items-center gap-1 text-slate-700"
                                  title={`Xem vị trí đánh dấu trên Google Maps (${formatLocationDisplay(job.location)})`}
                                >
                                  <span>{formatLocationDisplay(job.location)}</span>
                                </a>
                                {job.shiftTime && <span>{job.shiftTime}</span>}
                                {endD && (
                                  <span>
                                    {dObj.format('DD/MM/YYYY')} → {endD.format('DD/MM/YYYY')}
                                  </span>
                                )}
                                {job.driveFolderUrl && (
                                  <a
                                    href={job.driveFolderUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-[#007a73] hover:underline"
                                  >
                                    <FolderOpen className="size-3.5" /> Mở Drive dự án
                                  </a>
                                )}
                              </div>

                              {/* Danh sách người làm cùng gọn trên 1 dòng chip */}
                              {job.allAssignments && job.allAssignments.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                                    <Users className="size-3.5" /> Ekip ({job.allAssignments.length} người):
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
                            {(() => {
                              const myDev = (job.deviceAssignments || []).find(
                                (da: any) =>
                                  da.operatorId === currentUser?.id &&
                                  da.isActive !== false &&
                                  da.status === 'BORROWED'
                              );
                              if (myDev) {
                                return (
                                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold border ${
                                    myDev.ownershipType === 'PERSONAL'
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : 'bg-teal-50 text-teal-800 border-teal-300'
                                  }`}>
                                    <Video className="size-3" />
                                    {myDev.ownershipType === 'PERSONAL'
                                      ? `Đã chọn máy cá nhân: ${myDev.device?.name || '1 máy'}`
                                      : `Đã chọn máy Media UTH: ${myDev.device?.name || '1 máy'}`}
                                  </span>
                                );
                              }
                              const isAssignmentDone =
                                isApproved ||
                                job.status === 'REJECTED' ||
                                isJobCompleted ||
                                isAssignmentCompleted(job.assignment) ||
                                Boolean(job.assignment?.completedAt);
                              if (
                                !isAssignmentDone &&
                                !isPastJob &&
                                !periodLocked &&
                                !isLogisticsRole(job.roleCode || job.role)
                              ) {
                                return (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    icon={<Video />}
                                    onClick={() => {
                                      setSelectedJobForBorrow(job);
                                      formBorrowDevice.resetFields();
                                      formBorrowDevice.setFieldsValue({ ownershipType: 'UTH_MEDIA' });
                                      setIsBorrowDeviceModalVisible(true);
                                    }}
                                    className="text-xs font-semibold !border-sky-300 !text-sky-700 !bg-sky-50"
                                  >
                                    + Chọn thiết bị
                                  </Button>
                                );
                              }
                              return null;
                            })()}

                            {job.status === 'PENDING' && (
                              <Button
                                variant="outline"
                                size="sm"
                                icon={<CloudUpload />}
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
                            )}

                            {job.status === 'PENDING' && !isPastJob && !periodLocked && job.assignmentId && (
                              <ConfirmDialog
                                title="Hủy tham gia công việc này?"
                                description="Bạn sẽ rời khỏi Ekip của dự án này."
                                danger
                                onConfirm={() => handleSelfLeaveJob(job.assignmentId)}
                                okText="Rời Job"
                                cancelText="Giữ lại"
                              >
                                <Button
                                  variant="outline"
                                  size="sm"
                                  danger
                                  icon={<Trash2 />}
                                  title="Rời khỏi Job"
                                  className="text-xs"
                                />
                              </ConfirmDialog>
                            )}
                          </div>
                        </div>

                        {/* DÒNG 2: THIẾT BỊ BẠN ĐÃ CHỌN MƯỢN TRONG JOB NÀY (NẾU CÓ) */}
                        {myBorrowedForThisJob.length > 0 && (
                          <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1.5">
                            <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                              <Video className="size-3.5" />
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
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openProofPreviewModal({
                                          url: da.checkInProofUrl,
                                          title: `Nhận thiết bị: ${da.device?.name || 'Thiết bị'}`,
                                          deviceName: da.device?.name,
                                          operatorName: currentUser?.name,
                                          timestamp: da.checkInAt,
                                          type: 'DEVICE_CHECKIN',
                                          canManageProof: !periodLocked && !isApproved,
                                          onEditProof: () =>
                                            openPortalCheckInOutModal('DEVICE_CHECKIN', {
                                              jobTitle: job.title,
                                              location: job.location,
                                              driveFolderUrl: job.driveFolderUrl,
                                              deviceAssignment: da,
                                            }),
                                          onDeleteProof: isLeadOrAdmin
                                            ? () =>
                                                handlePortalDeleteProof('DEVICE_CHECKIN', {
                                                  deviceAssignment: da,
                                                })
                                            : undefined,
                                        })
                                      }
                                      className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:bg-teal-100 cursor-pointer"
                                    >
                                      ✓ Đã Check-in máy
                                    </button>
                                  ) : !periodLocked && !isApproved ? (
                                    <div className="flex items-center gap-1">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        icon={<Camera />}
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

                                      <ConfirmDialog
                                        title="Gỡ thiết bị này khỏi Job?"
                                        description="Thiết bị sẽ được đưa lại về kho Media UTH (hoặc hủy máy cá nhân) để bạn có thể chọn lại máy khác."
                                        danger
                                        onConfirm={() => handlePortalUnassignDevice(job, da)}
                                        okText="Gỡ thiết bị"
                                        cancelText="Hủy"
                                      >
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          danger
                                          icon={<Trash2 />}
                                          title="Gỡ thiết bị do chọn nhầm"
                                          className="!text-[11px] !h-6 !p-1 text-slate-400 hover:text-rose-600"
                                        />
                                      </ConfirmDialog>
                                    </div>
                                  ) : null}

                                  {da.status === 'RETURNED' && da.checkOutProofUrl ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openProofPreviewModal({
                                          url: da.checkOutProofUrl,
                                          title: `Trả thiết bị: ${da.device?.name || 'Thiết bị'}`,
                                          deviceName: da.device?.name,
                                          operatorName: currentUser?.name,
                                          timestamp: da.checkOutAt || da.returnDate,
                                          type: 'DEVICE_CHECKOUT',
                                          canManageProof: !periodLocked && !isApproved,
                                          onEditProof: () => {
                                            setSelectedDeviceAssignment(da);
                                            setSelectedJobForReturn(job);
                                            formReturn.resetFields();
                                            formReturn.setFieldsValue({
                                              deviceCondition: 'AVAILABLE',
                                              checkInProofUrl: da.checkInProofUrl || '',
                                              checkOutProofUrl: da.checkOutProofUrl || '',
                                              returnNote: da.returnNote || '',
                                            });
                                            setIsReturnModalVisible(true);
                                          },
                                        })
                                      }
                                      className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                                    >
                                      ✓ Đã trả máy
                                    </button>
                                  ) : !periodLocked && !isApproved ? (
                                    (() => {
                                      const dateCheck = validateDeviceCheckOutDate(job.date);
                                      return (
                                        <Button
                                          size="sm"
                                          variant={dateCheck.arrived ? "default" : "outline"}
                                          icon={<Undo2 />}
                                          onClick={() => {
                                            if (!dateCheck.arrived) {
                                              toast.warning(
                                                dateCheck.errorMessage ||
                                                  'Chưa đến ngày diễn ra sự kiện để trả máy!'
                                              );
                                              return;
                                            }
                                            setSelectedDeviceAssignment(da);
                                            setSelectedJobForReturn(job);
                                            formReturn.resetFields();
                                            formReturn.setFieldsValue({
                                              deviceCondition: 'AVAILABLE',
                                              checkInProofUrl: da.checkInProofUrl || '',
                                              checkOutProofUrl: da.checkOutProofUrl || '',
                                              returnNote: da.returnNote || '',
                                            });
                                            setIsReturnModalVisible(true);
                                          }}
                                          style={
                                            dateCheck.arrived
                                              ? { backgroundColor: '#059669', borderColor: '#047857' }
                                              : undefined
                                          }
                                          className={
                                            dateCheck.arrived
                                              ? "!text-[11px] !h-6 font-semibold"
                                              : "!text-[11px] !h-6 font-semibold !bg-slate-100 !text-slate-500 !border-slate-300"
                                          }
                                          title={
                                            dateCheck.arrived
                                              ? "Bấm để Check-out & Trả Máy"
                                              : `Sự kiện diễn ra vào ngày ${dateCheck.formattedDate}. Chỉ được Check-out trả máy từ ngày sự kiện!`
                                          }
                                        >
                                          {dateCheck.arrived ? "Check-out & Trả Máy" : "Chưa tới ngày trả máy"}
                                        </Button>
                                      );
                                    })()
                                  ) : null}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* DÒNG 3: THANH THAO TÁC HOẶC MINH CHỨNG HOÀN THÀNH JOB */}
                        {job.assignment && (
                          isApproved ? (
                            <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {job.assignment.checkInProofUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: job.assignment.checkInProofUrl,
                                        title: `Minh chứng Check-in: ${job.title}`,
                                        operatorName: currentUser?.name,
                                        location: job.assignment.checkInLocation || job.location,
                                        timestamp: job.assignment.checkInAt,
                                        type: 'EVENT_CHECKIN',
                                        canManageProof: false,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:bg-teal-100 cursor-pointer"
                                  >
                                    ✓ ① Đã Check-in (Xem ảnh)
                                  </button>
                                )}
                                {job.assignment.checkOutProofUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: job.assignment.checkOutProofUrl,
                                        title: `Minh chứng Check-out: ${job.title}`,
                                        operatorName: currentUser?.name,
                                        location: job.assignment.checkOutLocation || job.location,
                                        timestamp: job.assignment.checkOutAt,
                                        type: 'EVENT_CHECKOUT',
                                        canManageProof: false,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                                  >
                                    ✓ ② Đã Check-out (Xem ảnh)
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                                  <CheckCircle2 className="size-3.5 text-emerald-600" /> Đã hoàn thành Job (Đã khóa mọi thao tác)
                                </span>
                              </div>
                            </div>
                          ) : job.status === 'PENDING' && !periodLocked && readiness ? (
                            <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {/* Bước 1: Check-in sự kiện */}
                                {readiness.hasEventCheckIn ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: job.assignment.checkInProofUrl,
                                        title: `Minh chứng Check-in: ${job.title}`,
                                        operatorName: currentUser?.name,
                                        location: job.assignment.checkInLocation || job.location,
                                        timestamp: job.assignment.checkInAt,
                                        type: 'EVENT_CHECKIN',
                                        canManageProof: !periodLocked && job.assignment.status !== 'APPROVED',
                                        onEditProof: () =>
                                          openPortalCheckInOutModal('EVENT_CHECKIN', {
                                            jobTitle: job.title,
                                            location: job.location,
                                            driveFolderUrl: job.driveFolderUrl,
                                            assignment: job.assignment,
                                            date: job.date,
                                            shiftTime: job.shiftTime,
                                          }),
                                        onDeleteProof: () =>
                                          handlePortalDeleteProof('EVENT_CHECKIN', {
                                            assignment: job.assignment,
                                          }),
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded bg-teal-50 text-[#007a73] border border-teal-200 hover:bg-teal-100 cursor-pointer"
                                  >
                                    ✓ ① Đã Check-in đến nơi (Xem ảnh)
                                  </button>
                                ) : (
                                  (() => {
                                    const timeCheck = validateEventCheckInTime(job.date, job.shiftTime);
                                    return (
                                      <Button
                                        size="sm"
                                        variant={timeCheck.arrived ? "default" : "outline"}
                                        icon={<Crosshair />}
                                        onClick={() => {
                                          if (!timeCheck.arrived) {
                                            toast.warning(
                                              timeCheck.errorMessage ||
                                                'Chưa đến thời gian diễn ra sự kiện!'
                                            );
                                            return;
                                          }
                                          openPortalCheckInOutModal('EVENT_CHECKIN', {
                                            jobTitle: job.title,
                                            location: job.location,
                                            driveFolderUrl: job.driveFolderUrl,
                                            assignment: job.assignment,
                                            date: job.date,
                                            shiftTime: job.shiftTime,
                                          });
                                        }}
                                        className={
                                          timeCheck.arrived
                                            ? "text-xs font-bold !bg-sky-600 hover:!bg-sky-700 !border-sky-600 cursor-pointer"
                                            : "text-xs font-semibold !bg-slate-100 !text-slate-500 !border-slate-300 cursor-pointer"
                                        }
                                        title={
                                          timeCheck.arrived
                                            ? "Bấm Check-in Đến Sự Kiện"
                                            : `Sự kiện bắt đầu lúc ${timeCheck.formattedStart}. Chỉ được Check-in khi tới ngày và giờ sự kiện.`
                                        }
                                      >
                                        {timeCheck.arrived
                                          ? "① Bấm Check-in Đến Sự Kiện"
                                          : "① Chưa Đến Giờ Check-in"}
                                      </Button>
                                    );
                                  })()
                                )}

                                <span>→</span>

                                {/* Bước 2: Check-out sự kiện */}
                                {readiness.hasEventCheckOut ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: job.assignment.checkOutProofUrl,
                                        title: `Minh chứng Check-out: ${job.title}`,
                                        operatorName: currentUser?.name,
                                        location: job.assignment.checkOutLocation || job.location,
                                        timestamp: job.assignment.checkOutAt,
                                        type: 'EVENT_CHECKOUT',
                                        canManageProof: !periodLocked && job.assignment.status !== 'APPROVED',
                                        onEditProof: () =>
                                          openPortalCheckInOutModal('EVENT_CHECKOUT', {
                                            jobTitle: job.title,
                                            location: job.location,
                                            driveFolderUrl: job.driveFolderUrl,
                                            assignment: job.assignment,
                                            date: job.date,
                                            shiftTime: job.shiftTime,
                                          }),
                                        onDeleteProof: () =>
                                          handlePortalDeleteProof('EVENT_CHECKOUT', {
                                            assignment: job.assignment,
                                          }),
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                                  >
                                    ✓ ② Đã Check-out xong việc (Xem ảnh)
                                  </button>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={!readiness.hasEventCheckIn}
                                    icon={<Flag />}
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
                                    icon={<CheckCircle2 />}
                                    onClick={() => handlePortalCompleteJob(job)}
                                    className="text-xs font-bold !bg-emerald-600 hover:!bg-emerald-700 !border-emerald-600"
                                  >
                                    ③ Ấn Hoàn Thành Job
                                  </Button>
                                ) : (
                                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded">
                                    Cần làm tiếp: {readiness.missingReasons[0]}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : null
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
                                <Link2 className="size-3" /> {d.title}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
                  <div className="text-sm font-semibold text-foreground">
                    Bạn chưa có công việc nào trong Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Các lịch quay và chấm công được phân công trong tháng sẽ hiển thị tại đây.
                  </div>
                  {openProjects.length > 0 && (
                    <div className="pt-2">
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => setJobFilter('OPEN_PROJECTS')}
                      >
                        Xem & Nhận {openProjects.length} việc đang mở
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal Đổi Mật Khẩu */}
      <Dialog
        open={isPasswordModalVisible}
        onOpenChange={(open) => {
          if (!open && !isChangingPassword) {
            setIsPasswordModalVisible(false);
            formPassword.resetFields();
          }
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Đổi Mật Khẩu Tài Khoản</DialogTitle>
          </DialogHeader>

          <Form form={formPassword} layout="vertical" className="mt-1">
            <Form.Item
              name="currentPassword"
              label="Mật khẩu hiện tại"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
            >
              <PortalPasswordInput placeholder="Nhập mật khẩu hiện tại" />
            </Form.Item>

            <Form.Item
              name="newPassword"
              label="Mật khẩu mới"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
                { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự!' },
              ]}
            >
              <PortalPasswordInput placeholder="Nhập mật khẩu mới" />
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
              <PortalPasswordInput placeholder="Nhập lại mật khẩu mới" />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isChangingPassword}
              onClick={() => {
                setIsPasswordModalVisible(false);
                formPassword.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isChangingPassword}
              disabled={isChangingPassword}
              onClick={handleChangePassword}
            >
              {isChangingPassword ? 'Đang lưu...' : 'Lưu Mật Khẩu Mới'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Tự Chọn / Mượn Thiết Bị Cho Job */}
      <Dialog
        open={isBorrowDeviceModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingBorrow) {
            setIsBorrowDeviceModalVisible(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              Chọn / Mượn Thiết Bị Tác Nghiệp: {selectedJobForBorrow?.title || ''}
            </DialogTitle>
          </DialogHeader>

          <Form form={formBorrowDevice} layout="vertical" className="mt-1">
            {(() => {
              const curEmpDev = (selectedJobForBorrow?.deviceAssignments || []).find(
                (da: any) =>
                  da.operatorId === currentUser?.id &&
                  da.isActive !== false &&
                  da.status === 'BORROWED'
              );
              const hasMedia =
                curEmpDev &&
                curEmpDev.ownershipType !== 'PERSONAL' &&
                curEmpDev.device?.ownership !== 'PERSONAL';
              const hasPers =
                curEmpDev &&
                (curEmpDev.ownershipType === 'PERSONAL' ||
                  curEmpDev.device?.ownership === 'PERSONAL');

              return (
                <>
                  {hasMedia && (
                    <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                      <span>
                        ⚠️ <strong>Đã chọn máy Media UTH:</strong> Bạn đã nhận
                        máy Media ({curEmpDev.device?.name || '1 máy'}). Nếu đã
                        chọn máy Media thì không thể chọn thêm máy cá nhân!
                      </span>
                    </div>
                  )}
                  {hasPers && (
                    <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                      <span>
                        ⚠️ <strong>Đã đăng ký máy cá nhân:</strong> Bạn đã có
                        máy cá nhân ({curEmpDev.device?.name || '1 máy'}). Không
                        thể chọn thêm máy Media UTH!
                      </span>
                    </div>
                  )}

                  <Form.Item
                    name="ownershipType"
                    label="Chọn nguồn thiết bị sử dụng cho Job"
                    initialValue="UTH_MEDIA"
                    rules={[
                      { required: true, message: 'Vui lòng chọn nguồn thiết bị!' },
                    ]}
                  >
                    <Form.Item
                      noStyle
                      shouldUpdate={(prev, cur) => prev.ownershipType !== cur.ownershipType}
                    >
                      {({ getFieldValue }) => {
                        const currentOwnership = getFieldValue('ownershipType') || 'UTH_MEDIA';
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                              type="button"
                              disabled={Boolean(hasPers)}
                              onClick={() => {
                                if (hasPers) return;
                                formBorrowDevice.setFieldsValue({
                                  ownershipType: 'UTH_MEDIA',
                                  customPersonalDevice: undefined,
                                  personalDeviceCategory: 'CAMERA',
                                  personalDeviceAccessories: undefined,
                                  deviceIds: undefined,
                                });
                              }}
                              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                                hasPers
                                  ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200'
                                  : currentOwnership !== 'PERSONAL'
                                    ? 'bg-teal-50/80 border-[#007a73] ring-2 ring-[#007a73]/20 shadow-sm cursor-pointer'
                                    : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                                  🏢 Của Media UTH
                                </span>
                                {currentOwnership !== 'PERSONAL' && (
                                  <span className="size-2 rounded-full bg-[#007a73]" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                Mượn máy từ kho Media UTH
                              </div>
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(hasMedia)}
                              onClick={() => {
                                if (hasMedia) return;
                                formBorrowDevice.setFieldsValue({
                                  ownershipType: 'PERSONAL',
                                  deviceIds: undefined,
                                });
                              }}
                              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                                hasMedia
                                  ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200'
                                  : currentOwnership === 'PERSONAL'
                                    ? 'bg-amber-50/90 border-amber-500 ring-2 ring-amber-500/20 shadow-sm cursor-pointer'
                                    : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-amber-950 text-sm flex items-center gap-1.5">
                                  💼 Máy Cá Nhân
                                </span>
                                {currentOwnership === 'PERSONAL' && (
                                  <span className="size-2 rounded-full bg-amber-600" />
                                )}
                              </div>
                              <div className="text-[11px] text-amber-900/80 mt-1 leading-relaxed">
                                {hasMedia
                                  ? 'Đã nhận máy Media (không thể chọn thêm)'
                                  : 'Nhân sự tự mang máy tác nghiệp'}
                              </div>
                            </button>
                          </div>
                        );
                      }}
                    </Form.Item>
                  </Form.Item>
                </>
              );
            })()}

            <Form.Item
              noStyle
              shouldUpdate={(prev, cur) => prev.ownershipType !== cur.ownershipType}
            >
              {({ getFieldValue }) => {
                const isPers = getFieldValue('ownershipType') === 'PERSONAL';
                if (isPers) {
                  return (
                    <div className="space-y-3 mb-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Form.Item
                          name="personalDeviceCategory"
                          label="Phân loại / Loại máy cá nhân"
                          initialValue="CAMERA"
                        >
                          <SelectField
                            options={[
                              { value: 'CAMERA', label: 'Máy ảnh / Camera' },
                              { value: 'LENS', label: 'Ống kính / Lens' },
                              { value: 'GIMBAL', label: 'Gimbal / Chống rung' },
                              { value: 'AUDIO', label: 'Micro / Thiết bị thu âm' },
                              { value: 'LIGHT', label: 'Đèn quay phim / Flash' },
                              { value: 'DRONE', label: 'Flycam / Drone' },
                              { value: 'ACCESSORY', label: 'Phụ kiện khác' },
                              { value: 'OTHER_TECH', label: 'Thiết bị công nghệ khác' },
                            ]}
                          />
                        </Form.Item>

                        <Form.Item
                          name="customPersonalDevice"
                          label="Tên model máy cá nhân (nếu chưa có bên dưới)"
                        >
                          <Input
                            placeholder="VD: Sony FX3, Sony A7 IV, Canon R6..."
                            onChange={(e) => {
                              if (e.target.value.trim()) {
                                formBorrowDevice.setFieldValue('deviceIds', undefined);
                              }
                            }}
                          />
                        </Form.Item>
                      </div>

                      <Form.Item
                        name="personalDeviceAccessories"
                        label="Phân loại phụ kiện / Phụ kiện mang kèm"
                        extra="Liệt kê phụ kiện mang theo hỗ trợ tác nghiệp (VD: Lens 24-70 f/2.8, 2 Pin, Thẻ 128GB, Chân máy Tripod...)"
                      >
                        <Input placeholder="VD: Lens 24-70 GM, 2 Pin dự phòng, Thẻ nhớ 128GB, Chân máy..." />
                      </Form.Item>

                      {allDevices.some((d) => d.ownership === 'PERSONAL') && (
                        <Form.Item
                          name="deviceIds"
                          label="Hoặc chọn thiết bị cá nhân đã đăng ký trên hệ thống (Tùy chọn)"
                        >
                          <SelectField
                            allowClear
                            showSearch
                            placeholder="Chọn 1 thiết bị cá nhân có sẵn..."
                            onChange={(val) => {
                              if (val) {
                                formBorrowDevice.setFieldValue('customPersonalDevice', undefined);
                              }
                            }}
                            options={allDevices
                              .filter((d) => d.ownership === 'PERSONAL')
                              .map((d) =>
                                getDeviceOptionForDate(d, selectedJobForBorrow?.date)
                              )}
                          />
                        </Form.Item>
                      )}
                    </div>
                  );
                }

                return (
                  <Form.Item
                    name="deviceIds"
                    label="Thiết bị mượn từ kho Media UTH (1 người chỉ cầm 1 thiết bị)"
                    rules={[{ required: true, message: 'Vui lòng chọn 1 thiết bị từ kho Media!' }]}
                  >
                    <SelectField
                      allowClear
                      showSearch
                      placeholder="Chọn 1 máy ảnh, ống kính, mic, gimbal sẵn sàng trong kho..."
                      options={allDevices
                        .filter((d) => d.ownership !== 'PERSONAL')
                        .map((d) =>
                          getDeviceOptionForDate(d, selectedJobForBorrow?.date)
                        )}
                    />
                  </Form.Item>
                );
              }}
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingBorrow}
              onClick={() => setIsBorrowDeviceModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingBorrow}
              disabled={
                isSubmittingBorrow ||
                (selectedJobForBorrow?.deviceAssignments || []).some(
                  (da: any) =>
                    da.operatorId === currentUser?.id &&
                    da.isActive !== false &&
                    da.status !== 'RETURNED'
                )
              }
              onClick={handleBorrowDevicesForJob}
            >
              Xác Nhận Mượn Thiết Bị
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Check-out & Trả Thiết Bị */}
      <Dialog
        open={isReturnModalVisible}
        onOpenChange={(open) => {
          if (!open) setIsReturnModalVisible(false);
        }}
      >
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>
              {selectedDeviceAssignment?.checkOutProofUrl
                ? `Đổi / Gửi Lại Ảnh Trả Thiết Bị: ${selectedDeviceAssignment?.device?.name || ''}`
                : `Check-out & Trả Thiết Bị: ${selectedDeviceAssignment?.device?.name || ''}`}
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
            Chụp ảnh thiết bị khi trả bằng ứng dụng <strong>Timemark</strong> và tải ảnh lên trực tiếp (hoặc dán link Google Drive).
          </div>

          <Form form={formReturn} layout="vertical">
            {!selectedDeviceAssignment?.checkInProofUrl && (
              <Form.Item
                name="checkInProofUrl"
                label="Ảnh minh chứng Timemark lúc NHẬN thiết bị (bổ sung nếu có)"
              >
                <ProofUploadField
                  userId={currentUser?.id}
                  subfolder="device_checkin"
                  driveFolderUrl={selectedJobForReturn?.driveFolderUrl}
                  placeholder="Dán link Drive hoặc tải ảnh minh chứng nhận máy..."
                />
              </Form.Item>
            )}

            <Form.Item
              name="checkOutProofUrl"
              label="Ảnh minh chứng Timemark lúc TRẢ thiết bị"
              rules={[
                {
                  required: true,
                  message: 'Vui lòng tải ảnh hoặc chụp ảnh minh chứng Timemark lúc trả thiết bị!',
                },
              ]}
            >
              <ProofUploadField
                userId={currentUser?.id}
                subfolder="checkins"
                driveFolderUrl={selectedJobForReturn?.driveFolderUrl}
                placeholder="Dán link Drive hoặc tải ảnh minh chứng trả máy..."
              />
            </Form.Item>

            <Form.Item
              name="deviceCondition"
              label="Tình trạng thiết bị khi trả"
              initialValue="AVAILABLE"
            >
              <SelectField
                options={[
                  { value: 'AVAILABLE', label: 'Hoạt động tốt, đầy đủ phụ kiện' },
                  { value: 'MAINTENANCE', label: 'Có sự cố / cần bảo trì' },
                ]}
              />
            </Form.Item>

            <Form.Item name="returnNote" label="Ghi chú thêm (Tùy chọn)">
              <Input placeholder="Ghi chú pin, sạc, thẻ nhớ..." />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsReturnModalVisible(false)}
              disabled={isSubmittingReturn}
            >
              Đóng
            </Button>
            <Button
              variant="default"
              onClick={handleReturnDevice}
              loading={isSubmittingReturn}
              disabled={isSubmittingReturn}
            >
              {selectedDeviceAssignment?.checkOutProofUrl ? 'Lưu Ảnh Minh Chứng Mới' : 'Xác Nhận Trả Máy'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cập Nhật Hồ Sơ & Ngân Hàng */}
      <Dialog
        open={isBankEditModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingProfile) closeEditProfileModal();
        }}
      >
        <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto no-scrollbar">
          <DialogHeader>
            <DialogTitle>Cập Nhật Hồ Sơ & Tài Khoản Ngân Hàng</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center gap-4">
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleAvatarInputChange}
              />

              {avatarPreviewUrl || avatarUrl ? (
                <div className="flex items-center gap-3">
                  <ImagePreview
                    src={avatarPreviewUrl || avatarUrl}
                    alt="Avatar"
                    previewTitle="Ảnh đại diện"
                    width={68}
                    height={68}
                    className="h-[68px] w-[68px] rounded-xl border border-slate-300 object-cover"
                  />
                  <div className="flex flex-col items-start gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<UploadIcon />}
                      onClick={() => avatarFileInputRef.current?.click()}
                    >
                      Đổi ảnh đại diện
                    </Button>
                    <Button
                      variant="link"
                      size="sm"
                      danger
                      onClick={() => {
                        setAvatarCleared(true);
                        setAvatarFile(null);
                        setAvatarPreviewUrl('');
                        setAvatarUrl('');
                        if (avatarFileInputRef.current) avatarFileInputRef.current.value = '';
                      }}
                      className="px-0 h-auto text-xs"
                    >
                      <X className="size-3" /> Xóa ảnh đại diện
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => avatarFileInputRef.current?.click()}
                  className="flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-600 transition-colors hover:border-[#007a73] hover:text-[#007a73] cursor-pointer"
                >
                  <UploadIcon className="size-4" />
                  <span className="mt-1 text-[11px] font-medium">Tải ảnh</span>
                </button>
              )}
            </div>

            <Form form={formBank} layout="vertical">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                <Form.Item
                  name="name"
                  label="Họ và Tên"
                  rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
                >
                  <Input />
                </Form.Item>

                <Form.Item
                  name="phone"
                  label="Số Điện Thoại"
                  rules={[{ required: true, message: 'Vui lòng nhập số điện thoại!' }]}
                >
                  <Input />
                </Form.Item>

                <Form.Item
                  name="zaloUrl"
                  label="Số Điện Thoại Zalo"
                  className="sm:col-span-2"
                  rules={[
                    { required: true, message: 'Vui lòng nhập số điện thoại Zalo!' },
                    {
                      validator: async (_, val) => {
                        if (val && String(val).trim() && !isValidZaloUrl(String(val))) {
                          throw new Error('Số điện thoại Zalo không hợp lệ (VD: 0901234567)!');
                        }
                      },
                    },
                  ]}
                >
                  <ZaloPhoneField placeholder="VD: 0901234567" />
                </Form.Item>

                <Form.Item
                  name="bankName"
                  label="Ngân Hàng"
                  rules={[{ required: true, message: 'Vui lòng chọn ngân hàng!' }]}
                >
                  <SelectField
                    showSearch
                    placeholder="Chọn ngân hàng"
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
                  <Input className="font-mono" placeholder="VD: 0123456789" />
                </Form.Item>

                <Form.Item
                  name="bankHolder"
                  label="Tên Chủ Tài Khoản (IN HOA)"
                  className="sm:col-span-2"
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

              <div className="mt-2 bg-slate-50 rounded-lg p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-800 text-xs">
                    Ảnh Mã QR Nhận Lương (VietQR)
                  </div>
                  <div className="text-xs text-slate-500">
                    Tải ảnh QR ngân hàng để chuyển khoản nhanh
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleQrInputChange}
                  />

                  {qrPreviewUrl || qrCodeUrl ? (
                    <div className="flex items-center gap-2.5">
                      <ImagePreview
                        src={qrPreviewUrl || qrCodeUrl}
                        alt="QR"
                        previewTitle="Ảnh Mã QR Nhận Lương"
                        width={60}
                        height={60}
                        className="h-[60px] w-[60px] rounded border border-slate-300 object-contain bg-white p-1"
                      />
                      <div className="flex flex-col items-start gap-1">
                        <Button
                          variant="outline"
                          size="xs"
                          icon={<UploadIcon />}
                          onClick={() => qrFileInputRef.current?.click()}
                        >
                          Đổi QR
                        </Button>
                        <Button
                          variant="link"
                          size="sm"
                          danger
                          onClick={() => {
                            setQrCleared(true);
                            setQrFile(null);
                            setQrPreviewUrl('');
                            setQrCodeUrl('');
                            if (qrFileInputRef.current) qrFileInputRef.current.value = '';
                          }}
                          className="px-0 h-auto text-xs"
                        >
                          Xóa QR
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      className="flex h-[68px] w-[68px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-600 transition-colors hover:border-[#007a73] hover:text-[#007a73] cursor-pointer"
                    >
                      <UploadIcon className="size-4" />
                      <span className="mt-1 text-[11px] font-medium">Tải QR</span>
                    </button>
                  )}
                </div>
              </div>
            </Form>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingProfile}
              onClick={closeEditProfileModal}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingProfile}
              disabled={isSubmittingProfile}
              onClick={handleUpdateBankInfo}
            >
              {isSubmittingProfile ? 'Đang lưu...' : 'Lưu Thay Đổi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Nộp Sản Phẩm */}
      <Dialog
        open={isDeliverableModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingDeliverable) {
            setIsDeliverableModalVisible(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>
              Nộp Sản Phẩm Media: {selectedJobForDeliverable?.title}
            </DialogTitle>
          </DialogHeader>

          <Form form={formDeliverable} layout="vertical" className="mt-1">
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
              <PortalPrefixInput
                prefixIcon={<Link2 className="size-4 text-slate-400" />}
                placeholder="https://drive.google.com/..."
              />
            </Form.Item>

            <Form.Item name="status" label="Trạng thái sản phẩm" initialValue="RAW">
              <SelectField
                options={[
                  { value: 'RAW', label: 'File gốc (RAW)' },
                  { value: 'EDITING', label: 'Đang dựng' },
                  { value: 'APPROVED', label: 'Đã hoàn thiện' },
                  { value: 'PUBLISHED', label: 'Đã đăng bài' },
                ]}
              />
            </Form.Item>

            <Form.Item name="publishedUrl" label="Link bài đăng thực tế (nếu có)">
              <PortalPrefixInput
                prefixIcon={<Globe className="size-4 text-slate-400" />}
                placeholder="https://www.tiktok.com/@uthtv/..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingDeliverable}
              onClick={() => setIsDeliverableModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingDeliverable}
              onClick={handleSubmitDeliverable}
            >
              {isSubmittingDeliverable ? 'Đang gửi...' : 'Gửi Sản Phẩm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Nhân Viên Tự Tham Gia Dự Án (Có chọn thiết bị luôn) */}
      <Dialog
        open={isJoinModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingJoin) {
            setIsJoinModalVisible(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              Tham Gia Công Việc: {selectedJobForJoin?.title || ''}
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div className="text-xs text-slate-700">
              <span>Nhân sự đăng ký: </span>
              <strong className="text-slate-900 font-bold">{currentUser?.name}</strong>
              {currentUser?.email ? (
                <span className="text-slate-500"> ({currentUser.email})</span>
              ) : null}
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 flex-shrink-0">
              Tự đăng ký (Không nhập hộ)
            </span>
          </div>

          <Form form={formJoin} layout="vertical">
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
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                      <span>
                        <strong>Ban Hậu cần / Sản xuất:</strong> Không cần chọn thiết bị máy móc.
                      </span>
                    </div>
                  );
                }
                return (
                  <Form.Item
                    name="deviceIds"
                    label="Chọn thiết bị Media cần mượn cho Job này (Tùy chọn — tối đa 1 máy)"
                  >
                    <SelectField
                      allowClear
                      showSearch
                      placeholder="Chọn 1 máy ảnh, ống kính, mic hoặc gimbal sẵn sàng trong kho (nếu cần)..."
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

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingJoin}
              onClick={() => setIsJoinModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingJoin}
              disabled={isSubmittingJoin}
              onClick={handleSelfJoinJob}
              className="!bg-emerald-600 hover:!bg-emerald-700 !border-emerald-600"
            >
              Xác Nhận Tham Gia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Check-in / Check-out Sự Kiện & Nhận Thiết Bị */}
      <Dialog
        open={checkInOutModal.open}
        onOpenChange={(open) => {
          if (!open && !isSubmittingCheckInOut) {
            setCheckInOutModal((prev) => ({ ...prev, open: false }));
          }
        }}
      >
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>
              {Boolean(
                (checkInOutModal.mode === 'EVENT_CHECKIN' &&
                  checkInOutModal.assignment?.checkInProofUrl) ||
                  (checkInOutModal.mode === 'EVENT_CHECKOUT' &&
                    checkInOutModal.assignment?.checkOutProofUrl) ||
                  (checkInOutModal.mode === 'DEVICE_CHECKIN' &&
                    checkInOutModal.deviceAssignment?.checkInProofUrl)
              )
                ? 'Đổi / Gửi Lại Ảnh Minh Chứng: '
                : ''}
              {checkInOutModal.mode === 'EVENT_CHECKIN'
                ? `Check-in Đến Sự Kiện: ${checkInOutModal.jobTitle || ''}`
                : checkInOutModal.mode === 'EVENT_CHECKOUT'
                ? `Check-out Xong Sự Kiện: ${checkInOutModal.jobTitle || ''}`
                : `Check-in Nhận Thiết Bị: ${checkInOutModal.deviceAssignment?.device?.name || ''}`}
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 space-y-1">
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
                  <FolderOpen className="size-3.5" /> Mở thư mục Google Drive của Job
                </a>
              </div>
            )}
          </div>

          <Form form={formCheckInOut} layout="vertical">
            <Form.Item
              name="proofUrl"
              label="Ảnh minh chứng Timemark"
              rules={[
                {
                  required: true,
                  message: 'Vui lòng chụp ảnh hoặc tải ảnh minh chứng Timemark!',
                },
              ]}
            >
              <ProofUploadField
                userId={currentUser?.id}
                subfolder="portal_checkin"
                driveFolderUrl={checkInOutModal.driveFolderUrl}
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
                      icon={<Crosshair />}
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
                <PortalPrefixInput
                  prefixIcon={<MapPin className="size-4 text-teal-600" />}
                  placeholder="VD: Hội trường A UTH..."
                />
              </Form.Item>
            )}
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingCheckInOut}
              onClick={() => setCheckInOutModal((prev) => ({ ...prev, open: false }))}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingCheckInOut}
              onClick={handlePortalCheckInOut}
            >
              {Boolean(
                (checkInOutModal.mode === 'EVENT_CHECKIN' &&
                  checkInOutModal.assignment?.checkInProofUrl) ||
                  (checkInOutModal.mode === 'EVENT_CHECKOUT' &&
                    checkInOutModal.assignment?.checkOutProofUrl) ||
                  (checkInOutModal.mode === 'DEVICE_CHECKIN' &&
                    checkInOutModal.deviceAssignment?.checkInProofUrl)
              )
                ? 'Lưu Ảnh Minh Chứng Mới'
                : 'Xác Nhận'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProofPreviewModal
        {...proofPreviewState}
        onOpenChange={(open) =>
          setProofPreviewState((prev) => ({ ...prev, open }))
        }
      />
    </div>
  );
};
