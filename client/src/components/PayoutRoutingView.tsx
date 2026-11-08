import React, { useState } from 'react';
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  message,
  Card,
  Popconfirm,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  DollarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  BankOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import { MatrixResponse, PayoutRouting, User } from '../types';
import { payrollApi } from '../services/supabaseApi';
import './PayoutRoutingView.css';

interface PayoutRoutingViewProps {
  data: MatrixResponse | null;
  currentUser: User | null;
  onRefresh: () => void;
}

export const PayoutRoutingView: React.FC<PayoutRoutingViewProps> = ({
  data,
  currentUser,
  onRefresh,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();

  const isAdmin = currentUser?.role === 'ADMIN';

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const handleCreateRouting = async () => {
    if (!data) return;
    try {
      const values = await form.validateFields();
      await payrollApi.createPayoutRouting(
        data.period.id,
        values.sourceName,
        values.totalAmount,
        values.delegateRecipient,
        values.note
      );
      message.success('Đã thêm lệnh chuyển tiền ủy quyền mới!');
      setIsModalVisible(false);
      form.resetFields();
      onRefresh();
    } catch {
      message.error('Thêm thất bại!');
    }
  };

  const handleToggleComplete = async (routing: PayoutRouting) => {
    try {
      await payrollApi.updatePayoutRouting(routing.id, {
        isCompleted: !routing.isCompleted,
      });
      message.success(
        routing.isCompleted ? 'Đã chuyển về trạng thái Chưa hoàn tất' : 'Đã xác nhận hoàn tất chuyển tiền!'
      );
      onRefresh();
    } catch {
      message.error('Cập nhật thất bại!');
    }
  };

  const handleDeleteRouting = async (id: string) => {
    try {
      await payrollApi.deletePayoutRouting(id);
      message.success('Đã xóa lệnh ủy quyền!');
      onRefresh();
    } catch {
      message.error('Xóa thất bại!');
    }
  };

  if (!data) return null;

  const routings = data.payoutRoutings || [];
  const totalRoutedAmount = routings.reduce((sum, r) => sum + r.totalAmount, 0);

  const columns = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Nguồn Chi Trả',
      dataIndex: 'sourceName',
      key: 'sourceName',
      width: 160,
      render: (src: string) => (
        <Tag color="blue" className="font-bold text-xs">
          💳 {src}
        </Tag>
      ),
    },
    {
      title: 'Tổng Tiền Chuyển Ủy Quyền',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 220,
      align: 'right' as const,
      render: (amt: number) => (
        <span className="font-black text-sm text-[#002B49] bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
          {formatVND(amt)}
        </span>
      ),
    },
    {
      title: 'Đại Diện Nhận Gom / Thụ Hưởng',
      dataIndex: 'delegateRecipient',
      key: 'delegateRecipient',
      width: 220,
      render: (recip: string) => (
        <div className="font-semibold text-xs text-slate-800 flex items-center gap-1.5">
          <ShareAltOutlined className="text-orange-500" />
          <span>{recip}</span>
        </div>
      ),
    },
    {
      title: 'Ghi Chú Nghiệp Vụ & Chỉ Đạo',
      dataIndex: 'note',
      key: 'note',
      render: (note: string) => (
        <span className="text-xs text-slate-600 font-medium">{note || '-'}</span>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'isCompleted',
      key: 'isCompleted',
      width: 150,
      align: 'center' as const,
      render: (done: boolean) => (
        <div>
          {done ? (
            <Tag color="success" icon={<CheckCircleOutlined />} className="font-semibold">
              Đã chuyển khoản
            </Tag>
          ) : (
            <Tag color="warning" icon={<ClockCircleOutlined />}>
              Chờ giải ngân
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 160,
      align: 'center' as const,
      render: (_: any, record: PayoutRouting) => (
        <div className="flex items-center justify-center space-x-1.5">
          {isAdmin && (
            <>
              <Button
                type="text"
                size="small"
                onClick={() => handleToggleComplete(record)}
                className={`text-xs ${record.isCompleted ? 'text-slate-500' : 'text-emerald-600 font-semibold'}`}
              >
                {record.isCompleted ? 'Hoàn lại' : 'Xác nhận chuyển'}
              </Button>
              <Popconfirm
                title="Xóa lệnh này?"
                onConfirm={() => handleDeleteRouting(record.id)}
                okText="Xóa"
                cancelText="Hủy"
              >
                <Button type="text" danger icon={<DeleteOutlined />} size="small" />
              </Popconfirm>
            </>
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
              Luồng Chi Trả & Chuyển Tiền Ủy Quyền (Payout Routing)
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              SRS mục 2.3: Ghi nhận gom tiền thanh toán qua đại diện (VD: "Tâm chuyển 15.920.000 VNĐ cho Thiện Nhân", "Ngọc chuyển 4.000.000 VNĐ cho Lê Minh Thuận").
            </p>
          </div>

          {isAdmin && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                form.resetFields();
                setIsModalVisible(true);
              }}
              className="bg-blue-600 hover:bg-blue-500 font-semibold"
            >
              Thêm Lệnh Gom Chi Trả
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
          <Card size="small" className="bg-blue-50/60 border-blue-100">
            <div className="text-[11px] text-blue-600 font-medium">TỔNG TIỀN GOM ỦY QUYỀN</div>
            <div className="text-xl font-black text-[#002B49] mt-0.5">
              {formatVND(totalRoutedAmount)}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">{routings.length} luồng chuyển tiền</div>
          </Card>

          <Card size="small" className="bg-emerald-50/60 border-emerald-100">
            <div className="text-[11px] text-emerald-600 font-medium">ĐÃ GIẢI NGÂN HOÀN TẤT</div>
            <div className="text-xl font-black text-emerald-800 mt-0.5">
              {formatVND(
                routings.filter((r) => r.isCompleted).reduce((sum, r) => sum + r.totalAmount, 0)
              )}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              {routings.filter((r) => r.isCompleted).length} lệnh đã hoàn tất
            </div>
          </Card>

          <Card size="small" className="bg-amber-50/60 border-amber-100">
            <div className="text-[11px] text-amber-700 font-medium">CHỜ CHUYỂN KHOẢN</div>
            <div className="text-xl font-black text-amber-800 mt-0.5">
              {formatVND(
                routings.filter((r) => !r.isCompleted).reduce((sum, r) => sum + r.totalAmount, 0)
              )}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              {routings.filter((r) => !r.isCompleted).length} lệnh đang chờ
            </div>
          </Card>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <Table
          dataSource={routings}
          columns={columns}
          rowKey="id"
          pagination={false}
          size="middle"
        />
      </div>

      {/* Modal Thêm Lệnh Gom Chi Trả */}
      <Modal
        title="Thêm Lệnh Gom Chuyển Tiền Ủy Quyền"
        open={isModalVisible}
        onOk={handleCreateRouting}
        onCancel={() => setIsModalVisible(false)}
        okText="Tạo Lệnh"
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="sourceName"
            label="Nguồn chi trả"
            rules={[{ required: true, message: 'Chọn nguồn chi!' }]}
            initialValue="Tâm chuyển"
          >
            <Select
              options={[
                { value: 'Tâm chuyển', label: 'Tâm chuyển' },
                { value: 'Ngọc chuyển', label: 'Ngọc chuyển' },
                { value: 'Nc', label: 'Nc' },
                { value: 'Quỹ UTH-TV', label: 'Quỹ UTH-TV' },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="totalAmount"
            label="Tổng tiền chuyển (VNĐ)"
            rules={[{ required: true, message: 'Nhập số tiền!' }]}
          >
            <InputNumber
              className="w-full"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
              min={0}
              step={100000}
            />
          </Form.Item>

          <Form.Item
            name="delegateRecipient"
            label="Đại diện nhận gom chuyển khoản"
            rules={[{ required: true, message: 'Nhập tên người đại diện nhận gom!' }]}
          >
            <Input placeholder="VD: Thiện Nhân, Lê Minh Thuận, Trịnh Đình Tuyến..." />
          </Form.Item>

          <Form.Item name="note" label="Ghi chú chi tiết mục đích ủy quyền">
            <Input.TextArea
              rows={3}
              placeholder="VD: Tâm chuyển 15.920.000 VNĐ cho Thiện Nhân gom phát tiền mặt cho CTV..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
