import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { DataTable } from '@/components/ui/data-table';
import { toast } from '@/components/ui/toast';
import {
  Coins,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Calculator,
} from 'lucide-react';
import { JobLevelSetting, User } from '../../models/entities';
import { jobLevelsApi } from '../../controllers';

interface JobLevelRatesViewProps {
  currentUser: User | null;
}

export const JobLevelRatesView: React.FC<JobLevelRatesViewProps> = ({ currentUser }) => {
  const [levels, setLevels] = useState<JobLevelSetting[]>(() => jobLevelsApi.getJobLevelsSync());
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingLevel, setEditingLevel] = useState<JobLevelSetting | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form] = Form.useForm();

  // State cho công cụ mô phỏng / dự toán ngân sách
  const [simLevelCode, setSimLevelCode] = useState<string>('LEVEL_1');
  const [simCrewCount, setSimCrewCount] = useState<number>(3);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isAdmin = currentUser?.role === 'ADMIN' || isSuperAdmin;

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await jobLevelsApi.getJobLevels();
      setLevels(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải cấu hình cấp độ Job!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingLevel(null);
    form.resetFields();
    form.setFieldsValue({
      code: '',
      name: '',
      defaultPay: 200000,
      description: '',
      isActive: true,
      sortOrder: levels.length + 1,
    });
    setModalVisible(true);
  };

  const handleOpenEdit = (record: JobLevelSetting) => {
    setEditingLevel(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name.replace(/^[⭐🔷⚪🏆💎🚀🎬📸✨⚡\s]+/, ''),
      defaultPay: record.defaultPay,
      description: record.description || '',
      isActive: record.isActive !== false,
      sortOrder: record.sortOrder ?? 0,
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setIsSubmitting(true);

      const payload: Partial<JobLevelSetting> = {
        code: editingLevel ? editingLevel.code : values.code,
        name: values.name.trim(),
        defaultPay: values.defaultPay,
        description: values.description ? values.description.trim() : null,
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      };

      await jobLevelsApi.saveJobLevel(payload);
      toast.success(
        editingLevel
          ? `Đã cập nhật cấp độ "${values.name}" thành công!`
          : `Đã thêm mới cấp độ "${values.name}" thành công!`
      );
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Lưu cấp độ Job thất bại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await jobLevelsApi.deleteJobLevel(code);
      toast.success('Đã xóa cấp độ thành công!');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa cấp độ này!');
    }
  };

  const handleResetDefaults = async () => {
    try {
      await jobLevelsApi.resetDefaults();
      toast.success('Đã khôi phục các cấp độ tiêu chuẩn (Level 1: 300k, Level 2: 200k, Khác: 150k)!');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể khôi phục mặc định!');
    }
  };

  const handleToggleActive = async (record: JobLevelSetting, checked: boolean) => {
    try {
      await jobLevelsApi.saveJobLevel({
        ...record,
        isActive: checked,
      });
      toast.success(`Đã ${checked ? 'kích hoạt' : 'tạm dừng'} cấp độ "${record.name}"`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật trạng thái!');
    }
  };

  // Tính toán mô phỏng dự toán
  const selectedSimLevel = levels.find((l) => l.code === simLevelCode) || levels[0];
  const simIndividualPay = selectedSimLevel ? selectedSimLevel.defaultPay : 0;
  const simTotalCost = simIndividualPay * (simCrewCount || 0);

  const activeCount = levels.filter((l) => l.isActive !== false).length;
  const maxPay = levels.reduce((max, l) => Math.max(max, l.defaultPay || 0), 0);

  const columns = [
    {
      title: 'Tên Cấp Độ Job',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: JobLevelSetting) => {
        const cleanName = text.replace(/^[\s]+/, '');
        const isSystemDefault = ['LEVEL_1', 'LEVEL_2', 'OTHER'].includes(record.code);
        return (
          <div>
            <div className="font-bold text-slate-800 text-sm">{cleanName}</div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>Mã: <strong className="text-slate-600">{record.code}</strong></span>
              {isSystemDefault && <span className="text-amber-600 font-semibold">• Hệ thống chuẩn</span>}
              {record.description && <span className="text-slate-500">• {record.description}</span>}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Định Mức Thù Lao (VNĐ / Ca)',
      dataIndex: 'defaultPay',
      key: 'defaultPay',
      width: 210,
      align: 'right' as const,
      render: (pay: number) => (
        <div className="text-right">
          <span className="font-black text-emerald-700 text-base font-mono">
            +{pay.toLocaleString('vi-VN')} ₫
          </span>
          <div className="text-[11px] text-slate-400 font-medium">/ 1 nhân sự / ca</div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 120,
      align: 'center' as const,
      render: (isActive: boolean, record: JobLevelSetting) => (
        <div className="inline-flex items-center justify-center gap-1.5">
          <Switch
            checked={isActive !== false}
            disabled={!isAdmin}
            onCheckedChange={(checked) => handleToggleActive(record, checked)}
          />
          <span className="text-[11px] font-medium text-slate-600">
            {isActive !== false ? 'Bật' : 'Tắt'}
          </span>
        </div>
      ),
    },
    {
      title: 'Thứ Tự',
      dataIndex: 'sortOrder',
      key: 'sortOrder',
      width: 90,
      align: 'center' as const,
      render: (val: number) => <span className="text-xs font-semibold text-slate-500">{val ?? 0}</span>,
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 130,
      align: 'center' as const,
      render: (_: any, record: JobLevelSetting) => {
        const isSystemDefault = ['LEVEL_1', 'LEVEL_2', 'OTHER'].includes(record.code);
        return (
          <div className="inline-flex items-center justify-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => handleOpenEdit(record)}
              title="Chỉnh sửa định mức & thông tin"
            >
              <Pencil className="text-blue-600" />
            </Button>
            {isSystemDefault ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="inline-flex">
                      <Button variant="ghost" size="icon-sm" disabled>
                        <Trash2 className="text-slate-300" />
                      </Button>
                    </span>
                  }
                />
                <TooltipContent>
                  Cấp độ mặc định hệ thống: Không thể xóa (chỉ có thể sửa số tiền hoặc tắt)
                </TooltipContent>
              </Tooltip>
            ) : (
              <ConfirmDialog
                title="Xác nhận xóa cấp độ"
                description={`Bạn có chắc muốn xóa cấp độ "${record.name}"?`}
                onConfirm={() => handleDelete(record.code)}
                okText="Xóa"
                cancelText="Hủy"
                danger
              >
                <Button variant="ghost" size="icon-sm" danger title="Xóa cấp độ này">
                  <Trash2 />
                </Button>
              </ConfirmDialog>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="p-3.5 sm:p-5 max-w-7xl mx-auto flex flex-col gap-3.5">
      {/* Header thanh gọn */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Coins className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
              Cấu Hình Định Mức Cấp Độ Job
            </h1>
            <p className="text-xs text-slate-500 m-0 mt-0.5 truncate">
              Tự động áp mức thù lao khi phân công và nghiệm thu Job theo từng cấp độ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="default"
            onClick={handleOpenCreate}
            className="bg-emerald-600 hover:bg-emerald-700 font-bold border-none shadow-xs text-xs h-9 px-3.5"
          >
            <Plus data-icon="inline-start" />
            Thêm Cấp Độ Mới
          </Button>

          <ConfirmDialog
            title="Khôi phục chuẩn mặc định"
            description="Đặt lại định mức chuẩn: Level 1 (300k), Level 2 (200k), Khác (150k)?"
            onConfirm={handleResetDefaults}
            okText="Khôi phục"
            cancelText="Hủy"
          >
            <Button
              variant="outline"
              className="text-xs font-semibold h-9 px-3"
            >
              <RefreshCw data-icon="inline-start" />
              Chuẩn Mặc Định
            </Button>
          </ConfirmDialog>

          <Button
            variant="outline"
            size="icon-lg"
            onClick={loadData}
            title="Làm mới dữ liệu"
          >
            <RefreshCw className={loading ? 'animate-spin' : undefined} />
          </Button>
        </div>
      </div>

      {/* Bảng Dữ Liệu Cấp Độ */}
      <Card className="rounded-xl border-slate-200 shadow-xs overflow-hidden p-0">
        <DataTable
          dataSource={levels}
          columns={columns}
          rowKey="code"
          loading={loading}
          pagination={false}
          size="middle"
          className="overflow-x-auto"
        />

        {/* Thanh công cụ tính dự toán nhanh & thống kê chân bảng */}
        <div className="bg-slate-50/80 p-3 px-4 border-t border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
              <CheckCircle2 className="size-3.5" /> {activeCount}/{levels.length} cấp độ khả dụng
            </span>
            <span className="text-slate-300">•</span>
            <span>Mức cao nhất: <strong className="text-slate-800 font-mono font-bold">+{maxPay.toLocaleString('vi-VN')} ₫</strong>/ca</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Calculator className="size-3.5 text-amber-600" /> Dự toán nhanh:
            </span>
            <SelectField
              size="sm"
              className="w-36"
              value={simLevelCode}
              onChange={setSimLevelCode}
              options={levels.map((lvl) => ({
                value: lvl.code,
                label: lvl.name.replace(/^[\s]+/, '').split('(')[0].trim(),
              }))}
            />
            <span className="text-slate-400">×</span>
            <NumberInput
              min={1}
              max={50}
              value={simCrewCount}
              onChange={(val) => setSimCrewCount(val || 1)}
              className="w-24 h-7"
              addonAfter="người"
            />
            <span className="text-slate-400">=</span>
            <span className="font-black text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded font-mono text-xs">
              {simTotalCost.toLocaleString('vi-VN')} ₫
            </span>
          </div>
        </div>
      </Card>

      {/* Dialog Thêm / Chỉnh Sửa Cấp Độ */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-800">
              <Coins className="size-4 text-amber-500" />
              {editingLevel ? `Chỉnh Sửa Cấp Độ: ${editingLevel.name}` : 'Thêm Cấp Độ Job Mới'}
            </DialogTitle>
          </DialogHeader>

          <Form form={form} layout="vertical" className="pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item
                name="code"
                label="Mã Cấp Độ (Code)"
                rules={[
                  { required: true, message: 'Vui lòng nhập mã cấp độ!' },
                  {
                    pattern: /^[A-Z0-9_]+$/,
                    message: 'Chỉ chấp nhận chữ hoa, số và dấu gạch dưới (VD: LEVEL_3, VIP)!',
                  },
                ]}
                extra={editingLevel ? 'Mã cấp độ không thể thay đổi sau khi tạo.' : 'Viết hoa không dấu, VD: LEVEL_3'}
              >
                <Input
                  placeholder="VD: LEVEL_3"
                  disabled={Boolean(editingLevel)}
                  className="h-8 text-xs font-mono uppercase"
                />
              </Form.Item>

              <Form.Item
                name="defaultPay"
                label="Mức Thù Lao (VNĐ / Ca)"
                rules={[
                  { required: true, message: 'Vui lòng nhập mức thù lao!' },
                  { type: 'number', min: 0, message: 'Mức tiền phải >= 0 VNĐ!' },
                ]}
              >
                <NumberInput
                  className="font-mono text-emerald-700 font-bold"
                  thousandSeparator
                  min={0}
                  step={10000}
                  addonAfter="₫"
                />
              </Form.Item>
            </div>

            <Form.Item
              name="name"
              label="Tên Cấp Độ Job"
              rules={[{ required: true, message: 'Vui lòng nhập tên cấp độ!' }]}
            >
              <Input
                className="h-8 text-xs"
                placeholder="VD: Level 1 (Sự kiện chính / Ưu tiên cao)"
              />
            </Form.Item>

            <Form.Item name="description" label="Mô Tả & Tiêu Chuẩn Nhiệm Vụ">
              <Textarea
                rows={3}
                placeholder="VD: Sự kiện quy mô lớn, khai giảng, bế giảng, yêu cầu kỹ thuật cao..."
              />
            </Form.Item>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <Form.Item name="sortOrder" label="Thứ Tự Sắp Xếp">
                <NumberInput min={0} max={100} />
              </Form.Item>

              <Form.Item name="isActive" label="Trạng Thái Kích Hoạt" valuePropName="checked">
                <SwitchControl />
              </Form.Item>
            </div>
          </Form>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalVisible(false)} disabled={isSubmitting}>
              Hủy Bỏ
            </Button>
            <Button variant="default" onClick={handleSave} loading={isSubmitting}>
              {editingLevel ? 'Lưu Thay Đổi' : 'Thêm Cấp Độ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

function SwitchControl({
  checked = false,
  onChange,
  id,
}: {
  checked?: boolean;
  onChange?: (val: boolean) => void;
  id?: string;
}) {
  return (
    <div className="flex h-8 items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={(val) => onChange?.(val)} />
      <span className="text-xs text-muted-foreground">{checked ? 'Đang bật' : 'Đang tắt'}</span>
    </div>
  );
}

export default JobLevelRatesView;
