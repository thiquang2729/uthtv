import React, { useState, useEffect, useMemo, useRef } from 'react';
import dayjs from 'dayjs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { Form } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DataTable } from '@/components/ui/data-table';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Plus,
  Calendar,
  Video,
  MapPin,
  CheckCircle2,
  Wrench,
  RefreshCw,
  User as UserIcon,
  AlertTriangle,
  Undo2,
  Trash2,
  Pencil,
} from 'lucide-react';
import { Device, User, DeviceAssignment, DeviceMaintenanceLog } from '../../models/entities';
import { devicesApi } from '../../controllers';
import { generateAutoDeviceCode } from '../../controllers/deviceController';
import { useCatalogs } from '../../hooks';
import { ProofUploadField } from '../components/proof/ProofUploadField';
import { ProofPreviewModal } from '../components/proof/ProofPreviewModal';
import { validateDeviceCheckOutDate } from '../../utils/checkInValidation';
import './EquipmentManagement.css';

interface EquipmentManagementProps {
  currentUser: User | null;
  users: User[];
}

export const EquipmentManagement: React.FC<EquipmentManagementProps> = ({
  currentUser,
  users,
}) => {
  const { deviceCategories } = useCatalogs();
  const [devices, setDevices] = useState<Device[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<DeviceMaintenanceLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const isSubmittingReturnRef = useRef(false);
  const [isMaintenanceModalVisible, setIsMaintenanceModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);
  const [previewModalState, setPreviewModalState] = useState<{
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
  }>({
    open: false,
  });
  const [activeSubTab, setActiveSubTab] = useState<string>('list');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [form] = Form.useForm();
  const [formReturn] = Form.useForm();
  const [formMaintenance] = Form.useForm();

  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';
  const canManageAssignment = (record: any): boolean =>
    Boolean(isLeadOrAdmin || (currentUser?.id && record?.operatorId === currentUser.id));

  const getActiveBorrowedAssignment = (device: Device): DeviceAssignment | undefined =>
    device.assignments?.find((a) => a.status === 'BORROWED' && a.isActive !== false);

  const formatVND = (num: number = 0) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

  const loadData = async () => {
    setLoading(true);
    try {
      const [devList, assignList, maintList] = await Promise.all([
        devicesApi.getAll(),
        devicesApi.getAssignments(),
        devicesApi.getMaintenanceLogs(),
      ]);
      setDevices(devList);
      setAssignments(assignList);
      setMaintenanceLogs(maintList);
    } catch {
      toast.error('Không thể tải danh sách thiết bị!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleNotifNavigate = (e: Event) => {
      const custom = e as CustomEvent;
      if (custom.detail?.tab === 'devices' && custom.detail?.subTab) {
        setActiveSubTab(custom.detail.subTab);
      }
    };
    window.addEventListener('uth-notification-navigate', handleNotifNavigate);
    return () => {
      window.removeEventListener('uth-notification-navigate', handleNotifNavigate);
    };
  }, []);

  const openCreateDeviceModal = () => {
    const defaultCategory = deviceCategories[0]?.code || 'CAMERA';
    setEditingDevice(null);
    form.resetFields();
    form.setFieldsValue({
      category: defaultCategory,
      ownership: 'UTH_MEDIA',
      code: generateAutoDeviceCode(defaultCategory, devices),
    });
    setIsModalVisible(true);
  };

  const openEditDeviceModal = (device: Device) => {
    setEditingDevice(device);
    form.resetFields();
    form.setFieldsValue({
      category: device.category || 'CAMERA',
      code: device.code,
      name: device.name,
      specs: device.specs || '',
      notes: device.notes || '',
      status: device.status || 'AVAILABLE',
    });
    setIsModalVisible(true);
  };

  const handleSaveDevice = async () => {
    try {
      const values = await form.validateFields();
      const categoryCode = values.category || 'CAMERA';
      const matchedCat = deviceCategories.find((c) => c.code === categoryCode);

      if (editingDevice) {
        const updatePayload: Record<string, any> = {
          name: String(values.name || '').trim(),
          category: categoryCode,
          categoryId: matchedCat?.id || null,
          specs: values.specs?.trim() || null,
          notes: values.notes?.trim() || null,
        };
        if (editingDevice.status !== 'IN_USE' && values.status) {
          updatePayload.status = values.status;
        }
        await devicesApi.update(editingDevice.id, updatePayload);
        toast.success(`Đã cập nhật thông tin thiết bị (${editingDevice.code})!`);
      } else {
        const autoCode = values.code || generateAutoDeviceCode(categoryCode, devices);
        await devicesApi.create({
          ...values,
          ownership: 'UTH_MEDIA',
          ownerName: undefined,
          ownerId: undefined,
          code: autoCode,
          category: categoryCode,
          categoryId: matchedCat?.id || null,
        });
        toast.success(`Đã thêm thiết bị mới (${autoCode}) vào kho Media UTH!`);
      }

      setIsModalVisible(false);
      setEditingDevice(null);
      form.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(
        err.response?.data?.message ||
          err?.message ||
          (editingDevice ? 'Cập nhật thiết bị thất bại!' : 'Thêm thiết bị thất bại!')
      );
    }
  };

  const handleReportMaintenance = async () => {
    try {
      const values = await formMaintenance.validateFields();
      await devicesApi.reportMaintenance({
        deviceId: values.deviceId,
        reportedBy: currentUser?.id,
        responsibleUserId: values.responsibleUserId || undefined,
        issueDescription: values.issueDescription,
        repairCost: Number(values.repairCost) || 0,
        repairVendor: values.repairVendor || undefined,
        notes: values.notes || undefined,
      });
      toast.success('Đã ghi nhận phiếu bảo trì và chuyển trạng thái thiết bị sang Bảo trì!');
      setIsMaintenanceModalVisible(false);
      formMaintenance.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err.message || 'Không thể tạo phiếu bảo trì!');
    }
  };

  const handleUpdateMaintenanceStatus = async (
    log: DeviceMaintenanceLog,
    status: 'IN_PROGRESS' | 'FIXED' | 'CANT_FIX'
  ) => {
    try {
      await devicesApi.updateMaintenanceLog(log.id, {
        deviceId: log.deviceId,
        status,
      });
      toast.success(
        status === 'FIXED'
          ? 'Đã xác nhận hoàn tất sửa chữa! Thiết bị đã sẵn sàng tác nghiệp.'
          : 'Đã cập nhật trạng thái bảo trì!'
      );
      loadData();
    } catch {
      toast.error('Cập nhật trạng thái bảo trì thất bại!');
    }
  };

  const handleDeleteMaintenanceLog = async (id: string) => {
    try {
      await devicesApi.deleteMaintenanceLog(id);
      toast.success('Đã xóa nhật ký bảo trì!');
      loadData();
    } catch {
      toast.error('Xóa nhật ký bảo trì thất bại!');
    }
  };

  const openReturnModal = (record: any) => {
    const targetJobDate = record.job?.date || record.borrowDate;
    if (record.status === 'BORROWED' && targetJobDate) {
      const dateCheck = validateDeviceCheckOutDate(targetJobDate);
      if (!dateCheck.arrived) {
        toast.warning(dateCheck.errorMessage || 'Chưa đến ngày diễn ra sự kiện để trả máy!');
        return;
      }
    }
    setSelectedAssignment(record);
    formReturn.resetFields();
    formReturn.setFieldsValue({
      deviceCondition: record.status === 'ISSUE' ? 'MAINTENANCE' : 'AVAILABLE',
      returnNote: record.returnNote || '',
      checkInProofUrl: record.checkInProofUrl || '',
      checkOutProofUrl: record.checkOutProofUrl || '',
      location: record.checkOutLocation || record.job?.location || '',
    });
    setIsReturnModalVisible(true);
  };

  const handleReturnDevice = async () => {
    if (!selectedAssignment || isSubmittingReturnRef.current) return;
    try {
      const targetJobDate = selectedAssignment.job?.date || selectedAssignment.borrowDate;
      if (selectedAssignment.status === 'BORROWED' && targetJobDate) {
        const dateCheck = validateDeviceCheckOutDate(targetJobDate);
        if (!dateCheck.arrived) {
          toast.warning(dateCheck.errorMessage || 'Chưa đến ngày diễn ra sự kiện để trả máy!');
          return;
        }
      }

      const values = await formReturn.validateFields();
      isSubmittingReturnRef.current = true;
      setIsSubmittingReturn(true);

      const isUpdate = Boolean(selectedAssignment.checkOutProofUrl);
      await devicesApi.returnDevice(selectedAssignment.id, {
        jobDate: targetJobDate,
        deviceCondition: values.deviceCondition,
        returnNote: values.returnNote,
        checkOutProofUrl: values.checkOutProofUrl,
        checkOutLocation: values.location,
        checkInProofUrl: values.checkInProofUrl || selectedAssignment.checkInProofUrl || undefined,
        checkInLocation: values.location || selectedAssignment.checkInLocation || undefined,
        bypassLock: isLeadOrAdmin,
      });
      toast.success(
        isUpdate
          ? 'Đã cập nhật ảnh minh chứng trả thiết bị thành công!'
          : 'Đã hoàn trả thiết bị kèm minh chứng Timemark thành công!'
      );
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Hoàn trả thiết bị thất bại!');
    } finally {
      isSubmittingReturnRef.current = false;
      setIsSubmittingReturn(false);
    }
  };

  const handleDeleteDevice = async (id: string) => {
    try {
      await devicesApi.delete(id);
      toast.success('Đã xóa thiết bị!');
      loadData();
    } catch {
      toast.error('Không thể xóa thiết bị đang được sử dụng!');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <Badge variant="success">
            <CheckCircle2 className="size-3" /> Sẵn sàng trong kho
          </Badge>
        );
      case 'IN_USE':
        return (
          <Badge variant="info">
            <RefreshCw className="size-3 animate-spin" /> Đang đi Job
          </Badge>
        );
      case 'MAINTENANCE':
        return (
          <Badge variant="warning">
            <Wrench className="size-3" /> Bảo trì / Hỏng
          </Badge>
        );
      case 'RETIRED':
        return (
          <Badge variant="error">
            <AlertTriangle className="size-3" /> Ngừng sử dụng
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const mediaDevices = useMemo(
    () => devices.filter((d) => d.ownership !== 'PERSONAL'),
    [devices]
  );

  const filteredDevices = useMemo(() => {
    return mediaDevices.filter((d) => {
      const matchesCat = filterCategory === 'ALL' || d.category === filterCategory;
      return matchesCat;
    });
  }, [mediaDevices, filterCategory]);

  const categoryOptions =
    deviceCategories.length > 0
      ? deviceCategories.map((c) => ({
          value: c.code,
          label: `${c.name} (${c.code})`,
        }))
      : [
          { value: 'CAMERA', label: 'Máy ảnh / Camera (CAMERA)' },
          { value: 'LENS', label: 'Ống kính (LENS)' },
          { value: 'LIGHT', label: 'Đèn quay / Studio (LIGHT)' },
          { value: 'AUDIO', label: 'Thu âm / Micro (AUDIO)' },
          { value: 'GIMBAL', label: 'Gimbal / Chân máy (GIMBAL)' },
          { value: 'ACCESSORY', label: 'Phụ kiện khác (ACCESSORY)' },
          { value: 'OTHER_TECH', label: 'Thiết bị công nghệ khác (OTHER_TECH)' },
        ];

  const getCategoryLabel = (cat: string): string => {
    const fromDb = deviceCategories.find((c) => c.code === cat);
    const catMap: Record<string, string> = {
      CAMERA: 'Máy ảnh / Camera',
      LENS: 'Ống kính (Lens)',
      AUDIO: 'Thiết bị Âm thanh',
      MIC: 'Micro không dây',
      LIGHTING: 'Thiết bị Ánh sáng',
      LIGHT: 'Đèn quay / Studio',
      GIMBAL: 'Gimbal / Stabilizer',
      DRONE: 'Flycam / Drone',
      FLYCAM: 'Flycam Drone',
      TRIPOD: 'Chân máy Tripod',
      STORAGE: 'Thẻ nhớ / Ổ cứng',
      MEMORY_CARD: 'Thẻ nhớ',
      ACCESSORY: 'Phụ kiện khác',
      OTHER_TECH: 'Thiết bị công nghệ khác',
    };
    return catMap[cat] || fromDb?.name || cat;
  };

  const todayStr = dayjs().format('YYYY-MM-DD');

  const groupedAssignmentsByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    assignments.forEach((item) => {
      const key = (item.borrowDate || '').slice(0, 10) || 'Khác';
      const bucket = map.get(key);
      if (bucket) {
        bucket.push(item);
      } else {
        map.set(key, [item]);
      }
    });
    return Array.from(map.entries());
  }, [assignments]);

  const deviceColumns = [
    {
      title: 'Mã & Tên Thiết Bị',
      key: 'name',
      width: 245,
      render: (_: any, record: Device) => (
        <div className="eq-device-cell">
          <Badge variant="outline" className="font-mono font-bold text-[11px]">{record.code}</Badge>
          <div className="min-w-0">
            <div className="eq-device-name truncate">{record.name}</div>
            <div className="eq-device-specs truncate">
              {record.specs || 'Thiết bị tiêu chuẩn sản xuất UTH-TV'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Chủng Loại Thiết Bị',
      dataIndex: 'category',
      key: 'category',
      width: 185,
      render: (cat: string) => (
        <Badge variant="secondary">
          {getCategoryLabel(cat)}
        </Badge>
      ),
    },
    {
      title: 'Nguồn Gốc Sở Hữu',
      dataIndex: 'ownership',
      key: 'ownership',
      width: 180,
      render: () => (
        <div>
          <Badge variant="teal">TÀI SẢN MEDIA UTH</Badge>
          <div className="text-[11px] text-slate-500 mt-1">Kho Studio UTH-TV</div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái & Phụ Trách Hiện Tại',
      dataIndex: 'status',
      key: 'status',
      width: 280,
      render: (status: string, record: Device) => {
        const activeAssign = getActiveBorrowedAssignment(record);
        return (
          <div>
            {getStatusBadge(status)}
            {activeAssign ? (
              <div className="eq-active-holder-box">
                <div className="truncate">
                  <span className="text-slate-500">Sự kiện:</span>{' '}
                  <strong className="text-slate-800">{activeAssign.job?.title || 'Ca quay'}</strong>
                </div>
                <div className="truncate">
                  <span className="text-slate-500">Phụ trách:</span>{' '}
                  <strong className="text-[#007a73]">
                    {activeAssign.operator?.name || 'Thành viên Ekip'}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 mt-1">
                {status === 'AVAILABLE'
                  ? 'Sẵn sàng bàn giao cho ca quay tiếp theo'
                  : status === 'RETIRED'
                  ? 'Thiết bị đã ngừng khai thác / thanh lý'
                  : 'Đang kiểm tra kỹ thuật'}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Vị Trí Lưu Kho / Bảo Quản',
      dataIndex: 'notes',
      key: 'notes',
      width: 210,
      render: (notes: string) => (
        <span className="eq-storage-chip">
          {notes || 'Tủ thiết bị Studio Media'}
        </span>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 108,
      align: 'center' as const,
      render: (_: any, record: Device) => (
        <div className="inline-flex items-center justify-center gap-1.5">
          {isLeadOrAdmin && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEditDeviceModal(record)}
                className="border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 rounded-lg"
                aria-label="Sửa thiết bị"
                title="Chỉnh sửa thông tin thiết bị"
              >
                <Pencil className="size-3.5" />
              </Button>
              <ConfirmDialog
                title="Xóa thiết bị này khỏi danh mục?"
                description={`Bạn có chắc muốn xóa thiết bị "${record.name}" (${record.code})?`}
                onConfirm={() => handleDeleteDevice(record.id)}
                okText="Xóa"
                cancelText="Hủy"
                danger
              >
                <Button
                  variant="ghost"
                  size="icon-sm"
                  danger
                  className="border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg"
                  aria-label="Xóa thiết bị"
                >
                  <Trash2 />
                </Button>
              </ConfirmDialog>
            </>
          )}
        </div>
      ),
    },
  ];

  const assignmentColumns = [
    {
      title: 'Ngày Bàn Giao',
      dataIndex: 'borrowDate',
      key: 'borrowDate',
      width: 135,
      render: (date: string, record: any) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{date?.slice(0, 10)}</div>
          <div className="text-[11px] text-[#007a73] font-semibold mt-0.5">
            {record.shiftTime || 'Cả ngày'}
          </div>
        </div>
      ),
    },
    {
      title: 'Thiết Bị Bàn Giao',
      key: 'device',
      width: 235,
      render: (_: any, record: any) => (
        <div className="eq-device-cell">
          <Badge variant="outline" className="font-mono font-bold text-[11px]">{record.device?.code || 'TB'}</Badge>
          <div className="min-w-0">
            <div className="eq-device-name truncate">{record.device?.name}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {record.device?.ownership === 'PERSONAL' ? 'Máy cá nhân' : 'Tài sản Media UTH'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Sự Kiện / Nội Dung Job',
      key: 'job',
      width: 210,
      render: (_: any, record: any) => (
        <div>
          <div className="text-xs font-bold text-slate-800">
            {record.job?.title || 'Hoạt động sản xuất'}
          </div>
          {record.handoverNote && (
            <div className="text-[11px] text-slate-500 mt-0.5">
              Ghi chú giao: {record.handoverNote}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Nhân Sự Phụ Trách (Operator)',
      key: 'operator',
      width: 200,
      render: (_: any, record: any) => (
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-[#f0fdfa] border border-[#99f6e4] text-[#007a73] flex items-center justify-center font-bold text-xs shrink-0">
            <UserIcon className="size-3.5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-xs text-slate-800 truncate">
              {record.operator?.name}
            </div>
            <div className="text-[11px] text-slate-500">
              {record.operator?.phone || 'Thành viên Ekip'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Tình Trạng Mượn / Trả',
      key: 'status',
      width: 205,
      render: (_: any, record: any) => (
        <div className="space-y-1">
          <div>
            {record.status === 'BORROWED' ? (
              <Badge variant="info">
                <RefreshCw className="size-3 animate-spin" /> Đang giữ máy
              </Badge>
            ) : record.status === 'ISSUE' ? (
              <Badge variant="warning">
                <Wrench className="size-3" /> Báo sự cố
              </Badge>
            ) : (
              <Badge variant="success">
                <CheckCircle2 className="size-3" /> Đã hoàn trả
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 mt-1">
            {record.checkInProofUrl ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewModalState({
                    open: true,
                    url: record.checkInProofUrl,
                    title: `Nhận thiết bị: ${record.device?.name || 'Thiết bị'}`,
                    deviceName: record.device?.name,
                    operatorName: record.operator?.name,
                    timestamp: record.checkInAt || record.borrowDate,
                    type: 'DEVICE_CHECKIN',
                    location: record.checkInLocation,
                    canManageProof: false,
                  })
                }
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-300 hover:bg-sky-100 cursor-pointer"
                title="Bấm để xem ảnh Timemark lúc nhận máy"
              >
                <CheckCircle2 className="size-3" /> In: Timemark
              </button>
            ) : (
              <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200">
                Chưa có ảnh nhận
              </span>
            )}

            {record.checkOutProofUrl ? (
              <button
                type="button"
                onClick={() => {
                  const canEdit = canManageAssignment(record);
                  setPreviewModalState({
                    open: true,
                    url: record.checkOutProofUrl,
                    title: `Trả thiết bị: ${record.device?.name || 'Thiết bị'}`,
                    deviceName: record.device?.name,
                    operatorName: record.operator?.name,
                    timestamp: record.checkOutAt || record.returnDate,
                    type: 'DEVICE_CHECKOUT',
                    location: record.checkOutLocation,
                    canManageProof: canEdit,
                    onEditProof: canEdit ? () => openReturnModal(record) : undefined,
                  });
                }}
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                title={
                  canManageAssignment(record)
                    ? 'Bấm để xem ảnh Timemark lúc trả máy hoặc đổi ảnh mới'
                    : 'Bấm để xem ảnh Timemark lúc trả máy'
                }
              >
                <CheckCircle2 className="size-3" /> Out: Timemark
              </button>
            ) : null}
          </div>
          {record.returnNote && (
            <div className="text-[11px] text-slate-500 mt-0.5">
              Nhận lại: {record.returnNote}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Hoàn Trả',
      key: 'action',
      width: 145,
      align: 'center' as const,
      render: (_: any, record: any) => {
        if (!canManageAssignment(record)) {
          return <span className="text-[11px] text-slate-400">—</span>;
        }
        const isBorrowed = record.status === 'BORROWED';
        const hasOutProof = Boolean(record.checkOutProofUrl);
        return (
          <div className="flex items-center justify-center gap-1">
            {isBorrowed ? (
              <Button
                variant="default"
                size="sm"
                onClick={() => openReturnModal(record)}
                className="text-xs font-semibold"
              >
                <Undo2 data-icon="inline-start" />
                Hoàn trả
              </Button>
            ) : hasOutProof ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openReturnModal(record)}
                className="text-xs"
                title="Đổi sang ảnh mới nếu người thực hiện gửi sai ảnh"
              >
                <RefreshCw data-icon="inline-start" className="size-3" />
                Đổi ảnh trả máy
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openReturnModal(record)}
                className="text-xs"
              >
                <Undo2 data-icon="inline-start" />
                Bổ sung ảnh
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const maintenanceColumns = [
    {
      title: 'Thiết Bị Bảo Trì',
      key: 'device',
      width: 210,
      render: (_: any, record: DeviceMaintenanceLog) => {
        const dev = record.device || devices.find((d) => d.id === record.deviceId);
        return (
          <div>
            <div className="font-bold text-slate-800 text-xs">
              [{dev?.code || 'TB'}] {dev?.name || 'Thiết bị Media'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Ngày gửi: {record.sentDate || record.createdAt?.slice(0, 10)}
              {record.returnedDate ? ` → Nhận: ${record.returnedDate}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Mô Tả Sự Cố / Tình Trạng Hỏng',
      dataIndex: 'issueDescription',
      key: 'issueDescription',
      render: (desc: string, record: DeviceMaintenanceLog) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs">{desc}</div>
          {record.notes && (
            <div className="text-[11px] text-slate-500 italic mt-0.5">{record.notes}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Người Báo / Phụ Trách',
      key: 'users',
      width: 190,
      render: (_: any, record: DeviceMaintenanceLog) => {
        const rep = record.reporter || users.find((u) => u.id === record.reportedBy);
        const resp = record.responsibleUser || users.find((u) => u.id === record.responsibleUserId);
        return (
          <div className="text-xs">
            <div>
              Báo cáo: <span className="font-semibold text-slate-700">{rep?.name || 'Hệ thống'}</span>
            </div>
            {resp && (
              <div className="text-[11px] text-slate-500">
                Phụ trách: <span className="font-medium text-blue-700">{resp.name}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn Vị Sửa & Chi Phí',
      key: 'cost',
      width: 170,
      render: (_: any, record: DeviceMaintenanceLog) => (
        <div className="text-xs">
          <div className="font-bold text-rose-600">
            {record.repairCost > 0 ? formatVND(record.repairCost) : '0 đ'}
          </div>
          <div className="text-[11px] text-slate-500">
            {record.repairVendor || 'Nội bộ / Bảo hành'}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: string) => {
        if (status === 'FIXED') {
          return <Badge variant="success"><CheckCircle2 className="size-3" /> Đã khắc phục</Badge>;
        }
        if (status === 'CANT_FIX') {
          return <Badge variant="error"><AlertTriangle className="size-3" /> Không thể sửa</Badge>;
        }
        return <Badge variant="warning"><Wrench className="size-3" /> Đang sửa chữa</Badge>;
      },
    },
    {
      title: 'Thao Tác',
      key: 'action',
      width: 210,
      align: 'center' as const,
      render: (_: any, record: DeviceMaintenanceLog) => (
        <div className="inline-flex items-center justify-center gap-1">
          {isLeadOrAdmin && record.status === 'IN_PROGRESS' && (
            <>
              <Button
                variant="default"
                size="sm"
                onClick={() => handleUpdateMaintenanceStatus(record, 'FIXED')}
                className="bg-emerald-600 hover:bg-emerald-500 text-xs"
              >
                <CheckCircle2 data-icon="inline-start" />
                Đã sửa xong
              </Button>
              <ConfirmDialog
                title="Xác nhận không thể sửa chữa?"
                description="Thiết bị sẽ chuyển sang trạng thái Ngừng sử dụng (RETIRED)."
                onConfirm={() => handleUpdateMaintenanceStatus(record, 'CANT_FIX')}
                okText="Xác nhận"
                cancelText="Hủy"
                danger
              >
                <Button
                  variant="ghost"
                  danger
                  size="icon-sm"
                  aria-label="Không thể sửa"
                  title="Đánh dấu không thể sửa (Ngừng sử dụng)"
                >
                  <AlertTriangle className="size-3.5" />
                </Button>
              </ConfirmDialog>
            </>
          )}
          {isLeadOrAdmin && (
            <ConfirmDialog
              title="Xóa phiếu bảo trì này?"
              description="Thao tác này sẽ xóa bản ghi bảo trì khỏi hệ thống."
              onConfirm={() => handleDeleteMaintenanceLog(record.id)}
              okText="Xóa"
              cancelText="Hủy"
              danger
            >
              <Button variant="ghost" danger size="icon-sm" aria-label="Xóa phiếu bảo trì">
                <Trash2 />
              </Button>
            </ConfirmDialog>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="equipment-page-container flex flex-col gap-3 sm:gap-4">
      <div className="equipment-top-banner">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 pb-3 sm:pb-4 border-0 border-b border-solid border-slate-200">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#007a73] text-white flex items-center justify-center shrink-0">
              <Video className="size-4 sm:size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 m-0 leading-snug" style={{ fontFamily: 'var(--font-display)' }}>
                Quản Lý Thiết Bị Sản Xuất Media
              </h2>
              <p className="hidden sm:block text-xs text-slate-600 m-0 mt-1">
                Kho thiết bị Media UTH, Bàn giao theo Job & Tự động kiểm soát 1 thiết bị / 1 người phụ trách.
              </p>
            </div>
          </div>

          {isLeadOrAdmin && (
            <Button
              variant="default"
              onClick={openCreateDeviceModal}
              className="h-8 sm:h-9 text-xs sm:text-sm font-semibold w-full sm:w-auto"
            >
              <Plus data-icon="inline-start" />
              Thêm Thiết Bị Mới
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 pt-3 sm:pt-4">
          <div className="rounded-lg p-2.5 sm:p-3 bg-slate-50 border border-solid border-slate-200 min-w-0">
            <div className="text-[10px] sm:text-[11px] text-slate-600 font-bold uppercase tracking-wide truncate">
              Tổng Thiết Bị
            </div>
            <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {mediaDevices.length} máy
            </div>
          </div>
          <div className="rounded-lg p-2.5 sm:p-3 bg-[#ecfdf5] border border-solid border-[#6ee7b7] min-w-0">
            <div className="text-[10px] sm:text-[11px] text-emerald-800 font-bold uppercase tracking-wide truncate">
              Sẵn Sàng
            </div>
            <div className="text-base sm:text-xl font-extrabold text-emerald-900 mt-0.5 tabular-nums">
              {mediaDevices.filter((d) => d.status === 'AVAILABLE').length} máy
            </div>
          </div>
          <div className="rounded-lg p-2.5 sm:p-3 bg-[#f0f9ff] border border-solid border-[#7dd3fc] min-w-0">
            <div className="text-[10px] sm:text-[11px] text-sky-800 font-bold uppercase tracking-wide truncate">
              Đang Đi Job
            </div>
            <div className="text-base sm:text-xl font-extrabold text-sky-900 mt-0.5 tabular-nums">
              {mediaDevices.filter((d) => d.status === 'IN_USE').length} máy
            </div>
          </div>
          <div className="rounded-lg p-2.5 sm:p-3 bg-[#fffbeb] border border-solid border-[#fcd34d] min-w-0">
            <div className="text-[10px] sm:text-[11px] text-amber-800 font-bold uppercase tracking-wide truncate">
              Bảo Trì / Sửa Chữa
            </div>
            <div className="text-base sm:text-xl font-extrabold text-amber-900 mt-0.5 tabular-nums">
              {mediaDevices.filter((d) => d.status === 'MAINTENANCE').length} máy
            </div>
          </div>
        </div>
      </div>

      <div className="equipment-table-card">
        <Tabs
          value={activeSubTab}
          onValueChange={(val) => setActiveSubTab(String(val))}
          className="w-full gap-3 sm:gap-4"
        >
          <TabsList className="grid w-full grid-cols-3 sm:w-fit sm:inline-flex h-auto p-1 bg-slate-100 rounded-xl">
            <TabsTrigger value="list" className="text-[11px] sm:text-xs font-bold px-2 sm:px-3 py-1.5">
              <span className="sm:hidden">Kho Media ({mediaDevices.length})</span>
              <span className="hidden sm:inline">Danh Mục Thiết Bị Media UTH</span>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="text-[11px] sm:text-xs font-bold px-2 sm:px-3 py-1.5 gap-1">
              <span className="sm:hidden">Mượn - Trả</span>
              <span className="hidden sm:inline">Nhật Ký Mượn - Trả & Phụ Trách</span>
              {assignments.filter((a) => a.status === 'BORROWED').length > 0 && (
                <Badge variant="destructive" className="h-4 sm:h-5 min-w-[18px] px-1 text-[10px] font-bold">
                  {assignments.filter((a) => a.status === 'BORROWED').length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="maintenance" className="text-[11px] sm:text-xs font-bold px-2 sm:px-3 py-1.5 gap-1">
              <span className="sm:hidden">Bảo Trì</span>
              <span className="hidden sm:inline">Nhật Ký Bảo Trì & Sửa Chữa</span>
              {maintenanceLogs.filter((m) => m.status === 'IN_PROGRESS').length > 0 && (
                <Badge variant="warning" className="h-4 sm:h-5 min-w-[18px] px-1 text-[10px] font-bold">
                  {maintenanceLogs.filter((m) => m.status === 'IN_PROGRESS').length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* ==================== TAB 1: DANH MỤC THIẾT BỊ ==================== */}
          <TabsContent value="list">
            <div className="flex flex-col gap-3">
              {/* Bộ lọc Mobile: Select chủng loại */}
              <div className="md:hidden">
                <SelectField
                  value={filterCategory}
                  onChange={setFilterCategory}
                  className="w-full"
                  options={[
                    { value: 'ALL', label: 'Tất cả chủng loại thiết bị' },
                    ...categoryOptions,
                  ]}
                />
              </div>

              {/* Bộ lọc Desktop: Lọc theo chủng loại thiết bị */}
              <div className="hidden md:flex flex-row flex-wrap items-center gap-3">
                <SelectField
                  value={filterCategory}
                  onChange={setFilterCategory}
                  className="w-72"
                  options={[
                    { value: 'ALL', label: 'Tất cả chủng loại thiết bị' },
                    ...categoryOptions,
                  ]}
                />
              </div>

              {/* Danh sách Thẻ Thiết bị cho Mobile (< md) */}
              <div className="md:hidden">
                {loading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-center">
                    <Spinner className="size-6 text-[#007a73]" />
                    <span className="text-xs font-semibold text-slate-500">Đang tải kho thiết bị...</span>
                  </div>
                ) : filteredDevices.length === 0 ? (
                  <div className="py-10 px-4 flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
                    <Video className="size-8 text-slate-300" />
                    <div className="text-sm font-bold text-slate-700">Không có thiết bị phù hợp</div>
                    <p className="text-xs text-slate-500 m-0">Thử thay đổi bộ lọc chủng loại thiết bị.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredDevices.map((record) => {
                      const activeAssign = getActiveBorrowedAssignment(record);
                      const accentClass =
                        record.status === 'IN_USE'
                          ? 'border-l-sky-500'
                          : record.status === 'MAINTENANCE'
                          ? 'border-l-amber-500'
                          : record.status === 'RETIRED'
                          ? 'border-l-rose-500'
                          : 'border-l-emerald-500';

                      return (
                        <div
                          key={record.id}
                          className={`rounded-xl bg-white border border-solid border-slate-200 border-l-4 ${accentClass} p-3 shadow-xs space-y-2`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <Badge variant="outline" className="font-bold text-[10px] px-1.5 py-0 border border-solid border-slate-300">
                                  {record.code}
                                </Badge>
                                <Badge variant="secondary" className="text-[10px] px-2 py-0 font-semibold">
                                  {getCategoryLabel(record.category)}
                                </Badge>
                                <Badge variant="teal" className="text-[10px] px-2 py-0 font-semibold">
                                  Media UTH
                                </Badge>
                              </div>

                              <div className="text-sm font-extrabold text-slate-900 leading-snug">
                                {record.name}
                              </div>
                              {record.specs && (
                                <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                  {record.specs}
                                </div>
                              )}
                            </div>

                            {isLeadOrAdmin && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => openEditDeviceModal(record)}
                                  className="border border-solid border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 rounded-lg"
                                  aria-label="Sửa thiết bị"
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <ConfirmDialog
                                  title="Xóa thiết bị này khỏi danh mục?"
                                  description={`Bạn có chắc muốn xóa thiết bị "${record.name}" (${record.code})?`}
                                  onConfirm={() => handleDeleteDevice(record.id)}
                                  okText="Xóa"
                                  cancelText="Hủy"
                                  danger
                                >
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    danger
                                    className="border border-solid border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg"
                                    aria-label="Xóa thiết bị"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </ConfirmDialog>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-0 border-t border-solid border-slate-100 text-xs">
                            <div>{getStatusBadge(record.status)}</div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <MapPin className="size-3 text-slate-400" />
                              {record.notes || 'Tủ Studio Media'}
                            </span>
                          </div>


                          {activeAssign && (
                            <div className="rounded-lg bg-slate-50 border border-solid border-slate-200 px-2.5 py-2 text-xs space-y-0.5">
                              <div className="truncate">
                                <span className="text-slate-500">Sự kiện:</span>{' '}
                                <strong className="text-slate-800">{activeAssign.job?.title || 'Ca quay'}</strong>
                              </div>
                              <div className="truncate">
                                <span className="text-slate-500">Phụ trách:</span>{' '}
                                <strong className="text-[#007a73]">
                                  {activeAssign.operator?.name || 'Thành viên Ekip'}
                                </strong>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bảng đầy đủ cho Desktop (>= md) */}
              <div className="hidden md:block">
                <DataTable
                  dataSource={filteredDevices}
                  columns={deviceColumns}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 8 }}
                  size="middle"
                  scroll={{ x: 1120 }}
                />
              </div>
            </div>
          </TabsContent>

          {/* ==================== TAB 2: NHẬT KÝ MƯỢN - TRẢ (AGENDA TIMELINE TRÊN MOBILE) ==================== */}
          <TabsContent value="assignments">
            {/* Giao diện Lịch Agenda Mượn - Trả cho Mobile (< md) */}
            <div className="md:hidden">
              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-center">
                  <Spinner className="size-6 text-[#007a73]" />
                  <span className="text-xs font-semibold text-slate-500">Đang tải nhật ký mượn trả...</span>
                </div>
              ) : groupedAssignmentsByDate.length === 0 ? (
                <div className="py-10 px-4 flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
                  <Calendar className="size-8 text-slate-300" />
                  <div className="text-sm font-bold text-slate-700">Chưa có phiếu mượn trả thiết bị</div>
                  <p className="text-xs text-slate-500 m-0">Lịch sử bàn giao thiết bị theo ngày sẽ xuất hiện tại đây.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedAssignmentsByDate.map(([dateKey, dayItems]) => {
                    const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey);
                    const d = isValidDate ? dayjs(dateKey) : null;
                    const isToday = dateKey === todayStr;
                    const shortWeekday = d ? (d.day() === 0 ? 'CN' : `T${d.day() + 1}`) : '--';
                    const fullDateLabel = d
                      ? `${d.day() === 0 ? 'Chủ Nhật' : `Thứ ${d.day() + 1}`}, ${d.format('DD/MM/YYYY')}`
                      : dateKey;

                    return (
                      <div key={dateKey} className="space-y-2.5">
                        {/* Header Ngày kiểu Lịch Agenda */}
                        <div className="flex items-center gap-2.5 px-0.5">
                          <div
                            className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 border border-solid shadow-xs ${
                              isToday
                                ? 'bg-[#007a73] text-white border-[#005f5a]'
                                : 'bg-white text-slate-800 border-slate-200'
                            }`}
                          >
                            <span
                              className={`text-[9px] font-bold uppercase leading-none ${
                                isToday ? 'text-teal-100' : 'text-slate-400'
                              }`}
                            >
                              {shortWeekday}
                            </span>
                            <span className="text-sm font-extrabold leading-tight tabular-nums">
                              {d ? d.format('DD') : '•'}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900">
                                {fullDateLabel}
                              </span>
                              {isToday && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#007a73] border border-solid border-teal-200">
                                  Hôm nay
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {dayItems.length} lượt bàn giao thiết bị
                            </div>
                          </div>
                        </div>

                        {/* Thẻ từng lượt bàn giao trong ngày */}
                        <div className="space-y-2.5">
                          {dayItems.map((record) => {
                            const isBorrowed = record.status === 'BORROWED';
                            const isIssue = record.status === 'ISSUE';
                            const canManage = canManageAssignment(record);

                            return (
                              <div
                                key={record.id}
                                className={`rounded-xl bg-white border border-solid border-slate-200 border-l-4 ${
                                  isBorrowed
                                    ? 'border-l-sky-500'
                                    : isIssue
                                    ? 'border-l-amber-500'
                                    : 'border-l-emerald-500'
                                } p-3 shadow-xs space-y-2`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                      <Badge variant="outline" className="font-bold text-[10px] px-1.5 py-0 border border-solid border-slate-300">
                                        {record.device?.code || 'TB'}
                                      </Badge>
                                      <span className="text-[11px] font-semibold text-[#007a73]">
                                        {record.shiftTime || 'Cả ngày'}
                                      </span>
                                    </div>
                                    <div className="text-sm font-extrabold text-slate-900 leading-snug">
                                      {record.device?.name || 'Thiết bị Media'}
                                    </div>
                                  </div>

                                  <div className="shrink-0">
                                    {isBorrowed ? (
                                      <Badge variant="info" className="text-[10px]">
                                        <RefreshCw className="size-3 animate-spin" /> Đang giữ
                                      </Badge>
                                    ) : isIssue ? (
                                      <Badge variant="warning" className="text-[10px]">
                                        <Wrench className="size-3" /> Báo sự cố
                                      </Badge>
                                    ) : (
                                      <Badge variant="success" className="text-[10px]">
                                        <CheckCircle2 className="size-3" /> Đã trả
                                      </Badge>
                                    )}
                                  </div>
                                </div>

                                <div className="rounded-lg bg-slate-50 border border-solid border-slate-200/80 px-2.5 py-2 text-xs space-y-1">
                                  <div className="truncate">
                                    <span className="text-slate-500">Job:</span>{' '}
                                    <strong className="text-slate-800">
                                      {record.job?.title || 'Hoạt động sản xuất'}
                                    </strong>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate">
                                      <span className="text-slate-500">Phụ trách:</span>{' '}
                                      <strong className="text-[#007a73]">
                                        {record.operator?.name || 'Thành viên'}
                                      </strong>
                                    </span>
                                    {record.operator?.phone && (
                                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                                        {record.operator.phone}
                                      </span>
                                    )}
                                  </div>
                                  {record.handoverNote && (
                                    <div className="text-[11px] text-slate-500">
                                      Giao: {record.handoverNote}
                                    </div>
                                  )}
                                  {record.returnNote && (
                                    <div className="text-[11px] text-emerald-700">
                                      Nhận lại: {record.returnNote}
                                    </div>
                                  )}
                                  {/* Minh chứng Timemark (In / Out) */}
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    {record.checkInProofUrl ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewModalState({
                                            open: true,
                                            url: record.checkInProofUrl,
                                            title: `Nhận thiết bị: ${record.device?.name || 'Thiết bị'}`,
                                            deviceName: record.device?.name,
                                            operatorName: record.operator?.name,
                                            timestamp: record.checkInAt || record.borrowDate,
                                            type: 'DEVICE_CHECKIN',
                                            location: record.checkInLocation,
                                            canManageProof: false,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-300 hover:bg-sky-100 cursor-pointer"
                                        title="Bấm để xem ảnh Timemark lúc nhận máy"
                                      >
                                        <CheckCircle2 className="size-3" /> In: Timemark
                                      </button>
                                    ) : (
                                      <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200">
                                        Chưa có ảnh nhận
                                      </span>
                                    )}

                                    {record.checkOutProofUrl ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewModalState({
                                            open: true,
                                            url: record.checkOutProofUrl,
                                            title: `Trả thiết bị: ${record.device?.name || 'Thiết bị'}`,
                                            deviceName: record.device?.name,
                                            operatorName: record.operator?.name,
                                            timestamp: record.checkOutAt || record.returnDate,
                                            type: 'DEVICE_CHECKOUT',
                                            location: record.checkOutLocation,
                                            canManageProof: canManage,
                                            onEditProof: canManage ? () => openReturnModal(record) : undefined,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                                        title={
                                          canManage
                                            ? 'Bấm để xem ảnh Timemark lúc trả máy hoặc đổi ảnh mới'
                                            : 'Bấm để xem ảnh Timemark lúc trả máy'
                                        }
                                      >
                                        <CheckCircle2 className="size-3" /> Out: Timemark
                                      </button>
                                    ) : null}
                                  </div>
                                </div>

                                {canManage && (
                                  <div className="pt-1 flex justify-end">
                                    {isBorrowed ? (
                                      <Button
                                        variant="default"
                                        size="sm"
                                        onClick={() => openReturnModal(record)}
                                        className="h-8 w-full sm:w-auto text-xs font-semibold"
                                      >
                                        <Undo2 data-icon="inline-start" />
                                        Hoàn trả thiết bị
                                      </Button>
                                    ) : record.checkOutProofUrl ? (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openReturnModal(record)}
                                        className="h-8 w-full sm:w-auto text-xs font-semibold"
                                        title="Đổi sang ảnh mới nếu người thực hiện gửi sai ảnh"
                                      >
                                        <RefreshCw data-icon="inline-start" className="size-3" />
                                        Đổi ảnh trả máy
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openReturnModal(record)}
                                        className="h-8 w-full sm:w-auto text-xs font-semibold"
                                      >
                                        <Undo2 data-icon="inline-start" />
                                        Bổ sung Timemark
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bảng đầy đủ cho Desktop (>= md) */}
            <div className="hidden md:block">
              <DataTable
                dataSource={assignments}
                columns={assignmentColumns}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 8 }}
                size="middle"
                scroll={{ x: 1060 }}
              />
            </div>
          </TabsContent>

          {/* ==================== TAB 3: NHẬT KÝ BẢO TRÌ & SỬA CHỮA ==================== */}
          <TabsContent value="maintenance">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs text-slate-600">
                  Tổng chi phí sửa chữa:{' '}
                  <strong className="text-rose-600 tabular-nums">
                    {formatVND(maintenanceLogs.reduce((s, m) => s + (m.repairCost || 0), 0))}
                  </strong>
                </div>
                {isLeadOrAdmin && (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => {
                      formMaintenance.resetFields();
                      setIsMaintenanceModalVisible(true);
                    }}
                    className="h-8 text-xs font-semibold w-full sm:w-auto"
                  >
                    <Wrench data-icon="inline-start" />
                    + Báo Cáo Bảo Trì / Hỏng Hóc
                  </Button>
                )}
              </div>

              {/* Thẻ Bảo trì cho Mobile (< md) */}
              <div className="md:hidden">
                {loading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-center">
                    <Spinner className="size-6 text-[#007a73]" />
                    <span className="text-xs font-semibold text-slate-500">Đang tải nhật ký bảo trì...</span>
                  </div>
                ) : maintenanceLogs.length === 0 ? (
                  <div className="py-10 px-4 flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
                    <CheckCircle2 className="size-8 text-emerald-400" />
                    <div className="text-sm font-bold text-slate-700">Chưa có thiết bị nào đang bảo trì</div>
                    <p className="text-xs text-slate-500 m-0">Toàn bộ thiết bị trong kho đang hoạt động ổn định.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {maintenanceLogs.map((record) => {
                      const dev = record.device || devices.find((d) => d.id === record.deviceId);
                      const rep = record.reporter || users.find((u) => u.id === record.reportedBy);
                      const resp =
                        record.responsibleUser ||
                        users.find((u) => u.id === record.responsibleUserId);

                      const accentClass =
                        record.status === 'FIXED'
                          ? 'border-l-emerald-500'
                          : record.status === 'CANT_FIX'
                          ? 'border-l-rose-500'
                          : 'border-l-amber-500';

                      return (
                        <div
                          key={record.id}
                          className={`rounded-xl bg-white border border-solid border-slate-200 border-l-4 ${accentClass} p-3 shadow-xs space-y-2`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 leading-snug">
                                [{dev?.code || 'TB'}] {dev?.name || 'Thiết bị Media'}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                Gửi: {record.sentDate || record.createdAt?.slice(0, 10)}
                                {record.returnedDate ? ` → Nhận: ${record.returnedDate}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {record.status === 'FIXED' ? (
                                <Badge variant="success" className="text-[10px]">
                                  <CheckCircle2 className="size-3" /> Đã sửa
                                </Badge>
                              ) : record.status === 'CANT_FIX' ? (
                                <Badge variant="error" className="text-[10px]">
                                  <AlertTriangle className="size-3" /> Hỏng hẳn
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="text-[10px]">
                                  <Wrench className="size-3" /> Đang sửa
                                </Badge>
                              )}

                              {isLeadOrAdmin && (
                                <ConfirmDialog
                                  title="Xóa phiếu bảo trì này?"
                                  description="Thao tác này sẽ xóa bản ghi bảo trì khỏi hệ thống."
                                  onConfirm={() => handleDeleteMaintenanceLog(record.id)}
                                  okText="Xóa"
                                  cancelText="Hủy"
                                  danger
                                >
                                  <Button variant="ghost" danger size="icon-sm" aria-label="Xóa phiếu bảo trì">
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </ConfirmDialog>
                              )}
                            </div>
                          </div>

                          <div className="rounded-lg bg-slate-50 border border-solid border-slate-200/80 px-2.5 py-2 text-xs space-y-1">
                            <div className="font-semibold text-slate-800">{record.issueDescription}</div>
                            {record.notes && (
                              <div className="text-[11px] text-slate-500 italic">{record.notes}</div>
                            )}
                            <div className="pt-1 border-0 border-t border-solid border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                              <span>
                                Báo: <strong>{rep?.name || 'Hệ thống'}</strong>
                                {resp ? ` · Phụ trách: ${resp.name}` : ''}
                              </span>
                              <span className="font-bold text-rose-600 tabular-nums">
                                {record.repairCost > 0 ? formatVND(record.repairCost) : '0 đ'}
                              </span>
                            </div>
                          </div>

                          {isLeadOrAdmin && record.status === 'IN_PROGRESS' && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => handleUpdateMaintenanceStatus(record, 'FIXED')}
                                className="flex-1 h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <CheckCircle2 data-icon="inline-start" />
                                Xác nhận Đã sửa xong
                              </Button>
                              <ConfirmDialog
                                title="Xác nhận không thể sửa chữa?"
                                description="Thiết bị sẽ chuyển sang trạng thái Ngừng sử dụng (RETIRED)."
                                onConfirm={() => handleUpdateMaintenanceStatus(record, 'CANT_FIX')}
                                okText="Xác nhận"
                                cancelText="Hủy"
                                danger
                              >
                                <Button
                                  variant="outline"
                                  size="sm"
                                  danger
                                  className="h-8 text-xs font-semibold shrink-0"
                                >
                                  <AlertTriangle data-icon="inline-start" className="size-3.5" />
                                  Hỏng hẳn
                                </Button>
                              </ConfirmDialog>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bảng đầy đủ cho Desktop (>= md) */}
              <div className="hidden md:block">
                <DataTable
                  dataSource={maintenanceLogs}
                  columns={maintenanceColumns}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 8 }}
                  size="middle"
                  scroll={{ x: 900 }}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog Thêm / Chỉnh Sửa Thiết Bị */}
      <Dialog
        open={isModalVisible}
        onOpenChange={(nextOpen) => {
          setIsModalVisible(nextOpen);
          if (!nextOpen) {
            setEditingDevice(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              {editingDevice
                ? `Cập Nhật Thiết Bị (${editingDevice.code})`
                : 'Thêm Thiết Bị Sản Xuất Mới'}
            </DialogTitle>
          </DialogHeader>

          <Form form={form} layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item
                name="category"
                label="Phân loại thiết bị"
                rules={[{ required: true, message: 'Vui lòng chọn phân loại thiết bị!' }]}
              >
                <SelectField
                  placeholder="Chọn chủng loại"
                  onChange={(newCat) => {
                    if (!editingDevice) {
                      form.setFieldsValue({
                        code: generateAutoDeviceCode(newCat, devices),
                      });
                    }
                  }}
                  options={categoryOptions}
                />
              </Form.Item>

              <Form.Item
                name="code"
                label={editingDevice ? 'Mã thiết bị' : 'Mã thiết bị (Tự động cấp)'}
              >
                <Input
                  disabled
                  className="h-8 text-xs font-mono font-bold text-[#007a73] bg-slate-50"
                  placeholder="Tự động tạo theo phân loại..."
                />
              </Form.Item>
            </div>

            <Form.Item
              name="name"
              label="Tên model thiết bị"
              rules={[{ required: true, message: 'Nhập tên thiết bị!' }]}
            >
              <Input
                className="h-8 text-xs"
                placeholder="VD: Sony FX3, DJI RS3 Pro Gimbal..."
              />
            </Form.Item>

            {editingDevice && (
              <Form.Item name="status" label="Trạng thái thiết bị">
                <SelectField
                  disabled={editingDevice.status === 'IN_USE'}
                  options={[
                    { value: 'AVAILABLE', label: 'Sẵn sàng trong kho' },
                    ...(editingDevice.status === 'IN_USE'
                      ? [{ value: 'IN_USE', label: 'Đang đi Job (Trả máy để đổi trạng thái)' }]
                      : []),
                    { value: 'MAINTENANCE', label: 'Bảo trì / Hỏng' },
                    { value: 'RETIRED', label: 'Ngừng sử dụng / Thanh lý' },
                  ]}
                />
              </Form.Item>
            )}

            <div className="p-3 rounded-xl bg-teal-50/80 border border-teal-200 text-teal-900 text-xs flex items-center justify-between mb-3 shadow-xs">
              <span className="flex items-center gap-1.5 font-medium">
                🏢 Nguồn gốc thiết bị: <strong className="text-[#007a73] font-bold">Media UTH (Kho tài sản chung)</strong>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#007a73] text-white shadow-xs">
                100% MEDIA UTH
              </span>
            </div>

            <Form.Item name="specs" label="Thông số kỹ thuật / Lens đi kèm">
              <Input
                className="h-8 text-xs"
                placeholder="Cảm biến, ngàm ống kính, phụ kiện đi kèm..."
              />
            </Form.Item>

            <Form.Item name="notes" label="Vị trí lưu kho">
              <Input
                className="h-8 text-xs"
                placeholder="Tủ A, phòng Studio Media..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsModalVisible(false);
                setEditingDevice(null);
              }}
            >
              Hủy
            </Button>
            <Button variant="default" onClick={handleSaveDevice}>
              {editingDevice ? 'Lưu Thay Đổi' : 'Lưu Thiết Bị'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Hoàn Trả Thiết Bị */}
      <Dialog open={isReturnModalVisible} onOpenChange={setIsReturnModalVisible}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              {selectedAssignment?.checkOutProofUrl
                ? `Đổi / Cập Nhật Ảnh Trả Máy: ${selectedAssignment?.device?.name || 'Thiết bị'}`
                : `Xác Nhận Hoàn Trả: ${selectedAssignment?.device?.name || 'Thiết bị'}`}
            </DialogTitle>
          </DialogHeader>

          {/* Hộp tóm tắt thông tin thiết bị & Job */}
          {selectedAssignment && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 text-sm">
                  [{selectedAssignment.device?.code || 'TB'}] {selectedAssignment.device?.name}
                </span>
                <Badge
                  variant={
                    selectedAssignment.status === 'BORROWED'
                      ? 'info'
                      : selectedAssignment.status === 'ISSUE'
                      ? 'warning'
                      : 'success'
                  }
                  className="text-[10px]"
                >
                  {selectedAssignment.status === 'BORROWED'
                    ? 'Đang giữ máy'
                    : selectedAssignment.status === 'ISSUE'
                    ? 'Báo sự cố'
                    : 'Đã hoàn trả'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-600">
                <div>
                  <span className="text-slate-400">Job:</span>{' '}
                  <strong className="text-slate-700">
                    {selectedAssignment.job?.title || 'Job sản xuất'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Ngày mượn:</span>{' '}
                  <strong className="text-slate-700">
                    {selectedAssignment.job?.date
                      ? dayjs(selectedAssignment.job.date).format('DD/MM/YYYY')
                      : selectedAssignment.borrowDate
                      ? dayjs(selectedAssignment.borrowDate).format('DD/MM/YYYY')
                      : 'Hôm nay'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Người mượn:</span>{' '}
                  <strong className="text-[#007a73]">
                    {selectedAssignment.operator?.name || 'Thành viên'}
                  </strong>
                  {selectedAssignment.operator?.phone && (
                    <span className="text-[11px] text-slate-400 ml-1">
                      ({selectedAssignment.operator.phone})
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400">Minh chứng In:</span>{' '}
                  {selectedAssignment.checkInProofUrl ? (
                    <span className="text-sky-700 font-semibold">✓ Đã có ảnh nhận máy</span>
                  ) : (
                    <span className="text-slate-400">Chưa có</span>
                  )}
                </div>
              </div>
            </div>
          )}

          <Form form={formReturn} layout="vertical">
            {!selectedAssignment?.checkInProofUrl && (
              <Form.Item
                name="checkInProofUrl"
                label="Ảnh minh chứng Timemark lúc NHẬN thiết bị (bổ sung nếu có)"
              >
                <ProofUploadField
                  userId={selectedAssignment?.operatorId || selectedAssignment?.userId || currentUser?.id}
                  subfolder="device_checkin"
                  driveFolderUrl={selectedAssignment?.job?.driveFolderUrl}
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
                  message: 'Vui lòng chụp ảnh hoặc tải ảnh minh chứng Timemark lúc trả thiết bị!',
                },
              ]}
            >
              <ProofUploadField
                userId={selectedAssignment?.operatorId || selectedAssignment?.userId || currentUser?.id}
                subfolder="checkins"
                driveFolderUrl={selectedAssignment?.job?.driveFolderUrl}
                placeholder="Dán link Drive hoặc tải ảnh minh chứng trả máy..."
              />
            </Form.Item>

            <Form.Item name="location" label="Vị trí bàn giao trả máy">
              <Input className="h-8 text-xs" placeholder="VD: Phòng Studio Media UTH..." />
            </Form.Item>

            <Form.Item
              name="deviceCondition"
              label="Tình trạng máy sau khi sử dụng"
              initialValue="AVAILABLE"
            >
              <SelectField
                options={[
                  { value: 'AVAILABLE', label: 'Bình thường, sẵn sàng cho Job tiếp theo' },
                  { value: 'MAINTENANCE', label: 'Có dấu hiệu hỏng hóc / Cần bảo trì' },
                ]}
              />
            </Form.Item>

            <Form.Item name="returnNote" label="Ghi chú khi nhận lại máy">
              <Textarea rows={3} placeholder="Kiểm tra pin, thẻ nhớ, thân máy và ống kính..." />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsReturnModalVisible(false)}
              disabled={isSubmittingReturn}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              onClick={handleReturnDevice}
              loading={isSubmittingReturn}
              disabled={isSubmittingReturn}
            >
              {selectedAssignment?.checkOutProofUrl ? 'Cập Nhật Ảnh Mới' : 'Xác Nhận Hoàn Trả'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Báo Cáo Bảo Trì */}
      <Dialog open={isMaintenanceModalVisible} onOpenChange={setIsMaintenanceModalVisible}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>
              Báo Cáo Bảo Trì / Sự Cố Thiết Bị (Device Maintenance Log)
            </DialogTitle>
          </DialogHeader>

          <Form form={formMaintenance} layout="vertical">
            <Form.Item
              name="deviceId"
              label="Thiết bị gặp sự cố / cần bảo dưỡng"
              rules={[{ required: true, message: 'Vui lòng chọn thiết bị!' }]}
            >
              <SelectField
                showSearch
                placeholder="Chọn thiết bị trong danh mục"
                options={mediaDevices.map((d) => ({
                  value: d.id,
                  label: `[${d.code}] ${d.name} (${d.status})`,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="issueDescription"
              label="Mô tả chi tiết sự cố / hạng mục bảo trì"
              rules={[{ required: true, message: 'Vui lòng nhập mô tả sự cố!' }]}
            >
              <Textarea
                rows={2}
                placeholder="VD: Kẹt màn trập, lỗi chân kết nối mic, vệ sinh cảm biến..."
              />
            </Form.Item>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item name="responsibleUserId" label="Nhân sự liên quan / phụ trách">
                <SelectField
                  allowClear
                  showSearch
                  placeholder="Chọn nhân sự (nếu có)"
                  options={users
                    .filter((u) => u.isActive !== false)
                    .map((u) => ({
                      value: u.id,
                      label: `${u.name} (${u.department})`,
                    }))}
                />
              </Form.Item>

              <Form.Item name="repairCost" label="Chi phí sửa chữa dự kiến (VNĐ)" initialValue={0}>
                <NumberInput
                  min={0}
                  step={50000}
                  thousandSeparator
                  addonAfter="₫"
                />
              </Form.Item>
            </div>

            <Form.Item name="repairVendor" label="Đơn vị sửa chữa / Trung tâm bảo hành">
              <Input
                className="h-8 text-xs"
                placeholder="VD: Sony Center, Giang Duy Đạt, Tự bảo dưỡng tại Studio..."
              />
            </Form.Item>

            <Form.Item name="notes" label="Ghi chú biên nhận / hẹn trả">
              <Input
                className="h-8 text-xs"
                placeholder="Số phiếu bảo hành, ngày hẹn lấy máy..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMaintenanceModalVisible(false)}>
              Hủy
            </Button>
            <Button variant="default" onClick={handleReportMaintenance}>
              Ghi Nhận Bảo Trì
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal xem trước & kiểm tra ảnh minh chứng Timemark */}
      <ProofPreviewModal
        {...previewModalState}
        onOpenChange={(open) =>
          setPreviewModalState((prev) => ({ ...prev, open }))
        }
      />
    </div>
  );
};
