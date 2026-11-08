import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  DatePicker,
  Select,
  InputNumber,
  message,
  Popconfirm,
  Badge,
  Card,
  Space,
  Alert,
} from 'antd';
import {
  PlusOutlined,
  CalendarOutlined,
  UserOutlined,
  VideoCameraOutlined,
  DeleteOutlined,
  EditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Job, User, Device } from '../types';
import { jobsApi, devicesApi } from '../services/supabaseApi';
import './DailyJobs.css';

interface DailyJobsProps {
  currentUser: User | null;
  users: User[];
  onDataChanged: () => void;
}

export const DailyJobs: React.FC<DailyJobsProps> = ({
  currentUser,
  users,
  onDataChanged,
}) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isAssignModalVisible, setIsAssignModalVisible] = useState(false);
  const [isDeviceModalVisible, setIsDeviceModalVisible] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [form] = Form.useForm();
  const [formAssign] = Form.useForm();
  const [formDevice] = Form.useForm();
  const [conflictAlert, setConflictAlert] = useState<string | null>(null);

  const isLeadOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'TEAM_LEAD';

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsData, devicesData, campaignsData] = await Promise.all([
        jobsApi.getJobs({ 
          month: selectedMonth, 
          year: selectedYear, 
          date: selectedDateFilter || undefined 
        }),
        devicesApi.getAll(),
        jobsApi.getCampaigns(),
      ]);
      setJobs(jobsData);
      setDevices(devicesData);
      setCampaigns(campaignsData);
    } catch {
      message.error('Không thể tải danh sách công việc theo ngày!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDateFilter, selectedMonth, selectedYear]);

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const handleCreateJob = async () => {
    try {
      const values = await form.validateFields();
      await jobsApi.createJob({
        title: values.title,
        date: values.date.format('YYYY-MM-DD'),
        campaignId: values.campaignId,
        location: values.location,
        shiftTime: values.shiftTime,
        description: values.description,
        createdById: currentUser?.id,
      });
      message.success('Đã thêm Job theo ngày mới!');
      setIsModalVisible(false);
      form.resetFields();
      loadData();
      onDataChanged();
    } catch {
      message.error('Thêm Job thất bại!');
    }
  };

  const handleDeleteJob = async (id: string) => {
    try {
      await jobsApi.deleteJob(id);
      message.success('Đã xóa Job!');
      loadData();
      onDataChanged();
    } catch {
      message.error('Xóa thất bại!');
    }
  };

  const handleAddAssignment = async () => {
    if (!selectedJob) return;
    try {
      const values = await formAssign.validateFields();
      await jobsApi.assignUser(selectedJob.id, {
        userId: values.userId,
        role: values.role,
        roleTitle: values.roleTitle,
        dailyPay: values.dailyPay,
        notes: values.notes,
      });
      message.success('Đã phân công nhân sự và ghi nhận thù lao phát sinh!');
      setIsAssignModalVisible(false);
      formAssign.resetFields();
      loadData();
      onDataChanged();
    } catch {
      message.error('Phân công thất bại!');
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    try {
      await jobsApi.removeAssignment(assignmentId);
      message.success('Đã xóa phân công!');
      loadData();
      onDataChanged();
    } catch {
      message.error('Xóa phân công thất bại!');
    }
  };

  const handleAssignDevice = async () => {
    if (!selectedJob) return;
    try {
      const values = await formDevice.validateFields();
      const res = await devicesApi.assignDevice({
        jobId: selectedJob.id,
        deviceId: values.deviceId,
        operatorId: values.operatorId,
        borrowDate: selectedJob.date,
        shiftTime: values.shiftTime || selectedJob.shiftTime,
        handoverNote: values.handoverNote,
      });

      if (res.hasConflict) {
        message.warning('Phát hiện trùng lịch thiết bị!');
        setConflictAlert(res.conflictWarning);
      } else {
        message.success('Đã bàn giao thiết bị cho nhân sự phụ trách!');
        setIsDeviceModalVisible(false);
        formDevice.resetFields();
      }
      loadData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Gán thiết bị thất bại!');
    }
  };

  const columns: any[] = [
    {
      title: 'Ngày Làm Việc',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (dateStr: string) => {
        const d = dayjs(dateStr);
        return (
          <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-lg p-2 text-center">
            <div className="text-xs font-semibold">{d.format('DD/MM/YYYY')}</div>
            <div className="text-[10px] text-sky-600 font-medium">Thứ {d.day() === 0 ? 'CN' : d.day() + 1}</div>
          </div>
        );
      },
    },
    {
      title: 'Nội Dung Job / Sự Kiện Trong Ngày',
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: Job) => (
        <div>
          <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
            {title}
            <Tag color={record.status === 'COMPLETED' ? 'green' : 'blue'}>
              {record.status === 'COMPLETED' ? 'Đã nghiệm thu' : record.status}
            </Tag>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
            {record.campaign && (
              <span className="text-orange-600 font-medium">
                🎯 {record.campaign.name}
              </span>
            )}
            {record.location && (
              <span className="flex items-center gap-1">
                <EnvironmentOutlined className="text-slate-400" /> {record.location}
              </span>
            )}
            {record.shiftTime && (
              <span className="flex items-center gap-1">
                <ClockCircleOutlined className="text-slate-400" /> {record.shiftTime}
              </span>
            )}
          </div>
          {record.description && (
            <div className="text-xs text-slate-600 mt-1 italic">
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ekip Nhân Sự & Thù Lao Phát Sinh',
      key: 'assignments',
      width: 320,
      render: (_: any, record: Job) => {
        const totalDailyPay = record.assignments.reduce((sum, a) => sum + a.dailyPay, 0);

        return (
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs text-slate-500 border-b pb-1">
              <span>{record.assignments.length} thành viên tham gia</span>
              <span className="font-semibold text-emerald-700">∑ {formatVND(totalDailyPay)}</span>
            </div>

            <div className="space-y-1 max-h-36 overflow-y-auto">
              {record.assignments.map((a) => (
                <div
                  key={a.id}
                  className="bg-slate-50 border border-slate-200 rounded px-2 py-1 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{a.user?.name}</span>
                    <span className="text-[11px] text-blue-600 ml-1.5">
                      ({a.roleTitle || a.role})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-600">+{formatVND(a.dailyPay)}</span>
                    <Tag color={a.status === 'APPROVED' ? 'green' : a.status === 'REJECTED' ? 'red' : 'orange'}>
                      {a.status === 'APPROVED' ? 'Đã duyệt' : a.status === 'REJECTED' ? 'Từ chối' : 'Chờ duyệt'}
                    </Tag>
                    {isLeadOrAdmin && (
                      <>
                        {a.status !== 'APPROVED' && (
                          <CheckCircleOutlined
                            className="text-green-500 hover:text-green-600 cursor-pointer"
                            title="Phê duyệt"
                            onClick={async () => {
                              try {
                                await jobsApi.updateAssignment(a.id, { status: 'APPROVED' });
                                message.success('Đã phê duyệt chấm công!');
                                loadData();
                                onDataChanged();
                              } catch {
                                message.error('Phê duyệt thất bại!');
                              }
                            }}
                          />
                        )}
                        {a.status !== 'REJECTED' && (
                          <WarningOutlined
                            className="text-orange-500 hover:text-orange-600 cursor-pointer"
                            title="Từ chối"
                            onClick={async () => {
                              try {
                                await jobsApi.updateAssignment(a.id, { status: 'REJECTED' });
                                message.warning('Đã từ chối chấm công!');
                                loadData();
                                onDataChanged();
                              } catch {
                                message.error('Từ chối thất bại!');
                              }
                            }}
                          />
                        )}
                        <EditOutlined
                          className="text-blue-500 hover:text-blue-600 cursor-pointer"
                          title="Chỉnh sửa đơn giá"
                          onClick={() => {
                            Modal.confirm({
                              title: 'Chỉnh sửa đơn giá',
                              content: (
                                <Input
                                  id="editDailyPay"
                                  type="number"
                                  defaultValue={a.dailyPay}
                                  placeholder="Nhập đơn giá mới"
                                />
                              ),
                              onOk: async () => {
                                const input = document.getElementById('editDailyPay') as HTMLInputElement;
                                const newPay = parseFloat(input.value);
                                if (newPay && newPay >= 0) {
                                  try {
                                    await jobsApi.updateAssignment(a.id, { dailyPay: newPay });
                                    message.success('Đã cập nhật đơn giá!');
                                    loadData();
                                    onDataChanged();
                                  } catch {
                                    message.error('Cập nhật thất bại!');
                                  }
                                }
                              },
                            });
                          }}
                        />
                        <Popconfirm
                          title="Xóa phân công này?"
                          onConfirm={() => handleDeleteAssignment(a.id)}
                          okText="Xóa"
                          cancelText="Hủy"
                        >
                          <DeleteOutlined className="text-slate-400 hover:text-red-500 cursor-pointer text-[11px]" />
                        </Popconfirm>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isLeadOrAdmin && (
              <Button
                type="dashed"
                size="small"
                block
                icon={<PlusOutlined />}
                onClick={() => {
                  setSelectedJob(record);
                  formAssign.setFieldsValue({ role: 'KY_THUAT', dailyPay: 200000 });
                  setIsAssignModalVisible(true);
                }}
                className="text-xs text-blue-600 mt-1"
              >
                Gán nhân sự & thù lao
              </Button>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thiết Bị & Phụ Trách (Operator)',
      key: 'devices',
      width: 250,
      render: (_: any, record: Job) => (
        <div className="space-y-1.5">
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {record.deviceAssignments && record.deviceAssignments.length > 0 ? (
              record.deviceAssignments.map((da) => (
                <div
                  key={da.id}
                  className="bg-amber-50/60 border border-amber-200 rounded px-2 py-1 text-xs"
                >
                  <div className="flex items-center justify-between font-medium text-slate-800">
                    <span>📷 {da.device?.name}</span>
                    <Tag
                      color={da.device?.ownership === 'PERSONAL' ? 'orange' : 'cyan'}
                      className="text-[9px] m-0"
                    >
                      {da.device?.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}
                    </Tag>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Phụ trách: <span className="font-semibold text-slate-700">{da.operator?.name}</span>
                  </div>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">Chưa gán máy móc</span>
            )}
          </div>

          {isLeadOrAdmin && (
            <Button
              type="dashed"
              size="small"
              block
              icon={<VideoCameraOutlined />}
              onClick={() => {
                setSelectedJob(record);
                setConflictAlert(null);
                formDevice.resetFields();
                setIsDeviceModalVisible(true);
              }}
              className="text-xs text-amber-700 mt-1"
            >
              Gán thiết bị & máy móc
            </Button>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 80,
      align: 'center',
      render: (_: any, record: Job) => (
        <div>
          {isLeadOrAdmin && (
            <Popconfirm
              title="Xác nhận xóa Job này?"
              description="Thù lao của các thành viên trong Job này sẽ bị gỡ bỏ."
              onConfirm={() => handleDeleteJob(record.id)}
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

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 m-0">
              Quản Lý Job & Ghi Nhận Công Việc Theo Ngày
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              SRS mục 2.2: Daily Job-based Compensation — Thù lao phát sinh theo từng ngày cụ thể, tự động cộng dồn vào bảng lương tháng.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={`${selectedMonth}/${selectedYear}`}
              onChange={(value) => {
                const [month, year] = value.split('/');
                setSelectedMonth(parseInt(month));
                setSelectedYear(parseInt(year));
              }}
              className="w-36"
              options={[
                { value: '1/2024', label: 'Tháng 01/2024' },
                { value: '2/2024', label: 'Tháng 02/2024' },
                { value: '3/2024', label: 'Tháng 03/2024' },
                { value: '4/2024', label: 'Tháng 04/2024' },
                { value: '5/2024', label: 'Tháng 05/2024' },
                { value: '6/2024', label: 'Tháng 06/2024' },
                { value: '7/2024', label: 'Tháng 07/2024' },
                { value: '8/2024', label: 'Tháng 08/2024' },
                { value: '9/2024', label: 'Tháng 09/2024' },
                { value: '10/2024', label: 'Tháng 10/2024' },
                { value: '11/2024', label: 'Tháng 11/2024' },
                { value: '12/2024', label: 'Tháng 12/2024' },
                { value: '1/2025', label: 'Tháng 01/2025' },
                { value: '2/2025', label: 'Tháng 02/2025' },
                { value: '3/2025', label: 'Tháng 03/2025' },
                { value: '4/2025', label: 'Tháng 04/2025' },
                { value: '5/2025', label: 'Tháng 05/2025' },
                { value: '6/2025', label: 'Tháng 06/2025' },
                { value: '7/2025', label: 'Tháng 07/2025' },
                { value: '8/2025', label: 'Tháng 08/2025' },
                { value: '9/2025', label: 'Tháng 09/2025' },
                { value: '10/2025', label: 'Tháng 10/2025' },
                { value: '11/2025', label: 'Tháng 11/2025' },
                { value: '12/2025', label: 'Tháng 12/2025' },
                { value: '1/2026', label: 'Tháng 01/2026' },
                { value: '2/2026', label: 'Tháng 02/2026' },
                { value: '3/2026', label: 'Tháng 03/2026' },
                { value: '4/2026', label: 'Tháng 04/2026' },
                { value: '5/2026', label: 'Tháng 05/2026' },
                { value: '6/2026', label: 'Tháng 06/2026' },
                { value: '7/2026', label: 'Tháng 07/2026' },
                { value: '8/2026', label: 'Tháng 08/2026' },
                { value: '9/2026', label: 'Tháng 09/2026' },
                { value: '10/2026', label: 'Tháng 10/2026' },
                { value: '11/2026', label: 'Tháng 11/2026' },
                { value: '12/2026', label: 'Tháng 12/2026' },
                { value: '1/2027', label: 'Tháng 01/2027' },
                { value: '2/2027', label: 'Tháng 02/2027' },
                { value: '3/2027', label: 'Tháng 03/2027' },
                { value: '4/2027', label: 'Tháng 04/2027' },
                { value: '5/2027', label: 'Tháng 05/2027' },
                { value: '6/2027', label: 'Tháng 06/2027' },
                { value: '7/2027', label: 'Tháng 07/2027' },
                { value: '8/2027', label: 'Tháng 08/2027' },
                { value: '9/2027', label: 'Tháng 09/2027' },
                { value: '10/2027', label: 'Tháng 10/2027' },
                { value: '11/2027', label: 'Tháng 11/2027' },
                { value: '12/2027', label: 'Tháng 12/2027' },
              ]}
            />
            
            <DatePicker
              placeholder="Lọc theo ngày cụ thể"
              onChange={(date) => setSelectedDateFilter(date ? date.format('YYYY-MM-DD') : '')}
              allowClear
              className="w-48"
            />

            {isLeadOrAdmin && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  form.setFieldsValue({
                    date: dayjs('2026-09-04'),
                    campaignId: campaigns[0]?.id,
                  });
                  setIsModalVisible(true);
                }}
                className="bg-blue-600 hover:bg-blue-500 font-semibold"
              >
                Tạo Job Mới Theo Ngày
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Jobs List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
        <Table
          dataSource={jobs}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 8 }}
          size="middle"
        />
      </div>

      {/* Modal Tạo Job Mới */}
      <Modal
        title="Tạo Job / Sự Kiện Mới Theo Ngày (Daily Job Entry)"
        open={isModalVisible}
        onOk={handleCreateJob}
        onCancel={() => setIsModalVisible(false)}
        okText="Tạo Job"
        cancelText="Hủy"
        width={580}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label="Tên Job / Sự kiện trong ngày"
            rules={[{ required: true, message: 'Vui lòng nhập tên Job!' }]}
          >
            <Input placeholder="VD: Không khí đầu buổi Honda, Họp nghiệm thu cấp bộ..." />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="date"
              label="Ngày thực hiện cụ thể"
              rules={[{ required: true, message: 'Vui lòng chọn ngày!' }]}
            >
              <DatePicker className="w-full" format="DD/MM/YYYY" />
            </Form.Item>

            <Form.Item name="shiftTime" label="Khung giờ tác nghiệp">
              <Input placeholder="VD: 08:00 - 11:30" />
            </Form.Item>
          </div>

          <Form.Item name="campaignId" label="Thuộc Chiến dịch / Sự kiện lớn">
            <Select
              placeholder="Chọn chiến dịch (nếu có)"
              allowClear
              options={campaigns.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.code || 'CD'})`,
              }))}
            />
          </Form.Item>

          <Form.Item name="location" label="Địa điểm diễn ra">
            <Input placeholder="VD: Hội trường A, Sân trường UTH, Cơ sở IEC..." />
          </Form.Item>

          <Form.Item name="description" label="Mô tả yêu cầu sản xuất">
            <Input.TextArea rows={2} placeholder="Nội dung kịch bản, quy cách bàn giao sản phẩm..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Phân Công Nhân Sự & Ghi Nhận Thù Lao Phát Sinh */}
      <Modal
        title={`Phân công Ekip & Thù Lao: ${selectedJob?.title}`}
        open={isAssignModalVisible}
        onOk={handleAddAssignment}
        onCancel={() => setIsAssignModalVisible(false)}
        okText="Xác Nhận Phân Công"
        cancelText="Hủy"
      >
        <Form form={formAssign} layout="vertical">
          <Form.Item
            name="userId"
            label="Thành viên / Cộng tác viên"
            rules={[{ required: true, message: 'Vui lòng chọn nhân sự!' }]}
          >
            <Select
              placeholder="Chọn nhân sự"
              options={users.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.role === 'TEAM_LEAD' ? 'Lead' : 'Thành viên'} - ${u.department})`,
              }))}
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="role"
              label="Khối chuyên môn"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  { value: 'KY_THUAT', label: 'Kỹ thuật / Quay dựng' },
                  { value: 'MC', label: 'Dẫn chương trình (MC)' },
                  { value: 'CONTENT', label: 'Biên tập / Content' },
                  { value: 'HAU_CAN', label: 'Hậu cần / Sản xuất' },
                  { value: 'THIET_KE', label: 'Thiết kế ấn phẩm' },
                ]}
              />
            </Form.Item>

            <Form.Item
              name="dailyPay"
              label="Thù lao phát sinh trong ngày (VNĐ)"
              rules={[{ required: true, message: 'Nhập mức thù lao!' }]}
            >
              <InputNumber
                className="w-full"
                formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
                step={50000}
                min={0}
              />
            </Form.Item>
          </div>

          <Form.Item name="roleTitle" label="Chi tiết nhiệm vụ đảm nhận">
            <Input placeholder="VD: Quay clip ngắn TikTok, Dựng hopecore, MC phỏng vấn..." />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú thêm">
            <Input placeholder="Yêu cầu riêng..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Bàn Giao Thiết Bị & Cảnh Báo Trùng Lịch (SRS 3.2) */}
      <Modal
        title={`Bàn Giao Thiết Bị: ${selectedJob?.title} (Ngày ${selectedJob?.date})`}
        open={isDeviceModalVisible}
        onOk={handleAssignDevice}
        onCancel={() => {
          setIsDeviceModalVisible(false);
          setConflictAlert(null);
        }}
        okText="Gán Thiết Bị"
        cancelText="Đóng"
      >
        {conflictAlert && (
          <Alert
            message="Xung Đột Lịch Thiết Bị"
            description={conflictAlert}
            type="warning"
            showIcon
            className="mb-4"
          />
        )}

        <Form form={formDevice} layout="vertical">
          <Form.Item
            name="deviceId"
            label="Thiết bị Media cần dùng"
            rules={[{ required: true, message: 'Vui lòng chọn máy móc!' }]}
          >
            <Select
              placeholder="Chọn thiết bị"
              options={devices.map((d) => ({
                value: d.id,
                label: `[${d.code}] ${d.name} (${d.ownership === 'PERSONAL' ? 'Cá nhân' : 'Media UTH'}) - ${d.status === 'AVAILABLE' ? 'Sẵn sàng' : d.status}`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="operatorId"
            label="Nhân sự phụ trách bảo quản / vận hành (Device Operator)"
            rules={[{ required: true, message: 'Vui lòng chỉ định người phụ trách!' }]}
          >
            <Select
              placeholder="Chọn nhân sự phụ trách"
              options={users.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.phone || 'Không có SĐT'})`,
              }))}
            />
          </Form.Item>

          <Form.Item name="shiftTime" label="Khung giờ sử dụng">
            <Input placeholder={selectedJob?.shiftTime || '08:00 - 12:00'} />
          </Form.Item>

          <Form.Item name="handoverNote" label="Tình trạng bàn giao máy">
            <Input placeholder="Pin, thẻ nhớ, tình trạng thân máy trước khi giao..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
