import React, { useState, useEffect } from 'react';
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
import { toast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Plus,
  CheckCircle2,
  Wrench,
  RefreshCw,
  User as UserIcon,
  AlertTriangle,
  Undo2,
  Trash2,
} from 'lucide-react';
import { Device, User, DeviceMaintenanceLog } from '../../models/entities';
import { devicesApi } from '../../controllers';
import { generateAutoDeviceCode } from '../../controllers/deviceController';
import { useCatalogs } from '../../hooks';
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
  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [isMaintenanceModalVisible, setIsMaintenanceModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<string>('list');
  const [filterOwnership, setFilterOwnership] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [form] = Form.useForm();
  const [formReturn] = Form.useForm();
  const [formMaintenance] = Form.useForm();

  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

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

  const handleCreateDevice = async () => {
    try {
      const values = await form.validateFields();
      const categoryCode = values.category || 'CAMERA';
      const autoCode = values.code || generateAutoDeviceCode(categoryCode, devices);
      const matchedCat = deviceCategories.find((c) => c.code === categoryCode);
      await devicesApi.create({
        ...values,
        code: autoCode,
        category: categoryCode,
        categoryId: matchedCat?.id || null,
      });
      toast.success(`Đã thêm thiết bị mới (${autoCode}) vào danh mục!`);
      setIsModalVisible(false);
      form.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err.response?.data?.message || err?.message || 'Thêm thiết bị thất bại!');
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

  const handleReturnDevice = async () => {
    if (!selectedAssignment) return;
    try {
      const values = await formReturn.validateFields();
      await devicesApi.returnDevice(selectedAssignment.id, {
        deviceCondition: values.deviceCondition,
        returnNote: values.returnNote,
        checkOutProofUrl: values.checkOutProofUrl,
        checkOutLocation: values.location,
        checkInProofUrl: !selectedAssignment.checkInProofUrl ? values.checkInProofUrl : undefined,
        checkInLocation: !selectedAssignment.checkInProofUrl ? values.location : undefined,
      });
      toast.success('Đã hoàn trả thiết bị kèm minh chứng Timemark thành công!');
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Hoàn trả thiết bị thất bại!');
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
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const filteredDevices = devices.filter((d) => {
    const matchesOwner = filterOwnership === 'ALL' || d.ownership === filterOwnership;
    const matchesCat = filterCategory === 'ALL' || d.category === filterCategory;
    return matchesOwner && matchesCat;
  });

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
        ];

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
      render: (cat: string) => {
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
        };
        return (
          <Badge variant="secondary">
            {catMap[cat] || fromDb?.name || cat}
          </Badge>
        );
      },
    },
    {
      title: 'Nguồn Gốc Sở Hữu',
      dataIndex: 'ownership',
      key: 'ownership',
      width: 190,
      render: (own: string, record: Device) => (
        <div>
          {own === 'PERSONAL' ? (
            <div>
              <Badge variant="purple">Cá nhân</Badge>
              <div className="text-[11px] text-slate-600 mt-1">
                Chủ máy:{' '}
                <strong className="text-slate-800">
                  {record.ownerName || record.owner?.name || 'Thành viên'}
                </strong>
              </div>
            </div>
          ) : (
            <div>
              <Badge variant="teal">CÔNG TY / MEDIA UTH</Badge>
              <div className="text-[11px] text-slate-500 mt-1">Tài sản CLB / Studio</div>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng Thái & Phụ Trách Hiện Tại',
      dataIndex: 'status',
      key: 'status',
      width: 280,
      render: (status: string, record: Device) => {
        const activeAssign = record.assignments?.[0];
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
      title: 'Xóa',
      key: 'actions',
      width: 68,
      align: 'center' as const,
      render: (_: any, record: Device) => (
        <div>
          {isLeadOrAdmin && (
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
      width: 165,
      render: (_: any, record: any) => (
        <div>
          {record.status === 'BORROWED' ? (
            <Badge variant="info">
              <RefreshCw className="size-3 animate-spin" /> Đang giữ máy
            </Badge>
          ) : (
            <Badge variant="success">
              <CheckCircle2 className="size-3" /> Đã hoàn trả
            </Badge>
          )}
          {record.returnNote && (
            <div className="text-[11px] text-slate-500 mt-1">
              Nhận lại: {record.returnNote}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Hoàn Trả',
      key: 'action',
      width: 135,
      align: 'center' as const,
      render: (_: any, record: any) => (
        <div>
          {record.status === 'BORROWED' || !record.checkOutProofUrl ? (
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setSelectedAssignment(record);
                formReturn.setFieldsValue({
                  deviceCondition: record.status === 'ISSUE' ? 'MAINTENANCE' : 'AVAILABLE',
                  returnNote: record.returnNote || '',
                  checkInProofUrl: record.checkInProofUrl || '',
                  checkOutProofUrl: record.checkOutProofUrl || '',
                  location: record.checkOutLocation || record.job?.location || '',
                });
                setIsReturnModalVisible(true);
              }}
              className="text-xs"
            >
              <Undo2 data-icon="inline-start" />
              {record.status === 'BORROWED' ? 'Hoàn trả' : 'Bổ sung Timemark'}
            </Button>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium">Đã xong</span>
          )}
        </div>
      ),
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
      width: 150,
      align: 'center' as const,
      render: (_: any, record: DeviceMaintenanceLog) => (
        <div className="inline-flex items-center justify-center gap-1">
          {isLeadOrAdmin && record.status === 'IN_PROGRESS' && (
            <Button
              variant="default"
              size="sm"
              onClick={() => handleUpdateMaintenanceStatus(record, 'FIXED')}
              className="bg-emerald-600 hover:bg-emerald-500 text-xs"
            >
              <CheckCircle2 data-icon="inline-start" />
              Đã sửa xong
            </Button>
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
    <div className="equipment-page-container flex flex-col gap-4">
      <div className="equipment-top-banner">
        <div className="equipment-banner-content">
          <div className="min-w-0">
            <h2 className="equipment-banner-title">
              Quản Lý Thiết Bị Sản Xuất Media UTH-TV
            </h2>
            <p className="equipment-banner-subtitle">
              Phân loại Nguồn gốc (Cá nhân vs Media UTH), Bàn giao theo Job & Tự động kiểm soát 1 thiết bị / 1 người phụ trách.
            </p>
          </div>

          {isLeadOrAdmin && (
            <Button
              variant="default"
              onClick={() => {
                const defaultCategory = deviceCategories[0]?.code || 'CAMERA';
                form.resetFields();
                form.setFieldsValue({
                  category: defaultCategory,
                  ownership: 'UTH_MEDIA',
                  code: generateAutoDeviceCode(defaultCategory, devices),
                });
                setIsModalVisible(true);
              }}
              className="font-semibold w-full sm:w-auto"
            >
              <Plus data-icon="inline-start" />
              Thêm Thiết Bị Mới
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-200">
          <div className="rounded-lg p-3 bg-slate-50 border border-slate-300">
            <div className="text-[11px] text-slate-600 font-bold uppercase tracking-wide">Tổng Thiết Bị Media</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{devices.length}</div>
          </div>
          <div className="rounded-lg p-3 bg-[#ecfdf5] border border-[#6ee7b7]">
            <div className="text-[11px] text-emerald-800 font-bold uppercase tracking-wide">Sẵn Sàng Tác Nghiệp</div>
            <div className="text-xl font-black text-emerald-900 mt-0.5">
              {devices.filter((d) => d.status === 'AVAILABLE').length}
            </div>
          </div>
          <div className="rounded-lg p-3 bg-[#f0f9ff] border border-[#7dd3fc]">
            <div className="text-[11px] text-sky-800 font-bold uppercase tracking-wide">Đang Được Mượn Làm Job</div>
            <div className="text-xl font-black text-sky-900 mt-0.5">
              {devices.filter((d) => d.status === 'IN_USE').length}
            </div>
          </div>
          <div className="rounded-lg p-3 bg-[#fffbeb] border border-[#fcd34d]">
            <div className="text-[11px] text-amber-800 font-bold uppercase tracking-wide">Thiết Bị Cá Nhân</div>
            <div className="text-xl font-black text-amber-900 mt-0.5">
              {devices.filter((d) => d.ownership === 'PERSONAL').length}
            </div>
          </div>
        </div>
      </div>

      <div className="equipment-table-card">
        <Tabs
          value={activeSubTab}
          onValueChange={(val) => setActiveSubTab(String(val))}
          className="w-full gap-4"
        >
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="list" className="text-xs font-semibold">
              Danh Mục Máy Móc & Nguồn Gốc
            </TabsTrigger>
            <TabsTrigger value="assignments" className="text-xs font-semibold">
              <span>Nhật Ký Mượn - Trả & Phụ Trách</span>
              {assignments.filter((a) => a.status === 'BORROWED').length > 0 && (
                <Badge variant="destructive" className="h-5 min-w-[20px] px-1.5 text-[11px] font-bold">
                  {assignments.filter((a) => a.status === 'BORROWED').length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="maintenance" className="text-xs font-semibold">
              <span>Nhật Ký Bảo Trì & Sửa Chữa</span>
              {maintenanceLogs.filter((m) => m.status === 'IN_PROGRESS').length > 0 && (
                <Badge variant="warning" className="h-5 min-w-[20px] px-1.5 text-[11px] font-bold">
                  {maintenanceLogs.filter((m) => m.status === 'IN_PROGRESS').length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <SelectField
                  value={filterOwnership}
                  onChange={setFilterOwnership}
                  className="w-full sm:w-52"
                  options={[
                    { value: 'ALL', label: 'Tất cả nguồn gốc sở hữu' },
                    { value: 'UTH_MEDIA', label: 'Media UTH' },
                    { value: 'PERSONAL', label: 'Cá nhân' },
                  ]}
                />

                <SelectField
                  value={filterCategory}
                  onChange={setFilterCategory}
                  className="w-full sm:w-56"
                  options={[
                    { value: 'ALL', label: 'Tất cả chủng loại thiết bị' },
                    ...categoryOptions,
                  ]}
                />
              </div>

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
          </TabsContent>

          <TabsContent value="assignments">
            <DataTable
              dataSource={assignments}
              columns={assignmentColumns}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 8 }}
              size="middle"
              scroll={{ x: 1060 }}
            />
          </TabsContent>

          <TabsContent value="maintenance">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  Tổng chi phí sửa chữa đã ghi nhận:{' '}
                  <strong className="text-rose-600">
                    {formatVND(maintenanceLogs.reduce((s, m) => s + (m.repairCost || 0), 0))}
                  </strong>
                </div>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    formMaintenance.resetFields();
                    setIsMaintenanceModalVisible(true);
                  }}
                >
                  <Wrench data-icon="inline-start" />
                  + Báo Cáo Bảo Trì / Hỏng Hóc
                </Button>
              </div>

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
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog Thêm Thiết Bị */}
      <Dialog open={isModalVisible} onOpenChange={setIsModalVisible}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>Thêm Thiết Bị Sản Xuất Mới</DialogTitle>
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
                    form.setFieldsValue({
                      code: generateAutoDeviceCode(newCat, devices),
                    });
                  }}
                  options={categoryOptions}
                />
              </Form.Item>

              <Form.Item name="code" label="Mã thiết bị (Tự động cấp)">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item
                name="ownership"
                label="Phân loại Nguồn gốc"
                rules={[{ required: true }]}
                initialValue="UTH_MEDIA"
              >
                <SelectField
                  options={[
                    { value: 'UTH_MEDIA', label: 'Media UTH' },
                    { value: 'PERSONAL', label: 'Cá nhân' },
                  ]}
                />
              </Form.Item>

              <Form.Item
                noStyle
                shouldUpdate={(prev, curr) => prev.ownership !== curr.ownership}
              >
                {({ getFieldValue }) =>
                  getFieldValue('ownership') === 'PERSONAL' && (
                    <Form.Item name="ownerName" label="Tên người sở hữu">
                      <Input
                        className="h-8 text-xs"
                        placeholder="Tên thành viên mang máy đến hỗ trợ..."
                      />
                    </Form.Item>
                  )
                }
              </Form.Item>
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
            <Button variant="outline" onClick={() => setIsModalVisible(false)}>
              Hủy
            </Button>
            <Button variant="default" onClick={handleCreateDevice}>
              Lưu Thiết Bị
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Hoàn Trả Thiết Bị */}
      <Dialog open={isReturnModalVisible} onOpenChange={setIsReturnModalVisible}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              Xác Nhận Hoàn Trả: {selectedAssignment?.device?.name}
            </DialogTitle>
          </DialogHeader>

          <Form form={formReturn} layout="vertical">
            {!selectedAssignment?.checkInProofUrl && (
              <Form.Item
                name="checkInProofUrl"
                label="Link ảnh Timemark lúc NHẬN thiết bị (Google Drive)"
                rules={[
                  {
                    required: true,
                    message: 'Vui lòng dán link ảnh/thư mục Timemark lúc nhận thiết bị trên Google Drive!',
                  },
                ]}
              >
                <Input className="h-8 text-xs" placeholder="https://drive.google.com/..." />
              </Form.Item>
            )}

            <Form.Item
              name="checkOutProofUrl"
              label="Link ảnh Timemark lúc TRẢ thiết bị trên Google Drive"
              rules={[
                {
                  required: true,
                  message: 'Bắt buộc phải dán link ảnh/thư mục Timemark lúc trả thiết bị trên Google Drive!',
                },
              ]}
            >
              <Input className="h-8 text-xs" placeholder="https://drive.google.com/..." />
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
            <Button variant="outline" onClick={() => setIsReturnModalVisible(false)}>
              Hủy
            </Button>
            <Button variant="default" onClick={handleReturnDevice}>
              Xác Nhận Hoàn Trả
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
                options={devices.map((d) => ({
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
    </div>
  );
};
