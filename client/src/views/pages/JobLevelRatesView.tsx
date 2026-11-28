import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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

  const columns = [
    {
      title: 'Tên Cấp Độ Job',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: JobLevelSetting) => {
        const cleanName = text.replace(/^[\s]+/, '');
        const isSystemDefault = ['LEVEL_1', 'LEVEL_2', 'OTHER'].includes(record.code);
        return (
          <div className="py-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900 text-sm leading-snug">
                {cleanName}
              </span>
              <Badge
                variant="neutral"
                className="text-[11px] font-semibold px-2 py-0.5 border border-solid border-slate-200"
              >
                {record.code}
              </Badge>
              {isSystemDefault && (
                <Badge
                  variant="gold"
                  className="text-[11px] font-semibold px-2 py-0.5 border border-solid border-amber-200"
                >
                  Hệ thống chuẩn
                </Badge>
              )}
            </div>
            {record.description && (
              <p className="text-xs text-slate-500 leading-relaxed m-0">
                {record.description}
              </p>
            )}
          </div>
        );
      },
    },
    {
      title: 'Định Mức Thù Lao (VNĐ / Ca)',
      dataIndex: 'defaultPay',
      key: 'defaultPay',
      width: 220,
      align: 'right' as const,
      render: (pay: number) => (
        <div className="text-right py-1">
          <div className="font-extrabold text-[#007a73] text-[15px] leading-tight tabular-nums">
            +{pay.toLocaleString('vi-VN')} ₫
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
            / 1 nhân sự / ca
          </div>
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
        <div className="inline-flex items-center justify-center gap-2">
          <Switch
            checked={isActive !== false}
            disabled={!isAdmin}
            onCheckedChange={(checked) => handleToggleActive(record, checked)}
          />
          <span
            className={`text-xs font-semibold ${
              isActive !== false ? 'text-emerald-700' : 'text-slate-400'
            }`}
          >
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
      render: (val: number) => (
        <span className="inline-flex items-center justify-center size-7 rounded-lg bg-slate-100 border border-solid border-slate-200 text-xs font-bold text-slate-700 tabular-nums">
          {val ?? 0}
        </span>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 110,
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
              className="hover:bg-teal-50"
            >
              <Pencil className="size-4 text-[#007a73]" />
            </Button>
            {isSystemDefault ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="inline-flex">
                      <Button variant="ghost" size="icon-sm" disabled>
                        <Trash2 className="size-4 text-slate-300" />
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
                  <Trash2 className="size-4" />
                </Button>
              </ConfirmDialog>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Hàng 1: Thẻ thống kê + công cụ dự toán nhanh */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-4 rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Cấp Độ Khả Dụng
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                {activeCount}/{levels.length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Đang áp dụng tự động
              </div>
            </div>
            <div className="size-10 rounded-xl bg-emerald-50 border border-solid border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
          <CardContent className="p-4 flex flex-col justify-between gap-2.5 h-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Calculator className="size-3.5 text-amber-600" />
                Dự Toán Nhanh Theo Ca
              </span>
              <span className="text-sm font-extrabold text-amber-800 bg-amber-50 border border-solid border-amber-200 px-2.5 py-0.5 rounded-lg tabular-nums">
                {simTotalCost.toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <SelectField
                size="sm"
                className="w-40 h-8 border border-solid border-slate-200"
                value={simLevelCode}
                onChange={setSimLevelCode}
                options={levels.map((lvl) => ({
                  value: lvl.code,
                  label: lvl.name.replace(/^[\s]+/, '').split('(')[0].trim(),
                }))}
              />
              <span className="text-slate-400 font-semibold">×</span>
              <NumberInput
                min={1}
                max={50}
                value={simCrewCount}
                onChange={(val) => setSimCrewCount(val || 1)}
                className="w-28 h-8"
                addonAfter="người"
              />
              <span className="text-xs text-slate-500 tabular-nums">
                ({simIndividualPay.toLocaleString('vi-VN')} ₫ / người)
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hàng 2: Thanh thao tác */}
      <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
        <CardContent className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 leading-relaxed">
            Danh sách định mức thù lao áp dụng tự động khi phân công và nghiệm thu Job theo từng cấp độ.
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="default"
              onClick={handleOpenCreate}
              className="bg-[#007a73] hover:bg-[#005f5a] text-white font-semibold shadow-xs text-xs h-9 px-3.5"
            >
              <Plus className="size-3.5" />
              <span>Thêm Cấp Độ Mới</span>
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
                className="text-xs font-semibold h-9 px-3 border border-solid border-slate-200"
              >
                <RefreshCw className="size-3.5" />
                <span>Chuẩn Mặc Định</span>
              </Button>
            </ConfirmDialog>

            <Button
              variant="outline"
              size="icon-lg"
              onClick={loadData}
              title="Làm mới dữ liệu"
              className="h-9 w-9 border border-solid border-slate-200"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Hàng 3: Bảng Dữ Liệu Cấp Độ */}
      <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs overflow-hidden gap-0">
        <DataTable
          dataSource={levels}
          columns={columns}
          rowKey="code"
          loading={loading}
          pagination={false}
          size="middle"
          className="overflow-x-auto"
        />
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
                  className="h-8 text-xs uppercase font-semibold"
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
                  className="text-[#007a73] font-bold tabular-nums"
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
