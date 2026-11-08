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
  Upload,
  Image,
} from 'antd';
import {
  CheckCircleOutlined,
  DollarOutlined,
  VideoCameraOutlined,
  CalendarOutlined,
  RollbackOutlined,
  BankOutlined,
  UserOutlined,
  EditOutlined,
  QrcodeOutlined,
  UploadOutlined,
  PhoneOutlined,
  LockOutlined,
  KeyOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd';
import dayjs from 'dayjs';
import { User, MatrixResponse, Device } from '../types';
import { devicesApi, jobsApi, authApi } from '../services/supabaseApi';
import { VIETNAM_BANKS } from '../constants/banks';
import './EmployeePortal.css';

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
  const [isBankEditModalVisible, setIsBankEditModalVisible] = useState(false);
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [selectedDeviceAssignment, setSelectedDeviceAssignment] = useState<any | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [avatarFileList, setAvatarFileList] = useState<UploadFile[]>([]);
  const [formReturn] = Form.useForm();
  const [formBank] = Form.useForm();
  const [formPassword] = Form.useForm();

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  useEffect(() => {
    if (!currentUser) return;

    // Load QR code and avatar if exists
    setQrCodeUrl(currentUser.bankQRCode || '');
    setAvatarUrl(currentUser.avatarUrl || '');

    // Load jobs where currentUser is assigned
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    jobsApi.getJobs({ month: currentMonth, year: currentYear }).then((jobs) => {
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

  const handleChangePassword = async () => {
    if (!currentUser) return;

    try {
      const values = await formPassword.validateFields();
      
      // Call API to change password
      await authApi.changePassword(values.currentPassword, values.newPassword);
      
      message.success('Đổi mật khẩu thành công!');
      setIsPasswordModalVisible(false);
      formPassword.resetFields();
    } catch (error: any) {
      message.error(error.message || 'Đổi mật khẩu thất bại!');
    }
  };

  const handleUpdateBankInfo = async () => {
    if (!currentUser) return;
    
    try {
      const values = await formBank.validateFields();
      
      // Compress image to reduce size
      const compressImage = (file: File, maxWidth = 800, quality = 0.6): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const img = document.createElement('img');
            img.onload = () => {
              try {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                // Resize if too large
                if (width > maxWidth) {
                  height = (height * maxWidth) / width;
                  width = maxWidth;
                }
                
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                  reject(new Error('Cannot get canvas context'));
                  return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                
                // Convert to JPEG with compression
                const compressed = canvas.toDataURL('image/jpeg', quality);
                resolve(compressed);
              } catch (error) {
                reject(error);
              }
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = e.target?.result as string;
          };
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
      };
      
      // Convert uploaded QR file to base64 with compression
      let qrBase64 = qrCodeUrl;
      if (fileList.length > 0 && fileList[0].originFileObj) {
        qrBase64 = await compressImage(fileList[0].originFileObj, 400, 0.7);
      }

      // Convert uploaded avatar file to base64 with compression
      let avatarBase64 = avatarUrl;
      if (avatarFileList.length > 0 && avatarFileList[0].originFileObj) {
        avatarBase64 = await compressImage(avatarFileList[0].originFileObj, 300, 0.7);
      }

      const updateData = {
        name: values.name,
        phone: values.phone,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrBase64 || undefined,
        avatarUrl: avatarBase64 || undefined,
      };
      
      console.log('🔥 UPDATE DATA:', updateData);
      console.log('🔥 USER ID:', currentUser.id);
      
      const dataSize = JSON.stringify(updateData).length;
      
      if (dataSize > 10 * 1024 * 1024) {
        message.warning('Dữ liệu quá lớn, đang nén thêm...');
        // If still too large, compress more
        if (qrBase64 && fileList.length > 0) {
          qrBase64 = await compressImage(fileList[0].originFileObj!, 300, 0.5);
        }
        if (avatarBase64 && avatarFileList.length > 0) {
          avatarBase64 = await compressImage(avatarFileList[0].originFileObj!, 200, 0.5);
        }
        updateData.bankQRCode = qrBase64;
        updateData.avatarUrl = avatarBase64;
      }

      // Update user info via API
      const result = await authApi.updateUser(currentUser.id, updateData);

      message.success('Đã cập nhật thông tin cá nhân!');
      
      // Update currentUser object with new data
      const updatedUser = {
        ...currentUser,
        name: values.name,
        phone: values.phone,
        bankName: values.bankName,
        bankNumber: values.bankNumber,
        bankHolder: values.bankHolder,
        bankQRCode: qrBase64 || currentUser.bankQRCode,
        avatarUrl: avatarBase64 || currentUser.avatarUrl,
      };
      
      // Update localStorage immediately
      localStorage.setItem('uth_current_user', JSON.stringify(updatedUser));
      
      setIsBankEditModalVisible(false);
      
      // Update local state immediately
      if (qrBase64) setQrCodeUrl(qrBase64);
      if (avatarBase64) setAvatarUrl(avatarBase64);
      
      // Update currentUser in parent component and localStorage
      onRefresh();
      
      // Force reload page to update all UI
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (error: any) {
      if (error?.response?.status === 413) {
        message.error('Ảnh tải lên quá lớn! Vui lòng chọn ảnh nhỏ hơn (dưới 2MB)');
      } else {
        message.error('Cập nhật thất bại! ' + (error?.response?.data?.message || error?.message || 'Lỗi không xác định'));
      }
    }
  };

  const handleUploadChange = ({ fileList: newFileList }: any) => {
    setFileList(newFileList.slice(-1)); // Only keep last file
  };

  const handleAvatarChange = ({ fileList: newFileList }: any) => {
    setAvatarFileList(newFileList.slice(-1)); // Only keep last file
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
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold border-2 border-white/40 shadow-inner overflow-hidden">
              {avatarUrl ? (
                <img src={avatarUrl} alt={currentUser?.name} className="w-full h-full object-cover" />
              ) : (
                currentUser?.name?.charAt(0) || 'U'
              )}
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
            <div className="flex items-center justify-between mb-2">
              <div className="text-[11px] text-sky-200">Thông tin nhận chuyển khoản:</div>
              <div className="flex gap-1">
                <Button
                  type="text"
                  size="small"
                  icon={<KeyOutlined />}
                  onClick={() => {
                    formPassword.resetFields();
                    setIsPasswordModalVisible(true);
                  }}
                  className="text-white hover:text-rose-300 text-xs"
                  title="Đổi mật khẩu"
                >
                  Đổi MK
                </Button>
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    formBank.setFieldsValue({
                      name: currentUser.name,
                      phone: currentUser.phone,
                      bankName: currentUser.bankName,
                      bankNumber: currentUser.bankNumber,
                      bankHolder: currentUser.bankHolder || currentUser.name?.toUpperCase(),
                    });
                    setFileList([]);
                    setAvatarFileList([]);
                    setIsBankEditModalVisible(true);
                  }}
                  className="text-white hover:text-amber-300 text-xs"
                >
                  Chỉnh sửa
                </Button>
              </div>
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {currentUser?.bankNumber ? `${currentUser.bankName} - ${currentUser.bankNumber}` : 'Chưa cập nhật tài khoản'}
            </div>
            <div className="text-[10px] text-amber-300">
              Chủ TK: {currentUser?.bankHolder || currentUser?.name?.toUpperCase()}
            </div>
          </div>

          {/* QR Code trực quan nếu người dùng đã tải lên */}
          {qrCodeUrl && (
            <div className="bg-white p-2 rounded-xl border border-white/30 shadow-md flex flex-col items-center justify-center flex-shrink-0">
              <Image
                src={qrCodeUrl}
                alt="Mã QR Chuyển Khoản"
                width={84}
                height={84}
                className="rounded-lg object-contain"
                preview={{ mask: <div className="text-[10px] font-bold">Phóng to</div> }}
              />
              <span className="text-[10px] font-bold text-slate-600 mt-1">Mã QR Pay</span>
            </div>
          )}
        </div>

        {/* 3 Revenue Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/15">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-3 shadow-lg">
            <div className="text-xs text-blue-100 font-medium">Lương Cứng (Fixed)</div>
            <div className="text-lg font-bold text-white mt-1">{formatVND(fixedSalary)}</div>
            <div className="text-[10px] text-blue-200 mt-0.5">Cố định hàng tháng</div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg p-3 shadow-lg">
            <div className="text-xs text-emerald-100 font-medium">Tổng Tiền Công Job (Variable)</div>
            <div className="text-lg font-bold text-white mt-1">+{formatVND(variablePay)}</div>
            <div className="text-[10px] text-emerald-200 mt-0.5">Cộng dồn từ {personalJobs.length} ngày làm</div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-3 shadow-lg">
            <div className="text-xs text-purple-100 font-medium">Thưởng / Chi Khác (Extra)</div>
            <div className="text-lg font-bold text-white mt-1">+{formatVND(directPayout)}</div>
            <div className="text-[10px] text-purple-200 mt-0.5">Khoản chi sự kiện trực tiếp</div>
          </div>

          <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-lg p-3 shadow-xl font-bold">
            <div className="text-xs text-white uppercase font-extrabold">TỔNG LƯƠNG DỰ KIẾN</div>
            <div className="text-xl font-black text-white mt-1">{formatVND(totalIncome)}</div>
            <div className="text-[10px] text-amber-100 mt-0.5">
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

      {/* Modal Đổi Mật Khẩu */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <LockOutlined className="text-blue-600" />
            <span>Đổi Mật Khẩu</span>
          </div>
        }
        open={isPasswordModalVisible}
        onOk={handleChangePassword}
        onCancel={() => {
          setIsPasswordModalVisible(false);
          formPassword.resetFields();
        }}
        okText="Xác Nhận Đổi Mật Khẩu"
        cancelText="Hủy"
        width={500}
      >
        <Form form={formPassword} layout="vertical" className="mt-4">
          <Form.Item
            name="currentPassword"
            label="Mật khẩu hiện tại"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder="Nhập mật khẩu hiện tại"
            />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined className="text-slate-400" />}
              placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp!'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<KeyOutlined className="text-slate-400" />}
              placeholder="Nhập lại mật khẩu mới"
            />
          </Form.Item>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <div className="text-xs text-amber-800">
              <strong>Lưu ý:</strong>
              <ul className="mt-2 ml-4 space-y-1">
                <li>Mật khẩu phải có ít nhất 6 ký tự</li>
                <li>Nên sử dụng kết hợp chữ, số và ký tự đặc biệt</li>
                <li>Không chia sẻ mật khẩu với người khác</li>
              </ul>
            </div>
          </div>
        </Form>
      </Modal>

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

      {/* Modal Chỉnh Sửa Thông Tin Cá Nhân */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <UserOutlined className="text-blue-600" />
            <span>Cập Nhật Thông Tin Cá Nhân</span>
          </div>
        }
        open={isBankEditModalVisible}
        onOk={handleUpdateBankInfo}
        onCancel={() => setIsBankEditModalVisible(false)}
        okText="Lưu Thông Tin"
        cancelText="Hủy"
        width={650}
      >
        <div className="space-y-4">
          {/* Avatar Section */}
          <div className="border-b pb-4">
            <div className="flex items-center gap-2 mb-3">
              <UserOutlined className="text-blue-600 text-lg" />
              <span className="font-semibold text-slate-800">Ảnh Đại Diện</span>
            </div>

            <div className="flex items-center gap-4">
              <Upload
                listType="picture-circle"
                fileList={avatarFileList}
                onChange={handleAvatarChange}
                beforeUpload={() => false}
                maxCount={1}
                accept="image/*"
              >
                {avatarFileList.length === 0 && !avatarUrl && (
                  <div>
                    <UploadOutlined />
                    <div className="mt-1 text-xs">Tải ảnh</div>
                  </div>
                )}
              </Upload>

              {avatarUrl && avatarFileList.length === 0 && (
                <div className="flex items-center gap-3">
                  <Image
                    src={avatarUrl}
                    alt="Avatar"
                    width={80}
                    height={80}
                    className="rounded-full border-2 border-slate-200"
                  />
                  <div className="text-xs text-slate-600">
                    <div className="font-semibold">Ảnh hiện tại</div>
                    <Button 
                      type="link" 
                      size="small" 
                      danger
                      onClick={() => setAvatarUrl('')}
                      className="px-0"
                    >
                      Xóa ảnh
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <Form form={formBank} layout="vertical" className="mt-4">
            {/* 2 Column Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column - Personal Info & Bank Info */}
              <div className="space-y-4">
                {/* Personal Info */}
                <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                  <div className="flex items-center gap-2 mb-3">
                    <UserOutlined className="text-amber-600 text-lg" />
                    <span className="font-semibold text-slate-800">Thông Tin Cá Nhân</span>
                  </div>

                  <Form.Item
                    name="name"
                    label="Họ và Tên"
                    rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
                    className="mb-3"
                  >
                    <Input 
                      size="large"
                      placeholder="VD: Trần Phước Anh" 
                      prefix={<UserOutlined className="text-slate-400" />} 
                    />
                  </Form.Item>

                  <Form.Item
                    name="phone"
                    label="Số Điện Thoại"
                    rules={[{ pattern: /^[0-9]{10,11}$/, message: 'Số điện thoại không hợp lệ!' }]}
                    className="mb-0"
                  >
                    <Input 
                      size="large"
                      placeholder="VD: 0901234567" 
                      prefix={<PhoneOutlined className="text-slate-400" />} 
                    />
                  </Form.Item>
                </div>

                {/* Contact Info - REMOVED, merged into Personal Info above */}

                {/* Bank Info */}
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <div className="flex items-center gap-2 mb-3">
                    <BankOutlined className="text-green-600 text-lg" />
                    <span className="font-semibold text-slate-800">Thông Tin Ngân Hàng</span>
                  </div>

                  <Form.Item
                    name="bankName"
                    label="Tên Ngân Hàng"
                    rules={[{ required: true, message: 'Vui lòng chọn ngân hàng!' }]}
                    className="mb-3"
                  >
                    <Select
                      size="large"
                      showSearch
                      placeholder="🏦 Chọn hoặc tìm ngân hàng..."
                      optionFilterProp="children"
                      filterOption={(input, option) =>
                        (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                      }
                      options={VIETNAM_BANKS.map((bank) => ({
                        value: bank.name,
                        label: bank.name,
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    name="bankNumber"
                    label="Số Tài Khoản"
                    rules={[{ required: true, message: 'Vui lòng nhập số tài khoản!' }]}
                    className="mb-3"
                  >
                    <Input size="large" placeholder="VD: 0123456789" />
                  </Form.Item>

                  <Form.Item
                    name="bankHolder"
                    label="Tên Chủ Tài Khoản"
                    rules={[{ required: true, message: 'Vui lòng nhập tên chủ tài khoản!' }]}
                    className="mb-0"
                  >
                    <Input size="large" placeholder="VD: NGUYEN VAN A" style={{ textTransform: 'uppercase' }} />
                  </Form.Item>
                </div>
              </div>

              {/* Right Column - QR Code & Avatar */}
              <div className="space-y-4">
                {/* QR Code Section */}
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <div className="flex items-center gap-2 mb-3">
                    <QrcodeOutlined className="text-purple-600 text-lg" />
                    <span className="font-semibold text-slate-800">Mã QR Chuyển Khoản</span>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    {/* Upload QR */}
                    <Upload
                      listType="picture-card"
                      fileList={fileList}
                      onChange={handleUploadChange}
                      beforeUpload={() => false}
                      maxCount={1}
                      accept="image/*"
                      className="qr-upload"
                    >
                      {fileList.length === 0 && (
                        <div className="text-center">
                          <UploadOutlined className="text-2xl text-purple-500" />
                          <div className="mt-2 text-xs text-slate-600">Tải lên QR Code</div>
                        </div>
                      )}
                    </Upload>

                    {/* Preview existing QR */}
                    {qrCodeUrl && fileList.length === 0 && (
                      <div className="text-center">
                        <div className="text-xs text-slate-600 mb-2 font-semibold">Mã QR hiện tại:</div>
                        <Image
                          src={qrCodeUrl}
                          alt="QR Code"
                          width={120}
                          height={120}
                          className="rounded-lg border-2 border-purple-200 shadow-sm"
                        />
                        <Button 
                          type="link" 
                          size="small" 
                          danger
                          onClick={() => setQrCodeUrl('')}
                          className="mt-2"
                        >
                          Xóa QR hiện tại
                        </Button>
                      </div>
                    )}
                    
                    <div className="text-[11px] text-slate-500 text-center max-w-xs">
                      💡 Tải ảnh chụp mã QR từ app ngân hàng để nhận chuyển khoản nhanh hơn
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Form>
        </div>
      </Modal>

      {/* Modal Đổi Mật Khẩu */}
    </div>
  );
};
