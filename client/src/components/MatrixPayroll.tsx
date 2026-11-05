import React, { useState } from 'react';
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  InputNumber,
  Input,
  Select,
  message,
  Popover,
  Tooltip,
  Card,
  Popconfirm,
} from 'antd';
import {
  FileExcelOutlined,
  CheckCircleOutlined,
  LockOutlined,
  UnlockOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  InfoCircleOutlined,
  DollarOutlined,
  TeamOutlined,
  CalendarOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { MatrixResponse, MatrixRow, User } from '../types';
import { payrollApi } from '../services/api';

interface MatrixPayrollProps {
  data: MatrixResponse | null;
  loading: boolean;
  currentUser: User | null;
  onRefresh: () => void;
  onSelectPeriod: (month: number, year: number) => void;
}

export const MatrixPayroll: React.FC<MatrixPayrollProps> = ({
  data,
  loading,
  currentUser,
  onRefresh,
  onSelectPeriod,
}) => {
  const [selectedUserForSalary, setSelectedUserForSalary] = useState<MatrixRow | null>(null);
  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);
  const [isDirectPayoutModalVisible, setIsDirectPayoutModalVisible] = useState(false);
  const [filterDepartment, setFilterDepartment] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const [formSalary] = Form.useForm();
  const [formDirectPayout] = Form.useForm();

  const isAdmin = currentUser?.role === 'ADMIN';

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const formatNumberShort = (num: number = 0) => {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}tr`;
    }
    if (num >= 1000) {
      return `${Math.round(num / 1000)}k`;
    }
    return `${num}`;
  };

  const handleExportExcel = () => {
    if (!data) return;
    const url = payrollApi.exportExcelUrl(data.month, data.year);
    window.open(url, '_blank');
    message.success('Đang tạo và tải file Excel bảng lương UTH-TV...');
  };

  const handleApprovePeriod = async () => {
    if (!data) return;
    try {
      await payrollApi.approvePeriod(data.period.id, currentUser?.name || 'Admin Tâm');
      message.success('Đã duyệt toàn bộ bảng lương kỳ này!');
      onRefresh();
    } catch {
      message.error('Duyệt bảng lương thất bại!');
    }
  };

  const handleToggleLock = async () => {
    if (!data) return;
    try {
      await payrollApi.lockPeriod(data.period.id, !data.period.isLocked);
      message.success(data.period.isLocked ? 'Đã mở khóa kỳ lương!' : 'Đã khóa bảng lương an toàn!');
      onRefresh();
    } catch {
      message.error('Thao tác khóa thất bại!');
    }
  };

  const handleSaveFixedSalary = async () => {
    if (!data || !selectedUserForSalary) return;
    try {
      const values = await formSalary.validateFields();
      await payrollApi.updateFixedSalary(
        data.period.id,
        selectedUserForSalary.userId,
        values.fixedSalary,
        values.payoutSource,
        values.delegateNote
      );
      message.success(`Đã cập nhật lương cứng cho ${selectedUserForSalary.name}!`);
      setIsSalaryModalVisible(false);
      onRefresh();
    } catch {
      message.error('Lưu thông tin thất bại!');
    }
  };

  const handleAddDirectPayout = async () => {
    if (!data) return;
    try {
      const values = await formDirectPayout.validateFields();
      await payrollApi.addDirectPayout(
        data.period.id,
        values.userId,
        values.amount,
        values.reason,
        values.date
      );
      message.success('Đã thêm khoản chi trực tiếp / Thưởng sự kiện!');
      formDirectPayout.resetFields();
      setIsDirectPayoutModalVisible(false);
      onRefresh();
    } catch {
      message.error('Thêm khoản chi thất bại!');
    }
  };

  const handleDeleteDirectPayout = async (id: string) => {
    try {
      await payrollApi.deleteDirectPayout(id);
      message.success('Đã xóa khoản chi!');
      onRefresh();
    } catch {
      message.error('Xóa thất bại!');
    }
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-500">
        Đang tải dữ liệu ma trận chấm công...
      </div>
    );
  }

  // Filter rows
  const filteredRows = data.rows.filter((row) => {
    const matchesDept = filterDepartment === 'ALL' || row.department === filterDepartment;
    const matchesSearch =
      row.name.toLowerCase().includes(searchText.toLowerCase()) ||
      row.payoutSource.toLowerCase().includes(searchText.toLowerCase()) ||
      (row.delegateNote && row.delegateNote.toLowerCase().includes(searchText.toLowerCase()));
    return matchesDept && matchesSearch;
  });

  // Build Table Columns for Ant Design
  const columns: any[] = [
    {
      title: 'STT',
      dataIndex: 'index',
      key: 'index',
      width: 50,
      fixed: 'left',
      align: 'center',
      render: (_: any, __: any, index: number) => (
        <span className="text-slate-500 font-medium">{index + 1}</span>
      ),
    },
    {
      title: 'Nhân Sự',
      dataIndex: 'name',
      key: 'name',
      width: 170,
      fixed: 'left',
      render: (name: string, record: MatrixRow) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
            {name}
            {record.role === 'ADMIN' && (
              <span className="text-[10px] text-red-500 bg-red-50 px-1 py-0.2 rounded font-normal">Admin</span>
            )}
            {record.role === 'TEAM_LEAD' && (
              <span className="text-[10px] text-blue-500 bg-blue-50 px-1 py-0.2 rounded font-normal">Lead</span>
            )}
          </div>
          <div className="text-[10px] text-slate-400">
            {record.department} • {record.bankNumber ? `${record.bankName} (${record.bankNumber})` : 'Chưa nhập TK'}
          </div>
        </div>
      ),
    },
    {
      title: (
        <div className="text-center">
          <div>Lương Cứng</div>
          <div className="text-[10px] font-normal text-sky-200">(Fixed)</div>
        </div>
      ),
      dataIndex: 'fixedSalary',
      key: 'fixedSalary',
      width: 110,
      fixed: 'left',
      align: 'right',
      render: (val: number, record: MatrixRow) => (
        <div className="flex items-center justify-end space-x-1">
          <span className={`font-semibold ${val > 0 ? 'text-indigo-700' : 'text-slate-400'}`}>
            {formatNumberShort(val)}
          </span>
          {isAdmin && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined className="text-slate-400 hover:text-blue-600 text-xs" />}
              onClick={() => {
                setSelectedUserForSalary(record);
                formSalary.setFieldsValue({
                  fixedSalary: record.fixedSalary,
                  payoutSource: record.payoutSource,
                  delegateNote: record.delegateNote,
                });
                setIsSalaryModalVisible(true);
              }}
            />
          )}
        </div>
      ),
    },
  ];

  // Dynamically add all days of the month
  data.days.forEach((dayNum) => {
    // Check if any user had work on this day
    const hasJobOnDay = data.rows.some((r) => r.dailyData[dayNum]?.amount > 0);

    columns.push({
      title: (
        <div className={`text-center ${hasJobOnDay ? 'text-amber-300 font-bold' : 'text-sky-100'}`}>
          <div>N{dayNum}</div>
        </div>
      ),
      dataIndex: ['dailyData', dayNum],
      key: `day_${dayNum}`,
      width: 60,
      align: 'center',
      render: (dailyInfo: { amount: number; jobs: any[] }) => {
        if (!dailyInfo || dailyInfo.amount === 0) {
          return <span className="text-slate-300 text-[11px]">-</span>;
        }

        const popoverContent = (
          <div className="max-w-xs p-1">
            <div className="font-semibold text-slate-800 text-xs border-b pb-1 mb-1.5 flex justify-between items-center">
              <span>Job Ngày {dayNum}/{data.month}</span>
              <Tag color="green" className="text-[10px] m-0">+{formatVND(dailyInfo.amount)}</Tag>
            </div>
            <div className="space-y-1.5">
              {dailyInfo.jobs.map((j: any, i: number) => (
                <div key={i} className="text-xs bg-slate-50 p-1.5 rounded border border-slate-200">
                  <div className="font-medium text-slate-700">{j.jobTitle}</div>
                  <div className="text-[11px] text-slate-500 flex justify-between mt-0.5">
                    <span>Vai trò: <span className="text-blue-600">{j.roleTitle || j.role}</span></span>
                    <span className="font-semibold text-slate-700">{formatVND(j.dailyPay)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

        return (
          <Popover content={popoverContent} trigger="hover" title={null}>
            <div className="matrix-cell-active text-[11px]">
              {formatNumberShort(dailyInfo.amount)}
            </div>
          </Popover>
        );
      },
    });
  });

  // Summary Columns
  columns.push(
    {
      title: (
        <div className="text-center">
          <div>Tổng Phát Sinh</div>
          <div className="text-[10px] font-normal text-sky-200">(∑ Variable)</div>
        </div>
      ),
      dataIndex: 'totalVariablePay',
      key: 'totalVariablePay',
      width: 125,
      align: 'right',
      render: (val: number, record: MatrixRow) => (
        <div className="text-right">
          <div className="font-bold text-emerald-700 text-xs">{formatVND(val)}</div>
          <div className="text-[10px] text-slate-400">({record.totalWorkDays} ngày làm)</div>
        </div>
      ),
    },
    {
      title: (
        <div className="text-center">
          <div>Chi Trực Tiếp / Thưởng</div>
          <div className="text-[10px] font-normal text-sky-200">(Extra)</div>
        </div>
      ),
      dataIndex: 'totalDirectPayout',
      key: 'totalDirectPayout',
      width: 130,
      align: 'right',
      render: (val: number, record: MatrixRow) => {
        if (val === 0) return <span className="text-slate-300">-</span>;

        const detailPopover = (
          <div className="max-w-xs p-1">
            <div className="font-semibold text-slate-800 text-xs border-b pb-1 mb-1">
              Khoản chi trực tiếp / Thưởng sự kiện:
            </div>
            {record.directPayouts.map((dp: any) => (
              <div key={dp.id} className="text-xs py-1 border-b border-slate-100 flex justify-between items-center">
                <div>
                  <div className="font-medium text-slate-700">{dp.reason}</div>
                  <div className="text-[10px] text-slate-400">{dp.date}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-orange-600">{formatVND(dp.amount)}</span>
                  {isAdmin && (
                    <Button
                      type="text"
                      danger
                      size="small"
                      icon={<DeleteOutlined className="text-[10px]" />}
                      onClick={() => handleDeleteDirectPayout(dp.id)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        );

        return (
          <Popover content={detailPopover} trigger="hover">
            <span className="font-semibold text-orange-600 cursor-pointer underline decoration-dotted text-xs">
              {formatVND(val)}
            </span>
          </Popover>
        );
      },
    },
    {
      title: (
        <div className="text-center">
          <div>TỔNG LƯƠNG THÁNG</div>
          <div className="text-[10px] font-normal text-yellow-300">(Fixed + Variable + Extra)</div>
        </div>
      ),
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      width: 150,
      align: 'right',
      render: (val: number) => (
        <div className="font-black text-blue-900 bg-sky-50 py-1 px-2 rounded border border-blue-200 text-xs">
          {formatVND(val)}
        </div>
      ),
    },
    {
      title: 'Nguồn Chi & Ủy Quyền',
      dataIndex: 'payoutSource',
      key: 'payoutSource',
      width: 180,
      render: (src: string, record: MatrixRow) => (
        <div>
          <Tag color="geekblue" className="font-semibold text-xs">
            {src || 'Tâm chuyển'}
          </Tag>
          {record.delegateNote && (
            <div className="text-[11px] text-slate-500 mt-0.5 italic">
              {record.delegateNote}
            </div>
          )}
        </div>
      ),
    }
  );

  return (
    <div className="space-y-4">
      {/* Top Banner & Controls */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800 m-0">
                {data.period.title}
              </h2>
              {data.period.status === 'APPROVED' ? (
                <Tag color="success" icon={<CheckCircleOutlined />}>Đã duyệt</Tag>
              ) : (
                <Tag color="warning">Chờ duyệt</Tag>
              )}
              {data.period.isLocked && (
                <Tag color="error" icon={<LockOutlined />}>Đã khóa kỳ</Tag>
              )}
            </div>
            <p className="text-xs text-slate-500 m-0 mt-1">
              Nguyên tắc Dual-Salary: Lương Cứng + ∑ Phát sinh các Job theo ngày + Khoản chi trực tiếp
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={`${data.month}-${data.year}`}
              onChange={(val) => {
                const [m, y] = val.split('-').map(Number);
                onSelectPeriod(m, y);
              }}
              className="w-40"
              options={[
                { value: '9-2026', label: 'Tháng 09/2026' },
                { value: '10-2026', label: 'Tháng 10/2026' },
                { value: '8-2026', label: 'Tháng 08/2026' },
              ]}
            />

            <Button
              type="primary"
              icon={<FileExcelOutlined />}
              onClick={handleExportExcel}
              className="bg-emerald-600 hover:bg-emerald-500 font-semibold"
            >
              Xuất Excel UTH-TV
            </Button>

            {isAdmin && (
              <>
                <Button
                  icon={<PlusOutlined />}
                  onClick={() => setIsDirectPayoutModalVisible(true)}
                  className="border-orange-400 text-orange-600 hover:text-orange-500"
                >
                  Thêm Thưởng / Chi Ngoài
                </Button>

                {data.period.status !== 'APPROVED' && (
                  <Popconfirm
                    title="Xác nhận duyệt toàn bộ bảng lương?"
                    description="Hành động này sẽ chốt công và tiền thù lao cho tất cả nhân sự."
                    onConfirm={handleApprovePeriod}
                    okText="Duyệt"
                    cancelText="Hủy"
                  >
                    <Button type="primary" icon={<CheckCircleOutlined />} className="bg-blue-600">
                      Duyệt Toàn Bộ
                    </Button>
                  </Popconfirm>
                )}

                <Button
                  icon={data.period.isLocked ? <UnlockOutlined /> : <LockOutlined />}
                  onClick={handleToggleLock}
                  danger={!data.period.isLocked}
                >
                  {data.period.isLocked ? 'Mở Khóa Kỳ' : 'Khóa Kỳ Lương'}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
          <Card size="small" className="bg-blue-50/60 border-blue-100">
            <div className="text-[11px] text-blue-600 font-medium">TỔNG CHI BẢNG LƯƠNG KỲ</div>
            <div className="text-lg font-black text-[#002B49] mt-0.5">
              {formatVND(data.summary.grandTotal)}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Toàn bộ nhân sự & cộng tác viên</div>
          </Card>

          <Card size="small" className="bg-indigo-50/60 border-indigo-100">
            <div className="text-[11px] text-indigo-600 font-medium">TỔNG LƯƠNG CỨNG (FIXED)</div>
            <div className="text-lg font-bold text-indigo-900 mt-0.5">
              {formatVND(data.summary.totalFixedSalary)}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Nhân sự nòng cốt & quản lý</div>
          </Card>

          <Card size="small" className="bg-emerald-50/60 border-emerald-100">
            <div className="text-[11px] text-emerald-600 font-medium">TỔNG PHÁT SINH JOB (VARIABLE)</div>
            <div className="text-lg font-bold text-emerald-900 mt-0.5">
              {formatVND(data.summary.totalVariableSalary)}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Cộng dồn từ {data.summary.totalActiveJobs} Job theo ngày</div>
          </Card>

          <Card size="small" className="bg-amber-50/60 border-amber-100">
            <div className="text-[11px] text-amber-700 font-medium">CHI TRỰC TIẾP / THƯỞNG</div>
            <div className="text-lg font-bold text-amber-900 mt-0.5">
              {formatVND(data.summary.totalDirectSalary)}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Thù lao khai giảng, tiền phòng, v.v.</div>
          </Card>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500">Khối chuyên môn:</span>
            <Select
              value={filterDepartment}
              onChange={setFilterDepartment}
              className="w-48"
              size="small"
              options={[
                { value: 'ALL', label: 'Tất cả khối chuyên môn' },
                { value: 'CONTENT', label: 'Biên tập / Content' },
                { value: 'MC', label: 'Dẫn chương trình (MC)' },
                { value: 'TECHNICAL', label: 'Kỹ thuật / Quay dựng' },
                { value: 'LOGISTICS', label: 'Hậu cần / Sản xuất' },
                { value: 'DESIGN', label: 'Thiết kế ấn phẩm' },
              ]}
            />
          </div>

          <div className="w-64">
            <Input
              placeholder="Tìm theo tên nhân sự, nguồn chi..."
              prefix={<SearchOutlined className="text-slate-400 text-xs" />}
              size="small"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
        </div>
      </div>

      {/* Interactive Matrix Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 overflow-hidden">
        <Table
          dataSource={filteredRows}
          columns={columns}
          rowKey="userId"
          loading={loading}
          pagination={false}
          scroll={{ x: 1800, y: 550 }}
          size="small"
          className="matrix-table"
        />
      </div>

      {/* Modal Điều Chỉnh Lương Cứng & Nguồn Chi (Admin) */}
      <Modal
        title={`Điều chỉnh lương cứng: ${selectedUserForSalary?.name}`}
        open={isSalaryModalVisible}
        onOk={handleSaveFixedSalary}
        onCancel={() => setIsSalaryModalVisible(false)}
        okText="Lưu Thay Đổi"
        cancelText="Đóng"
      >
        <Form form={formSalary} layout="vertical">
          <Form.Item
            name="fixedSalary"
            label="Lương cứng kỳ này (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập mức lương cứng!' }]}
          >
            <InputNumber
              className="w-full"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
              min={0}
              step={100000}
            />
          </Form.Item>

          <Form.Item name="payoutSource" label="Nguồn chi trả">
            <Select
              options={[
                { value: 'Tâm chuyển', label: 'Tâm chuyển' },
                { value: 'Ngọc chuyển', label: 'Ngọc chuyển' },
                { value: 'Nc', label: 'Nc' },
                { value: 'Chủ nhiệm duyệt', label: 'Chủ nhiệm duyệt' },
              ]}
            />
          </Form.Item>

          <Form.Item name="delegateNote" label="Ghi chú ủy quyền chi trả">
            <Input placeholder="VD: Tâm chuyển 19.920.000 VNĐ cho Thiện Nhân..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Thêm Khoản Chi Trực Tiếp / Thưởng Sự Kiện */}
      <Modal
        title="Thêm khoản chi trực tiếp / Thưởng sự kiện (SRS mục 2.3)"
        open={isDirectPayoutModalVisible}
        onOk={handleAddDirectPayout}
        onCancel={() => setIsDirectPayoutModalVisible(false)}
        okText="Thêm Khoản Chi"
        cancelText="Hủy"
      >
        <Form form={formDirectPayout} layout="vertical">
          <Form.Item
            name="userId"
            label="Nhân sự nhận chi trả"
            rules={[{ required: true, message: 'Vui lòng chọn nhân sự!' }]}
          >
            <Select
              placeholder="Chọn nhân sự"
              options={data.rows.map((r) => ({
                value: r.userId,
                label: `${r.name} (${r.department})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="amount"
            label="Số tiền chi (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập số tiền!' }]}
          >
            <InputNumber
              className="w-full"
              placeholder="VD: 500000"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val) => (val ? val.replace(/\$\s?|(,*)/g, '') : '') as any}
              min={0}
              step={50000}
            />
          </Form.Item>

          <Form.Item
            name="reason"
            label="Nội dung / Lý do chi"
            rules={[{ required: true, message: 'Vui lòng nhập lý do chi!' }]}
          >
            <Input placeholder="VD: Thù lao Khai giảng Hải Yến, Tiền phòng Bảo Trân..." />
          </Form.Item>

          <Form.Item name="date" label="Ngày chi (YYYY-MM-DD)">
            <Input placeholder="2026-09-08" defaultValue="2026-09-08" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
