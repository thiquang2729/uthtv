import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  message,
  Card,
  Popconfirm,
  Badge,
  Tabs,
  Space,
} from 'antd';
import {
  PlusOutlined,
  VideoCameraOutlined,
  CheckCircleOutlined,
  ToolOutlined,
  SyncOutlined,
  UserOutlined,
  WarningOutlined,
  RollbackOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { Device, User } from '../types';
import { devicesApi } from '../services/supabaseApi';
import './EquipmentManagement.css';

interface EquipmentManagementProps {
  currentUser: User | null;
  users: User[];
}

export const EquipmentManagement: React.FC<EquipmentManagementProps> = ({
  currentUser,
  users,
}) => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);
  const [filterOwnership, setFilterOwnership] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [form] = Form.useForm();
  const [formReturn] = Form.useForm();

  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'TEAM_LEAD';

  const loadData = async () => {
    setLoading(true);
    try {
      const [devList, assignList] = await Promise.all([
        devicesApi.getAll(),
        devicesApi.getAssignments(),
      ]);
      setDevices(devList);
      setAssignments(assignList);
    } catch {
      message.error('Không thể tải danh sách thiết bị!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateDevice = async () => {
    try {
      const values = await form.validateFields();
      await devicesApi.create(values);
      message.success('Đã thêm thiết bị mới vào danh mục!');
      setIsModalVisible(false);
      form.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Thêm thiết bị thất bại!');
    }
  };

  const handleReturnDevice = async () => {
    if (!selectedAssignment) return;
    try {
      const values = await formReturn.validateFields();
      await devicesApi.returnDevice(selectedAssignment.id, values);
      message.success('Đã hoàn trả thiết bị thành công!');
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      loadData();
    } catch {
      message.error('Hoàn trả thiết bị thất bại!');
    }
  };

  const handleDeleteDevice = async (id: string) => {
    try {
      await devicesApi.delete(id);
      message.success('Đã xóa thiết bị!');
      loadData();
    } catch {
      message.error('Không thể xóa thiết bị đang được sử dụng!');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return <Tag color="success" icon={<CheckCircleOutlined />}>Sẵn sàng</Tag>;
      case 'IN_USE':
        return <Tag color="processing" icon={<SyncOutlined spin />}>Đang làm Job</Tag>;
      case 'MAINTENANCE':
        return <Tag color="warning" icon={<ToolOutlined />}>Bảo trì / Hỏng</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const filteredDevices = devices.filter((d) => {
    const matchesOwner = filterOwnership === 'ALL' || d.ownership === filterOwnership;
    const matchesCat = filterCategory === 'ALL' || d.category === filterCategory;
    return matchesOwner && matchesCat;
  });

  const deviceColumns = [
    {
      title: 'Mã & Tên Thiết Bị',
      key: 'name',
      render: (_: any, record: Device) => (
        <div>
          <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-xs font-mono font-bold">
              {record.code}
            </span>
            {record.name}
          </div>
          {record.specs && (
            <div className="text-xs text-slate-500 mt-1">
              {record.specs}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Phân Loại',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (cat: string) => {
        const catMap: Record<string, string> = {
          CAMERA: '📷 Máy ảnh/Camera',
          FLYCAM: '🛸 Flycam Drone',
          MIC: '🎙️ Micro không dây',
          LIGHT: '💡 Đèn quay/Studio',
          TRIPOD: '🔭 Chân máy Tripod',
          MEMORY_CARD: '💾 Thẻ nhớ',
        };
        return <span className="text-xs font-medium text-slate-700">{catMap[cat] || cat}</span>;
      },
    },
    {
      title: 'Phân Loại Nguồn Gốc (SRS 3.1)',
      dataIndex: 'ownership',
      key: 'ownership',
      width: 180,
      render: (own: string, record: Device) => (
        <div>
          {own === 'PERSONAL' ? (
            <div>
              <Tag color="orange" className="font-semibold text-xs">
                CÁ NHÂN
              </Tag>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Chủ sở hữu: <span className="font-semibold">{record.ownerName || record.owner?.name}</span>
              </div>
            </div>
          ) : (
            <Tag color="cyan" className="font-semibold text-xs">
              CÔNG TY / MEDIA UTH
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status: string, record: Device) => (
        <div>
          {getStatusBadge(status)}
          {record.assignments && record.assignments.length > 0 && (
            <div className="text-[11px] text-blue-600 mt-1 font-medium">
              Job: {record.assignments[0]?.job?.title} (Phụ trách: {record.assignments[0]?.operator?.name})
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ghi Chú Vị Trí / Bảo Quản',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes: string) => <span className="text-xs text-slate-500">{notes || '-'}</span>,
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 80,
      align: 'center' as const,
      render: (_: any, record: Device) => (
        <div>
          {isLeadOrAdmin && (
            <Popconfirm
              title="Xóa thiết bị này khỏi danh mục?"
              onConfirm={() => handleDeleteDevice(record.id)}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Button type="text" danger icon={<DeleteOutlined />} size="small" />
            </Popconfirm>
          )}
        </div>
      ),
    },
  ];

  const assignmentColumns = [
    {
      title: 'Ngày Sử Dụng',
      dataIndex: 'borrowDate',
      key: 'borrowDate',
      width: 120,
      render: (date: string, record: any) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{date}</div>
          <div className="text-[10px] text-slate-400">{record.shiftTime || 'Cả ngày'}</div>
        </div>
      ),
    },
    {
      title: 'Thiết Bị',
      key: 'device',
      width: 220,
      render: (_: any, record: any) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">
            [{record.device?.code}] {record.device?.name}
          </div>
          <Tag color={record.device?.ownership === 'PERSONAL' ? 'orange' : 'cyan'} className="text-[10px] mt-0.5">
            {record.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Job / Hoạt Động',
      key: 'job',
      render: (_: any, record: any) => (
        <span className="text-xs font-semibold text-slate-700">
          {record.job?.title}
        </span>
      ),
    },
    {
      title: 'Nhân Sự Phụ Trách (Operator)',
      key: 'operator',
      width: 180,
      render: (_: any, record: any) => (
        <div>
          <span className="font-semibold text-xs text-blue-800">{record.operator?.name}</span>
          <div className="text-[10px] text-slate-400">{record.operator?.phone}</div>
        </div>
      ),
    },
    {
      title: 'Tình Trạng Mượn/Trả',
      key: 'status',
      width: 140,
      render: (_: any, record: any) => (
        <div>
          {record.status === 'BORROWED' ? (
            <Tag color="processing">Đang phụ trách</Tag>
          ) : (
            <Tag color="success">Đã hoàn trả</Tag>
          )}
          {record.handoverNote && (
            <div className="text-[10px] text-slate-500 italic mt-0.5">
              {record.handoverNote}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Hành Động',
      key: 'action',
      width: 110,
      align: 'center' as const,
      render: (_: any, record: any) => (
        <div>
          {record.status === 'BORROWED' && (
            <Button
              type="primary"
              size="small"
              icon={<RollbackOutlined />}
              onClick={() => {
                setSelectedAssignment(record);
                setIsReturnModalVisible(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-xs"
            >
              Hoàn trả
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 m-0">
              Quản Lý Thiết Bị Sản Xuất Media UTH-TV
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              SRS mục 3: Phân loại Nguồn gốc (Cá nhân vs Media UTH), Bàn giao theo Job & Tự động cảnh báo trùng lịch.
            </p>
          </div>

          {isLeadOrAdmin && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                form.resetFields();
                setIsModalVisible(true);
              }}
              className="bg-blue-600 hover:bg-blue-500 font-semibold"
            >
              Thêm Thiết Bị Mới
            </Button>
          )}
        </div>

        {/* Device Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
          <Card size="small" className="bg-slate-50 border-slate-200">
            <div className="text-[11px] text-slate-500 font-medium">TỔNG THIẾT BỊ MEDIA</div>
            <div className="text-xl font-black text-slate-800 mt-0.5">{devices.length}</div>
          </Card>
          <Card size="small" className="bg-emerald-50/60 border-emerald-100">
            <div className="text-[11px] text-emerald-600 font-medium">SẴN SÀNG TÁC NGHIỆP</div>
            <div className="text-xl font-black text-emerald-800 mt-0.5">
              {devices.filter((d) => d.status === 'AVAILABLE').length}
            </div>
          </Card>
          <Card size="small" className="bg-blue-50/60 border-blue-100">
            <div className="text-[11px] text-blue-600 font-medium">ĐANG ĐƯỢC MƯỢN LÀM JOB</div>
            <div className="text-xl font-black text-blue-800 mt-0.5">
              {devices.filter((d) => d.status === 'IN_USE').length}
            </div>
          </Card>
          <Card size="small" className="bg-orange-50/60 border-orange-100">
            <div className="text-[11px] text-orange-600 font-medium">THIẾT BỊ CÁ NHÂN HỖ TRỢ</div>
            <div className="text-xl font-black text-orange-800 mt-0.5">
              {devices.filter((d) => d.ownership === 'PERSONAL').length}
            </div>
          </Card>
        </div>
      </div>

      {/* Tabs: Device Directory vs Nhật ký Bàn giao */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <Tabs
          defaultActiveKey="list"
          items={[
            {
              key: 'list',
              label: <span className="font-semibold text-xs">Danh Mục Máy Móc & Nguồn Gốc</span>,
              children: (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Select
                      value={filterOwnership}
                      onChange={setFilterOwnership}
                      size="small"
                      className="w-48"
                      options={[
                        { value: 'ALL', label: 'Tất cả nguồn gốc sở hữu' },
                        { value: 'UTH_MEDIA', label: 'CÔNG TY / MEDIA UTH' },
                        { value: 'PERSONAL', label: 'CÁ NHÂN thành viên' },
                      ]}
                    />

                    <Select
                      value={filterCategory}
                      onChange={setFilterCategory}
                      size="small"
                      className="w-48"
                      options={[
                        { value: 'ALL', label: 'Tất cả chủng loại' },
                        { value: 'CAMERA', label: 'Máy ảnh / Camera' },
                        { value: 'FLYCAM', label: 'Flycam Drone' },
                        { value: 'MIC', label: 'Micro không dây' },
                        { value: 'LIGHT', label: 'Đèn quay phim' },
                        { value: 'TRIPOD', label: 'Chân máy Tripod' },
                      ]}
                    />
                  </div>

                  <Table
                    dataSource={filteredDevices}
                    columns={deviceColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{ pageSize: 8 }}
                    size="middle"
                  />
                </div>
              ),
            },
            {
              key: 'assignments',
              label: (
                <span className="font-semibold text-xs flex items-center gap-1.5">
                  Nhật Ký Mượn - Trả & Phụ Trách
                  {assignments.filter((a) => a.status === 'BORROWED').length > 0 && (
                    <Badge count={assignments.filter((a) => a.status === 'BORROWED').length} />
                  )}
                </span>
              ),
              children: (
                <Table
                  dataSource={assignments}
                  columns={assignmentColumns}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 8 }}
                  size="middle"
                />
              ),
            },
          ]}
        />
      </div>

      {/* Modal Thêm Thiết Bị Mới */}
      <Modal
        title="Thêm Thiết Bị Sản Xuất Mới"
        open={isModalVisible}
        onOk={handleCreateDevice}
        onCancel={() => setIsModalVisible(false)}
        okText="Lưu Thiết Bị"
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical">
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="code"
              label="Mã thiết bị"
              rules={[{ required: true, message: 'Nhập mã thiết bị (VD: CAM-04)' }]}
            >
              <Input placeholder="CAM-04, MIC-03..." />
            </Form.Item>

            <Form.Item
              name="category"
              label="Phân loại thiết bị"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  { value: 'CAMERA', label: 'Máy ảnh / Camera' },
                  { value: 'FLYCAM', label: 'Flycam Drone' },
                  { value: 'MIC', label: 'Micro thu âm' },
                  { value: 'LIGHT', label: 'Đèn quay phim' },
                  { value: 'TRIPOD', label: 'Chân máy' },
                  { value: 'MEMORY_CARD', label: 'Thẻ nhớ' },
                  { value: 'ACCESSORY', label: 'Phụ kiện khác' },
                ]}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="name"
            label="Tên model thiết bị"
            rules={[{ required: true, message: 'Nhập tên thiết bị!' }]}
          >
            <Input placeholder="VD: Sony FX3, DJI RS3 Pro Gimbal..." />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="ownership"
              label="Phân loại Nguồn gốc"
              rules={[{ required: true }]}
              initialValue="UTH_MEDIA"
            >
              <Select
                options={[
                  { value: 'UTH_MEDIA', label: 'CÔNG TY / MEDIA UTH' },
                  { value: 'PERSONAL', label: 'CÁ NHÂN thành viên' },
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
                    <Input placeholder="Tên thành viên mang máy đến hỗ trợ..." />
                  </Form.Item>
                )
              }
            </Form.Item>
          </div>

          <Form.Item name="specs" label="Thông số kỹ thuật / Lens đi kèm">
            <Input placeholder="Cảm biến, ngàm ống kính, phụ kiện đi kèm..." />
          </Form.Item>

          <Form.Item name="notes" label="Vị trí lưu kho">
            <Input placeholder="Tủ A, phòng Studio Media..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Xác Nhận Hoàn Trả Máy */}
      <Modal
        title={`Xác Nhận Hoàn Trả: ${selectedAssignment?.device?.name}`}
        open={isReturnModalVisible}
        onOk={handleReturnDevice}
        onCancel={() => setIsReturnModalVisible(false)}
        okText="Xác Nhận Hoàn Trả"
        cancelText="Hủy"
      >
        <Form form={formReturn} layout="vertical">
          <Form.Item
            name="deviceCondition"
            label="Tình trạng máy sau khi sử dụng"
            initialValue="AVAILABLE"
          >
            <Select
              options={[
                { value: 'AVAILABLE', label: 'Bình thường, sẵn sàng cho Job tiếp theo' },
                { value: 'MAINTENANCE', label: 'Có dấu hiệu hỏng hóc / Cần bảo trì' },
              ]}
            />
          </Form.Item>

          <Form.Item name="returnNote" label="Ghi chú khi nhận lại máy">
            <Input.TextArea rows={3} placeholder="Kiểm tra pin, thẻ nhớ, thân máy và ống kính..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
