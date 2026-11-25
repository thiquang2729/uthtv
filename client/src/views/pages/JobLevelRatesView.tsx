import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Tag,
  Switch,
  Space,
  Popconfirm,
  message,
  Tooltip,
  Select,
} from 'antd';
import {
  GoldOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CalculatorOutlined,
} from '@ant-design/icons';
import { JobLevelSetting, User } from '../../models/entities';
import { jobLevelsApi } from '../../controllers';

interface JobLevelRatesViewProps {
  currentUser: User | null;
}

const COLOR_OPTIONS = [
  { label: 'Vàng ánh kim (Gold)', value: 'gold' },
  { label: 'Xanh dương (Blue)', value: 'blue' },
  { label: 'Xanh lá (Green)', value: 'green' },
  { label: 'Tím quý phái (Purple)', value: 'purple' },
  { label: 'Đỏ cam (Volcano)', value: 'volcano' },
  { label: 'Xanh ngọc (Cyan)', value: 'cyan' },
  { label: 'Hồng sen (Magenta)', value: 'magenta' },
  { label: 'Xám tiêu chuẩn (Default)', value: 'default' },
];

const ICON_PRESETS = ['⭐', '🔷', '⚪', '🏆', '💎', '🚀', '🎬', '📸', '✨', '⚡'];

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
      message.error(err?.message || 'Không thể tải cấu hình cấp độ Job!');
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
      icon: '⭐',
      color: 'blue',
      description: '',
      isActive: true,
      sortOrder: (levels.length + 1),
    });
    setModalVisible(true);
  };

  const handleOpenEdit = (record: JobLevelSetting) => {
    setEditingLevel(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      defaultPay: record.defaultPay,
      icon: record.icon || '⭐',
      color: record.color || 'blue',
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
        name: values.name,
        defaultPay: values.defaultPay,
        icon: values.icon,
        color: values.color,
        description: values.description,
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      };

      await jobLevelsApi.saveJobLevel(payload);
      message.success(
        editingLevel
          ? `Đã cập nhật cấp độ "${values.name}" thành công!`
          : `Đã thêm mới cấp độ "${values.name}" thành công!`
      );
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.message || 'Lưu cấp độ Job thất bại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await jobLevelsApi.deleteJobLevel(code);
      message.success('Đã xóa cấp độ thành công!');
      loadData();
    } catch (err: any) {
      message.error(err?.message || 'Không thể xóa cấp độ này!');
    }
  };

  const handleResetDefaults = async () => {
    try {
      await jobLevelsApi.resetDefaults();
      message.success('Đã khôi phục các cấp độ tiêu chuẩn (Level 1: 300k, Level 2: 200k, Khác: 150k)!');
      loadData();
    } catch (err: any) {
      message.error(err?.message || 'Không thể khôi phục mặc định!');
    }
  };

  const handleToggleActive = async (record: JobLevelSetting, checked: boolean) => {
    try {
      await jobLevelsApi.saveJobLevel({
        ...record,
        isActive: checked,
      });
      message.success(`Đã ${checked ? 'kích hoạt' : 'tạm dừng'} cấp độ "${record.name}"`);
      loadData();
    } catch (err: any) {
      message.error(err?.message || 'Không thể cập nhật trạng thái!');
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
      title: 'Cấp Độ & Mã',
      key: 'code',
      width: 170,
      render: (_: any, record: JobLevelSetting) => (
        <div>
          <Tag color={record.color || 'blue'} className="text-xs font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-xs">
            <span>{record.icon || '⭐'}</span>
            <span>{record.code}</span>
          </Tag>
          {['LEVEL_1', 'LEVEL_2', 'OTHER'].includes(record.code) && (
            <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Hệ thống chuẩn</div>
          )}
        </div>
      ),
    },
    {
      title: 'Tên Hiển Thị Cấp Độ',
      dataIndex: 'name',
      key: 'name',
      width: 250,
      render: (text: string, record: JobLevelSetting) => (
        <div>
          <div className="font-bold text-slate-800 text-sm">{text}</div>
          {record.description && (
            <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{record.description}</div>
          )}
        </div>
      ),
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
        <Switch
          checked={isActive !== false}
          disabled={!isAdmin}
          onChange={(checked) => handleToggleActive(record, checked)}
          checkedChildren="Bật"
          unCheckedChildren="Tắt"
        />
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
          <Space size="small">
            <Button
              type="text"
              icon={<EditOutlined className="text-blue-600" />}
              onClick={() => handleOpenEdit(record)}
              title="Chỉnh sửa định mức & thông tin"
            />
            {isSystemDefault ? (
              <Tooltip title="Cấp độ mặc định hệ thống: Không thể xóa (chỉ có thể sửa số tiền hoặc tắt)">
                <Button type="text" disabled icon={<DeleteOutlined className="text-slate-300" />} />
              </Tooltip>
            ) : (
              <Popconfirm
                title="Xác nhận xóa cấp độ"
                description={`Bạn có chắc muốn xóa cấp độ "${record.name}"?`}
                onConfirm={() => handleDelete(record.code)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Button type="text" danger icon={<DeleteOutlined />} title="Xóa cấp độ này" />
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="p-3.5 sm:p-5 max-w-7xl mx-auto space-y-3.5">
      {/* Header thanh gọn */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 text-lg shadow-xs">
            <GoldOutlined />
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
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenCreate}
            className="bg-emerald-600 hover:bg-emerald-700 font-bold border-none shadow-xs text-xs h-9 px-3.5"
          >
            Thêm Cấp Độ Mới
          </Button>

          <Popconfirm
            title="Khôi phục chuẩn mặc định"
            description="Đặt lại định mức chuẩn: Level 1 (300k), Level 2 (200k), Khác (150k)?"
            onConfirm={handleResetDefaults}
            okText="Khôi phục"
            cancelText="Hủy"
          >
            <Button
              icon={<ReloadOutlined />}
              className="text-xs font-semibold h-9 px-3"
            >
              Chuẩn Mặc Định
            </Button>
          </Popconfirm>

          <Button
            type="text"
            icon={<ReloadOutlined spin={loading} />}
            onClick={loadData}
            title="Làm mới dữ liệu"
            className="text-slate-500 hover:text-slate-800 h-9 w-9 p-0 flex items-center justify-center rounded-lg border border-slate-200"
          />
        </div>
      </div>

      {/* Bảng Dữ Liệu Cấp Độ */}
      <Card
        className="rounded-xl border-slate-200 shadow-xs overflow-hidden"
        bodyStyle={{ padding: '0px' }}
      >
        <Table
          dataSource={levels}
          columns={columns}
          rowKey="code"
          loading={loading}
          pagination={false}
          size="middle"
          className="overflow-x-auto"
        />

        {/* Thanh công cụ tính dự toán nhanh & thống kê chân bảng (1 dòng gọn gàng) */}
        <div className="bg-slate-50/80 p-3 px-4 border-t border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
              <CheckCircleOutlined /> {activeCount}/{levels.length} cấp độ khả dụng
            </span>
            <span className="text-slate-300">•</span>
            <span>Mức cao nhất: <strong className="text-slate-800 font-mono font-bold">+{maxPay.toLocaleString('vi-VN')} ₫</strong>/ca</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <CalculatorOutlined className="text-amber-600" /> Dự toán nhanh:
            </span>
            <Select
              size="small"
              style={{ width: 140 }}
              value={simLevelCode}
              onChange={setSimLevelCode}
              options={levels.map((lvl) => ({
                value: lvl.code,
                label: `${lvl.icon || '⭐'} ${lvl.name.split('(')[0].trim()}`,
              }))}
            />
            <span className="text-slate-400">×</span>
            <InputNumber
              size="small"
              min={1}
              max={50}
              value={simCrewCount}
              onChange={(val) => setSimCrewCount(val || 1)}
              style={{ width: 85 }}
              addonAfter="người"
            />
            <span className="text-slate-400">=</span>
            <span className="font-black text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded font-mono text-xs">
              {simTotalCost.toLocaleString('vi-VN')} ₫
            </span>
          </div>
        </div>
      </Card>

      {/* Modal Thêm / Chỉnh Sửa Cấp Độ */}
      <Modal
        title={
          <div className="flex items-center gap-2 text-base font-bold text-slate-800">
            <GoldOutlined className="text-amber-500" />
            {editingLevel ? `Chỉnh Sửa Cấp Độ: ${editingLevel.name}` : 'Thêm Cấp Độ Job Mới'}
          </div>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleSave}
        confirmLoading={isSubmitting}
        okText={editingLevel ? 'Lưu Thay Đổi' : 'Thêm Cấp Độ'}
        cancelText="Hủy Bỏ"
        destroyOnClose
        width={560}
      >
        <Form form={form} layout="vertical" className="pt-2">
          <div className="grid grid-cols-2 gap-3">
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
                className="font-mono uppercase"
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
              <InputNumber
                className="w-full font-mono text-emerald-700 font-bold"
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => (value ? Number(value.replace(/\$\s?|(,*)/g, '')) : 0) as any}
                step={10000}
                addonAfter="₫"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="name"
            label="Tên Hiển Thị Cấp Độ"
            rules={[{ required: true, message: 'Vui lòng nhập tên hiển thị!' }]}
          >
            <Input placeholder="VD: ⭐ Level 1 (Sự kiện chính / Ưu tiên cao)" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="icon" label="Biểu Tượng (Icon)">
              <Select
                placeholder="Chọn biểu tượng"
                options={ICON_PRESETS.map((ic) => ({
                  value: ic,
                  label: <span className="text-base">{ic}</span>,
                }))}
              />
            </Form.Item>

            <Form.Item name="color" label="Màu Sắc Tag">
              <Select placeholder="Chọn màu sắc" options={COLOR_OPTIONS} />
            </Form.Item>
          </div>

          <Form.Item name="description" label="Mô Tả & Tiêu Chuẩn Nhiệm Vụ">
            <Input.TextArea
              rows={3}
              placeholder="VD: Sự kiện quy mô lớn, khai giảng, bế giảng, yêu cầu kỹ thuật cao..."
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
            <Form.Item name="sortOrder" label="Thứ Tự Sắp Xếp">
              <InputNumber min={0} max={100} className="w-full" />
            </Form.Item>

            <Form.Item name="isActive" label="Trạng Thái Kích Hoạt" valuePropName="checked">
              <Switch checkedChildren="Đang dùng" unCheckedChildren="Tạm dừng" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default JobLevelRatesView;
