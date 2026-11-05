import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Tag,
  Button,
  Modal,
  Form,
  Input,
  Select,
  message,
  Timeline,
} from 'antd';
import {
  CheckCircleOutlined,
  DollarOutlined,
  VideoCameraOutlined,
  CalendarOutlined,
  RollbackOutlined,
  BankOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { User, MatrixResponse, Device } from '../types';
import { devicesApi, jobsApi } from '../services/api';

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
  const [personalJobs, setPersonalJobs] = useState<any[]>([]);
  const [personalDevices, setPersonalDevices] = useState<any[]>([]);
  const [isReturnModalVisible, setIsReturnModalVisible] = useState(false);
  const [selectedDeviceAssignment, setSelectedDeviceAssignment] = useState<any | null>(null);
  const [formReturn] = Form.useForm();

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  useEffect(() => {
    if (!currentUser) return;

    // Load jobs where currentUser is assigned
    jobsApi.getJobs({ month: 9, year: 2026 }).then((jobs) => {
      const myJobs: any[] = [];
      jobs.forEach((j) => {
        const myAssignment = j.assignments.find((a) => a.userId === currentUser.id);
        if (myAssignment) {
          myJobs.push({
            jobId: j.id,
            date: j.date,
            title: j.title,
            location: j.location,
            shiftTime: j.shiftTime,
            role: myAssignment.roleTitle || myAssignment.role,
            dailyPay: myAssignment.dailyPay,
            status: myAssignment.status,
          });
        }
      });
      setPersonalJobs(myJobs.sort((a, b) => b.date.localeCompare(a.date)));
    });

    // Load devices assigned to currentUser
    devicesApi.getAssignments().then((assignments) => {
      const myDevices = assignments.filter((a) => a.operatorId === currentUser.id);
      setPersonalDevices(myDevices);
    });
  }, [currentUser]);

  const handleReturnDevice = async () => {
    if (!selectedDeviceAssignment) return;
    try {
      const values = await formReturn.validateFields();
      await devicesApi.returnDevice(selectedDeviceAssignment.id, values);
      message.success('Đã xác nhận hoàn trả thiết bị thành công!');
      setIsReturnModalVisible(false);
      formReturn.resetFields();
      onRefresh();

      // reload
      const assignments = await devicesApi.getAssignments();
      setPersonalDevices(assignments.filter((a) => a.operatorId === currentUser?.id));
    } catch {
      message.error('Hoàn trả thất bại!');
    }
  };

  // Find currentUser in matrix
  const userRow = matrixData?.rows.find((r) => r.userId === currentUser?.id);

  const fixedSalary = userRow ? userRow.fixedSalary : currentUser?.baseSalary || 0;
  const variablePay = userRow ? userRow.totalVariablePay : 0;
  const directPayout = userRow ? userRow.totalDirectPayout : 0;
  const totalIncome = fixedSalary + variablePay + directPayout;

  const jobColumns = [
    {
      title: 'Ngày Làm Việc',
      dataIndex: 'date',
      key: 'date',
      width: 130,
      render: (dateStr: string) => (
        <div className="font-semibold text-xs text-slate-800">
          {dayjs(dateStr).format('DD/MM/YYYY')}
        </div>
      ),
    },
    {
      title: 'Nội Dung Job / Sự Kiện',
      dataIndex: 'title',
      key: 'title',
      render: (t: string, record: any) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{t}</div>
          <div className="text-[11px] text-slate-400">
            {record.location || 'Khuôn viên UTH'} {record.shiftTime ? `• ${record.shiftTime}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Nhiệm Vụ Đảm Nhận',
      dataIndex: 'role',
      key: 'role',
      width: 180,
      render: (r: string) => <Tag color="blue" className="text-xs">{r}</Tag>,
    },
    {
      title: 'Thù Lao Phát Sinh Trong Ngày',
      dataIndex: 'dailyPay',
      key: 'dailyPay',
      width: 170,
      align: 'right' as const,
      render: (pay: number) => (
        <span className="font-black text-emerald-700 text-xs bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
          +{formatVND(pay)}
        </span>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      align: 'center' as const,
      render: (s: string) => (
        <Tag color="success" icon={<CheckCircleOutlined />}>
          {s === 'APPROVED' ? 'Đã duyệt công' : s}
        </Tag>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-xl shadow-md p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold border-2 border-white/40 shadow-inner">
              {currentUser?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-white m-0 tracking-wide">
                  {currentUser?.name}
                </h1>
                <Tag color="orange" className="font-semibold text-xs">
                  {currentUser?.role === 'ADMIN'
                    ? 'Admin'
                    : currentUser?.role === 'TEAM_LEAD'
                    ? 'Team Lead'
                    : 'Thành viên / CTV'}
                </Tag>
              </div>
              <div className="text-xs text-sky-200 mt-1">
                Khối chuyên môn: <span className="font-semibold text-white">{currentUser?.department}</span> • Email: {currentUser?.email}
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm p-3 rounded-lg border border-white/20 text-right">
            <div className="text-[11px] text-sky-200">Thông tin nhận chuyển khoản:</div>
            <div className="text-sm font-bold text-white mt-0.5">
              {currentUser?.bankNumber ? `${currentUser.bankName} - ${currentUser.bankNumber}` : 'Chưa cập nhật tài khoản'}
            </div>
            <div className="text-[10px] text-amber-300">
              Chủ TK: {currentUser?.bankHolder || currentUser?.name?.toUpperCase()}
            </div>
          </div>
        </div>

        {/* 3 Revenue Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/15">
          <div className="bg-white/10 rounded-lg p-3">
            <div className="text-xs text-sky-200 font-medium">Lương Cứng (Fixed)</div>
            <div className="text-lg font-bold text-white mt-1">{formatVND(fixedSalary)}</div>
            <div className="text-[10px] text-sky-300 mt-0.5">Cố định hàng tháng</div>
          </div>

          <div className="bg-white/10 rounded-lg p-3">
            <div className="text-xs text-sky-200 font-medium">Tổng Tiền Công Job (Variable)</div>
            <div className="text-lg font-bold text-emerald-300 mt-1">+{formatVND(variablePay)}</div>
            <div className="text-[10px] text-sky-300 mt-0.5">Cộng dồn từ {personalJobs.length} ngày làm</div>
          </div>

          <div className="bg-white/10 rounded-lg p-3">
            <div className="text-xs text-sky-200 font-medium">Thưởng / Chi Khác (Extra)</div>
            <div className="text-lg font-bold text-amber-300 mt-1">+{formatVND(directPayout)}</div>
            <div className="text-[10px] text-sky-300 mt-0.5">Khoản chi sự kiện trực tiếp</div>
          </div>

          <div className="bg-amber-400 text-slate-900 rounded-lg p-3 shadow-md font-bold">
            <div className="text-xs text-slate-800 uppercase font-extrabold">TỔNG LƯƠNG DỰ KIẾN</div>
            <div className="text-xl font-black text-slate-900 mt-1">{formatVND(totalIncome)}</div>
            <div className="text-[10px] text-slate-700 mt-0.5">
              Nguồn chi: {userRow?.payoutSource || 'Tâm chuyển'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: Personal Daily Jobs List (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3 border-b pb-2">
            <h3 className="text-sm font-bold text-slate-800 m-0 flex items-center gap-2">
              <CalendarOutlined className="text-blue-600" />
              Lịch Làm Việc & Thù Lao Phát Sinh Theo Ngày
            </h3>
            <span className="text-xs text-slate-500">
              Tổng {personalJobs.length} Job tham gia
            </span>
          </div>

          <Table
            dataSource={personalJobs}
            columns={jobColumns}
            rowKey="jobId"
            pagination={{ pageSize: 6 }}
            size="small"
          />
        </div>

        {/* Right Column: Assigned Devices (1 col) */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3 border-b pb-2">
            <h3 className="text-sm font-bold text-slate-800 m-0 flex items-center gap-2">
              <VideoCameraOutlined className="text-amber-600" />
              Thiết Bị Giao Phụ Trách (Operator)
            </h3>
            <Tag color="cyan">{personalDevices.length} máy</Tag>
          </div>

          <div className="space-y-3">
            {personalDevices.length > 0 ? (
              personalDevices.map((da) => (
                <div
                  key={da.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-800">
                      [{da.device?.code}] {da.device?.name}
                    </span>
                    <Tag
                      color={da.device?.ownership === 'PERSONAL' ? 'orange' : 'blue'}
                      className="text-[10px] m-0"
                    >
                      {da.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
                    </Tag>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Sự kiện: <span className="font-medium text-slate-700">{da.job?.title}</span>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Ngày: <span className="font-medium">{da.borrowDate}</span> ({da.shiftTime || 'Cả ngày'})
                  </div>

                  {da.status === 'BORROWED' ? (
                    <div className="pt-2 flex justify-between items-center border-t border-slate-200 mt-2">
                      <Tag color="processing">Đang phụ trách</Tag>
                      <Button
                        type="primary"
                        size="small"
                        icon={<RollbackOutlined />}
                        onClick={() => {
                          setSelectedDeviceAssignment(da);
                          setIsReturnModalVisible(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-xs"
                      >
                        Báo Cáo Trả Máy
                      </Button>
                    </div>
                  ) : (
                    <Tag color="success">Đã hoàn trả</Tag>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-xs text-slate-400">
                Bạn hiện không được giao phụ trách thiết bị nào.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Báo Cáo Trả Máy Cá Nhân */}
      <Modal
        title={`Báo Cáo Hoàn Trả Thiết Bị: ${selectedDeviceAssignment?.device?.name}`}
        open={isReturnModalVisible}
        onOk={handleReturnDevice}
        onCancel={() => setIsReturnModalVisible(false)}
        okText="Xác Nhận Hoàn Trả"
        cancelText="Đóng"
      >
        <Form form={formReturn} layout="vertical">
          <Form.Item
            name="deviceCondition"
            label="Tình trạng thiết bị khi bàn giao lại"
            initialValue="AVAILABLE"
          >
            <Select
              options={[
                { value: 'AVAILABLE', label: 'Tốt, nguyên vẹn, đầy đủ pin và thẻ nhớ' },
                { value: 'MAINTENANCE', label: 'Có sự cố / cần bảo dưỡng' },
              ]}
            />
          </Form.Item>

          <Form.Item name="returnNote" label="Báo cáo tình trạng chi tiết">
            <Input.TextArea rows={3} placeholder="Ghi chú số lượng pin, sạc, tình trạng thân máy..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
