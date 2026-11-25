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
  Alert,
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
  DollarCircleOutlined,
  CalculatorOutlined,
  InfoCircleOutlined,
  TeamOutlined,
  ThunderboltOutlined,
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
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Banner Tiêu Đề */}
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold tracking-wide uppercase mb-2">
            <GoldOutlined /> Quản Lý Đơn Giá Thù Lao
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Cấu Hình Định Mức Cấp Độ Job (Job Level Pricing)
          </h1>
          <p className="text-amber-100 text-sm mt-1 max-w-2xl leading-relaxed">
            Thiết lập giá tiền chuẩn cho từng cấp độ Job (Level 1, Level 2, Khác...). Khi người phụ trách chọn cấp độ cho Job, 
            khi duyệt hoàn thành nhân sự sẽ <strong className="text-white underline decoration-amber-300 underline-offset-2">nhận đúng chính xác số tiền</strong> theo cấp độ đó mà không cần nhập tay thủ công.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            onClick={handleOpenCreate}
            className="bg-emerald-600 hover:bg-emerald-700 border-none font-bold shadow-md h-10 px-4"
          >
            Thêm Cấp Độ Mới
          </Button>

          <Popconfirm
            title="Khôi phục chuẩn mặc định"
            description="Bạn có muốn đặt lại định mức chuẩn: Level 1 (300k), Level 2 (200k), Khác (150k) không?"
            onConfirm={handleResetDefaults}
            okText="Khôi phục"
            cancelText="Hủy"
          >
            <Button
              icon={<ReloadOutlined />}
              size="large"
              className="bg-white/10 hover:bg-white/20 text-white border-white/30 font-semibold h-10 px-3 backdrop-blur-sm"
            >
              Chuẩn Mặc Định
            </Button>
          </Popconfirm>
        </div>
      </div>

      {/* Thẻ Thống Kê & Cơ Chế */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-xl border-slate-200 shadow-sm bg-gradient-to-br from-white to-amber-50/30">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cấp Độ Khả Dụng</div>
              <div className="text-2xl font-black text-slate-800 mt-1">
                {activeCount} <span className="text-sm font-semibold text-slate-500">/ {levels.length} cấp</span>
              </div>
              <div className="text-xs text-amber-700 mt-1 flex items-center gap-1 font-medium">
                <CheckCircleOutlined /> Đang áp dụng cho tạo Job
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl shadow-inner">
              <GoldOutlined />
            </div>
          </div>
        </Card>

        <Card className="rounded-xl border-slate-200 shadow-sm bg-gradient-to-br from-white to-emerald-50/30">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Mức Thù Lao Cao Nhất</div>
              <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">
                {maxPay.toLocaleString('vi-VN')} ₫
              </div>
              <div className="text-xs text-emerald-800 mt-1 font-medium">
                Cho ca làm việc sự kiện Level 1
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-xl shadow-inner">
              <DollarCircleOutlined />
            </div>
          </div>
        </Card>

        <Card className="rounded-xl border-slate-200 shadow-sm bg-gradient-to-br from-white to-blue-50/30">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quy Trình Tự Động</div>
              <div className="text-base font-bold text-blue-900 mt-1 flex items-center gap-1.5">
                <ThunderboltOutlined className="text-amber-500" /> Tự Động Ghi Nhận
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Check-out hoàn thành → Tự áp giá vào Bảng Lương Ma Trận
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-xl shadow-inner">
              <ThunderboltOutlined />
            </div>
          </div>
        </Card>
      </div>

      {/* Công Cụ Mô Phỏng & Dự Toán Ngân Sách Ekip */}
      <Card
        className="rounded-xl border-amber-200 bg-amber-50/40 shadow-sm"
        title={
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <CalculatorOutlined className="text-amber-600" /> Công Cụ Tính Dự Toán Thù Lao Ekip Theo Cấp Độ
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Chọn Cấp Độ Job:</label>
            <Select
              className="w-full"
              value={simLevelCode}
              onChange={setSimLevelCode}
              options={levels.map((lvl) => ({
                value: lvl.code,
                label: `${lvl.icon || '⭐'} ${lvl.name}`,
              }))}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Số Lượng Nhân Sự Ekip:</label>
            <InputNumber
              className="w-full"
              min={1}
              max={50}
              value={simCrewCount}
              onChange={(val) => setSimCrewCount(val || 1)}
              prefix={<TeamOutlined className="text-slate-400 mr-1" />}
              addonAfter="người"
            />
          </div>

          <div className="bg-white p-3 rounded-lg border border-amber-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Mỗi Nhân Sự Nhận:</div>
            <div className="text-lg font-black text-emerald-700 font-mono">
              +{simIndividualPay.toLocaleString('vi-VN')} ₫
            </div>
          </div>

          <div className="bg-amber-100/70 p-3 rounded-lg border border-amber-300">
            <div className="text-[11px] font-black text-amber-800 uppercase">Tổng Ngân Sách Chi Cho Ekip:</div>
            <div className="text-xl font-black text-amber-900 font-mono">
              {simTotalCost.toLocaleString('vi-VN')} ₫
            </div>
          </div>
        </div>
      </Card>

      {/* Bảng Dữ Liệu Cấp Độ */}
      <Card
        className="rounded-xl border-slate-200 shadow-sm overflow-hidden"
        title={
          <div className="flex items-center justify-between">
            <div className="font-bold text-slate-800 text-base flex items-center gap-2">
              <GoldOutlined className="text-amber-500" /> Danh Sách Cấp Độ & Mức Tiền Cấu Hình
            </div>
            <Button
              type="text"
              icon={<ReloadOutlined />}
              onClick={loadData}
              loading={loading}
              className="text-xs font-semibold text-slate-600"
            >
              Làm mới
            </Button>
          </div>
        }
      >
        <Table
          dataSource={levels}
          columns={columns}
          rowKey="code"
          loading={loading}
          pagination={false}
          className="overflow-x-auto"
        />
      </Card>

      {/* Hướng Dẫn & Lưu Ý Kỹ Thuật */}
      <Alert
        type="info"
        showIcon
        icon={<InfoCircleOutlined />}
        className="rounded-xl border-blue-200 bg-blue-50/60"
        message={
          <span className="font-bold text-blue-900">
            Cơ chế hoạt động của Đơn Giá Job Level trong hệ thống UTH Media:
          </span>
        }
        description={
          <div className="text-xs text-blue-800 space-y-1.5 mt-1 leading-relaxed">
            <div>
              1. <strong>Tạo Job:</strong> Khi người quản trị tạo Job mới và chọn cấp độ (Level 1, Level 2, hoặc Khác), đơn giá thù lao tương ứng sẽ tự động được gán làm giá trị mặc định cho từng nhân sự được phân công.
            </div>
            <div>
              2. <strong>Hoàn thành Job:</strong> Khi nhân sự hoàn thành nhiệm vụ và bấm nút "Hoàn thành Job" (hoặc khi Ban Quản Lý duyệt đặc cách), hệ thống tự động kiểm tra và ghi nhận đúng số tiền theo cấp độ đó vào mục thù lao.
            </div>
            <div>
              3. <strong>Bảng Lương Ma Trận (Matrix Payroll):</strong> Mức thù lao của nhân sự sẽ tự động hiển thị số tiền mà không cần Ban Quản Lý phải nhập tay từng ô. Nếu có trường hợp ngoại lệ (thưởng thêm, phạt trừ), Ban Quản Lý vẫn có quyền bấm vào ô để điều chỉnh thủ công.
            </div>
          </div>
        }
      />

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
