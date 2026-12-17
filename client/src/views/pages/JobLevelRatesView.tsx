import React, { useState, useEffect, useMemo } from 'react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Video,
  PenLine,
  Wrench,
} from 'lucide-react';
import { JobLevelDepartment, JobLevelSetting, User } from '../../models/entities';
import {
  jobLevelsApi,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
} from '../../controllers';

interface JobLevelRatesViewProps {
  currentUser: User | null;
}

const DEPT_STYLE: Record<
  JobLevelDepartment,
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeVariant: 'teal' | 'purple' | 'gold';
    accentBorder: string;
    accentBg: string;
    accentText: string;
  }
> = {
  TECHNICAL: {
    icon: Video,
    badgeVariant: 'teal',
    accentBorder: 'border-[#007a73]',
    accentBg: 'bg-teal-50/70',
    accentText: 'text-[#007a73]',
  },
  CONTENT: {
    icon: PenLine,
    badgeVariant: 'purple',
    accentBorder: 'border-violet-600',
    accentBg: 'bg-violet-50/70',
    accentText: 'text-violet-700',
  },
  LOGISTICS: {
    icon: Wrench,
    badgeVariant: 'gold',
    accentBorder: 'border-amber-600',
    accentBg: 'bg-amber-50/70',
    accentText: 'text-amber-700',
  },
};

export const JobLevelRatesView: React.FC<JobLevelRatesViewProps> = ({ currentUser }) => {
  const [levels, setLevels] = useState<JobLevelSetting[]>(() => jobLevelsApi.getJobLevelsSync());
  const [activeDept, setActiveDept] = useState<JobLevelDepartment>('TECHNICAL');
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingLevel, setEditingLevel] = useState<JobLevelSetting | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form] = Form.useForm();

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

  const levelsByDept = useMemo(() => {
    const grouped: Record<JobLevelDepartment, JobLevelSetting[]> = {
      TECHNICAL: [],
      CONTENT: [],
      LOGISTICS: [],
    };
    levels.forEach((lvl) => {
      const dept = (lvl.department || 'TECHNICAL') as JobLevelDepartment;
      if (grouped[dept]) {
        grouped[dept].push(lvl);
      } else {
        grouped.TECHNICAL.push({ ...lvl, department: 'TECHNICAL' });
      }
    });
    return grouped;
  }, [levels]);

  const activeLevels = levelsByDept[activeDept] || [];
  const activeDeptMeta = JOB_LEVEL_DEPARTMENT_META[activeDept];

  const handleOpenCreate = () => {
    setEditingLevel(null);
    form.resetFields();
    form.setFieldsValue({
      department: activeDept,
      code: '',
      name: '',
      defaultPay: 200000,
      description: '',
      isActive: true,
      sortOrder: activeLevels.length + 1,
    });
    setModalVisible(true);
  };

  const handleOpenEdit = (record: JobLevelSetting) => {
    setEditingLevel(record);
    form.resetFields();
    form.setFieldsValue({
      department: record.department || activeDept,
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
      const targetDept = (editingLevel?.department || values.department || activeDept) as JobLevelDepartment;
      const normalizedCode = String(editingLevel ? editingLevel.code : values.code || '')
        .trim()
        .toUpperCase();

      const sameDeptLevels = levelsByDept[targetDept] || [];
      if (!editingLevel && sameDeptLevels.some((l) => l.code.toUpperCase() === normalizedCode)) {
        toast.warning(
          `Mã cấp độ "${normalizedCode}" đã tồn tại trong ${JOB_LEVEL_DEPARTMENT_META[targetDept].label}! Vui lòng chọn mã khác hoặc sửa cấp độ hiện có.`
        );
        return;
      }

      setIsSubmitting(true);

      const payload: Partial<JobLevelSetting> = {
        department: targetDept,
        code: normalizedCode,
        name: values.name.trim(),
        defaultPay: values.defaultPay,
        description: values.description ? values.description.trim() : '',
        color: editingLevel?.color,
        icon: editingLevel?.icon,
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      };

      await jobLevelsApi.saveJobLevel(payload);
      toast.success(
        editingLevel
          ? `Đã cập nhật "${values.name}" (${JOB_LEVEL_DEPARTMENT_META[targetDept].shortLabel}) thành công!`
          : `Đã thêm mới "${values.name}" cho ${JOB_LEVEL_DEPARTMENT_META[targetDept].label} thành công!`
      );
      setActiveDept(targetDept);
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || 'Lưu cấp độ Job thất bại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (record: JobLevelSetting) => {
    try {
      const targetDept = (record.department || activeDept) as JobLevelDepartment;
      await jobLevelsApi.deleteJobLevel(record.code, targetDept);
      toast.success('Đã xóa cấp độ thành công!');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa cấp độ này!');
    }
  };

  const handleResetDefaults = async () => {
    try {
      await jobLevelsApi.resetDefaults(activeDept);
      toast.success(
        `Đã khôi phục chuẩn mặc định cho ${activeDeptMeta.label} (Level 1: 300k, Level 2: 200k, Khác: 150k)!`
      );
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể khôi phục mặc định!');
    }
  };

  const handleToggleActive = async (record: JobLevelSetting, checked: boolean) => {
    try {
      await jobLevelsApi.saveJobLevel({
        ...record,
        department: (record.department || activeDept) as JobLevelDepartment,
        isActive: checked,
      });
      toast.success(
        `Đã ${checked ? 'kích hoạt' : 'tạm dừng'} "${record.name}" (${activeDeptMeta.shortLabel})`
      );
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật trạng thái!');
    }
  };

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
                description={`Bạn có chắc muốn xóa cấp độ "${record.name}" khỏi ${activeDeptMeta.label}?`}
                onConfirm={() => handleDelete(record)}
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
      {/* Thanh thao tác */}
      <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs gap-0">
        <CardContent className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 leading-relaxed">
            Thiết lập <strong>3 bảng định mức thù lao riêng</strong> cho <strong>Ban Kỹ Thuật</strong>,{' '}
            <strong>Ban Biên Tập / Content</strong> và <strong>Ban Hậu Cần</strong>. Hệ thống tự động áp dụng đúng bảng giá theo Ban của Job khi phân công &amp; nghiệm thu.
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="default"
              onClick={handleOpenCreate}
              className="bg-[#007a73] hover:bg-[#005f5a] text-white font-semibold shadow-xs text-xs h-9 px-3.5"
            >
              <Plus className="size-3.5" />
              <span>Thêm Cấp Độ ({activeDeptMeta.shortLabel})</span>
            </Button>

            <ConfirmDialog
              title={`Khôi phục mặc định — ${activeDeptMeta.label}`}
              description={`Đặt lại định mức chuẩn cho ${activeDeptMeta.label}: Level 1 (300k), Level 2 (200k), Khác (150k)?`}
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

      {/* Tổng quan so sánh nhanh 3 Ban */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {JOB_LEVEL_DEPARTMENTS.map((dept) => {
          const meta = JOB_LEVEL_DEPARTMENT_META[dept];
          const style = DEPT_STYLE[dept];
          const Icon = style.icon;
          const deptRows = levelsByDept[dept] || [];
          const isSelected = activeDept === dept;
          const getPay = (code: string) =>
            deptRows.find((r) => r.code === code)?.defaultPay ?? 0;

          return (
            <button
              key={dept}
              type="button"
              onClick={() => setActiveDept(dept)}
              className={`relative overflow-hidden text-left rounded-2xl border border-solid p-4 transition-all cursor-pointer bg-card shadow-[var(--uth-shadow-sm)] hover:shadow-[var(--uth-shadow-md)] hover:-translate-y-px ${
                isSelected
                  ? `${style.accentBorder} ${style.accentBg} ring-1 ring-inset ring-primary/15`
                  : 'border-border hover:border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`inline-flex items-center justify-center size-8 rounded-xl bg-card border border-solid border-border shadow-xs ${style.accentText}`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-editorial-title font-bold text-foreground text-sm truncate">
                      {meta.label}
                    </div>
                  </div>
                </div>
                <Badge variant={style.badgeVariant} className="text-[10px] font-bold shrink-0">
                  {deptRows.length} mức
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-border/70">
                <div className="rounded-lg bg-card/90 px-2 py-1.5 border border-border/70">
                  <div className="text-[10px] font-semibold text-muted-foreground">Level 1</div>
                  <div className="text-xs font-extrabold text-foreground tabular-nums">
                    {getPay('LEVEL_1').toLocaleString('vi-VN')}₫
                  </div>
                </div>
                <div className="rounded-lg bg-white/90 px-2 py-1 border border-slate-100">
                  <div className="text-[10px] font-medium text-slate-500">Level 2</div>
                  <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {getPay('LEVEL_2').toLocaleString('vi-VN')}₫
                  </div>
                </div>
                <div className="rounded-lg bg-white/90 px-2 py-1 border border-slate-100">
                  <div className="text-[10px] font-medium text-slate-500">Khác</div>
                  <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {getPay('OTHER').toLocaleString('vi-VN')}₫
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bảng Dữ Liệu Cấp Độ theo từng Ban */}
      <Card className="rounded-xl border border-solid border-slate-200/90 bg-white shadow-xs overflow-hidden gap-0">
        <div className="px-4 pt-3 pb-2.5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60">
          <Tabs
            value={activeDept}
            onValueChange={(val) => setActiveDept(val as JobLevelDepartment)}
          >
            <TabsList>
              {JOB_LEVEL_DEPARTMENTS.map((dept) => {
                const meta = JOB_LEVEL_DEPARTMENT_META[dept];
                const Icon = DEPT_STYLE[dept].icon;
                return (
                  <TabsTrigger key={dept} value={dept} className="gap-1.5 text-xs font-semibold">
                    <Icon className="size-3.5" />
                    <span>{meta.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
          <span className="text-[11px] text-slate-500">
            {activeDeptMeta.description}
          </span>
        </div>

        <DataTable
          dataSource={activeLevels}
          columns={columns}
          rowKey={(record) => `${record.department || activeDept}_${record.code}`}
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
              {editingLevel
                ? `Chỉnh Sửa: ${editingLevel.name} (${JOB_LEVEL_DEPARTMENT_META[(editingLevel.department || activeDept) as JobLevelDepartment].shortLabel})`
                : `Thêm Cấp Độ Job Mới`}
            </DialogTitle>
          </DialogHeader>

          <Form form={form} layout="vertical" className="pt-1">
            <Form.Item
              name="department"
              label="Bảng Định Mức Theo Ban"
              rules={[{ required: true, message: 'Vui lòng chọn Ban áp dụng!' }]}
              extra={
                editingLevel
                  ? 'Không thể đổi Ban áp dụng của cấp độ đã tạo.'
                  : 'Mỗi Ban có bảng đơn giá độc lập (ví dụ Level 1 Kỹ Thuật khác Level 1 Content).'
              }
            >
              <SelectField
                size="sm"
                disabled={Boolean(editingLevel)}
                options={JOB_LEVEL_DEPARTMENTS.map((dept) => ({
                  value: dept,
                  label: JOB_LEVEL_DEPARTMENT_META[dept].label,
                }))}
              />
            </Form.Item>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item
                name="code"
                label="Mã Cấp Độ (Code)"
                rules={[
                  { required: true, message: 'Vui lòng nhập mã cấp độ!' },
                  {
                    pattern: /^[A-Za-z0-9_]+$/,
                    message: 'Chỉ chấp nhận chữ cái không dấu, số và dấu gạch dưới (VD: LEVEL_3, VIP)!',
                  },
                ]}
                extra={editingLevel ? 'Mã cấp độ không thể thay đổi sau khi tạo.' : 'Viết hoa không dấu, VD: LEVEL_3'}
              >
                <Input
                  placeholder="VD: LEVEL_3"
                  disabled={Boolean(editingLevel)}
                  onChange={(e) => {
                    form.setFieldsValue({ code: e.target.value.toUpperCase() });
                  }}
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
