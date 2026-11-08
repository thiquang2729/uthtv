import React, { useState } from 'react';
import { Form, Input, Button, message, Checkbox } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { User } from '../types';
import { authApi } from '../services/supabaseApi';
import './Login.css';

interface LoginProps {
  onLoginSuccess: (user: User) => void;
  availableUsers: User[];
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleLogin = async (values: { email: string; password: string; remember?: boolean }) => {
    setLoading(true);
    try {
      const response = await authApi.login(values.email, values.password);
      message.success(`Chào mừng ${response.user.name}!`);
      
      // Save remember me preference
      if (values.remember) {
        localStorage.setItem('uth_remember_me', 'true');
      } else {
        localStorage.removeItem('uth_remember_me');
      }
      
      onLoginSuccess(response.user);
    } catch (error: any) {
      message.error('Đăng nhập thất bại! Email hoặc mật khẩu không đúng');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      {/* Background gradient */}
      <div className="login-bg"></div>

      {/* Login card */}
      <div className="login-card">
        {/* Logo and title */}
        <div className="login-header">
          <img src="/assets/logo-uthtv.png" alt="UTH-TV" className="login-logo" />
          <h1 className="login-title">UTH-TV MEDIA</h1>
          <p className="login-subtitle">Hệ Thống Chấm Công & Quản Lý Thiết Bị</p>
        </div>

        {/* Login form */}
        <Form
          form={form}
          onFinish={handleLogin}
          layout="vertical"
          className="login-form"
        >
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Vui lòng nhập email!' },
              { type: 'email', message: 'Email không hợp lệ!' }
            ]}
          >
            <Input
              size="large"
              placeholder="Nhập email của bạn"
              prefix={<UserOutlined className="text-slate-400" />}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
          >
            <Input.Password
              size="large"
              placeholder="Nhập mật khẩu"
              prefix={<LockOutlined className="text-slate-400" />}
            />
          </Form.Item>

          <Form.Item name="remember" valuePropName="checked" initialValue={true}>
            <Checkbox>Ghi nhớ đăng nhập</Checkbox>
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              loading={loading}
              block
              className="login-button"
            >
              Đăng Nhập
            </Button>
          </Form.Item>
        </Form>

        {/* Footer */}
        <div className="login-footer">
          <p>© 2026 UTH-TV Media Hub</p>
          <p>Trường Đại Học Giao Thông Vận Tải TP.HCM</p>
        </div>
      </div>
    </div>
  );
};
