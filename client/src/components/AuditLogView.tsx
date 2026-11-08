import React, { useState, useEffect } from 'react';
import { Table, Tag, Button, Input, Card } from 'antd';
import { HistoryOutlined, SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { AuditLog } from '../types';
import { auditApi } from '../services/supabaseApi';
import './AuditLogView.css';

export const AuditLogView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await auditApi.getLogs(100);
      setLogs(data);
    } catch {
      // error handling
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const getActionTag = (action: string) => {
    switch (action) {
      case 'INIT_SYSTEM':
        return <Tag color="blue">Khởi tạo hệ thống</Tag>;
      case 'CREATE_PERIOD':
        return <Tag color="purple">Tạo kỳ lương</Tag>;
      case 'APPROVE_PAYROLL':
        return <Tag color="green">Duyệt bảng lương</Tag>;
      case 'RECORD_DAILY_JOB':
        return <Tag color="cyan">Ghi nhận Job</Tag>;
      case 'ASSIGN_DEVICE':
        return <Tag color="orange">Gán thiết bị</Tag>;
      case 'RETURN_DEVICE':
        return <Tag color="geekblue">Trả thiết bị</Tag>;
      default:
        return <Tag>{action}</Tag>;
    }
  };

  const filteredLogs = logs.filter(
    (l) =>
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      (l.userName && l.userName.toLowerCase().includes(search.toLowerCase())) ||
      (l.details && l.details.toLowerCase().includes(search.toLowerCase()))
  );

  const columns = [
    {
      title: 'Thời Gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (t: string) => (
        <span className="text-xs font-mono text-slate-500">
          {dayjs(t).format('DD/MM/YYYY HH:mm:ss')}
        </span>
      ),
    },
    {
      title: 'Hành Động Nghiệp Vụ',
      dataIndex: 'action',
      key: 'action',
      width: 170,
      render: (act: string) => getActionTag(act),
    },
    {
      title: 'Đối Tượng (Entity)',
      dataIndex: 'entity',
      key: 'entity',
      width: 140,
      render: (ent: string) => (
        <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          {ent}
        </span>
      ),
    },
    {
      title: 'Người Thực Hiện',
      dataIndex: 'userName',
      key: 'userName',
      width: 180,
      render: (name: string) => (
        <span className="text-xs font-semibold text-blue-900">{name || 'Hệ thống'}</span>
      ),
    },
    {
      title: 'Chi Tiết Thao Tác (Audit Detail)',
      dataIndex: 'details',
      key: 'details',
      render: (d: string) => (
        <span className="text-xs text-slate-600 font-medium">{d || '-'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 m-0 flex items-center gap-2">
              <HistoryOutlined className="text-blue-600" />
              Nhật Ký Chỉnh Sửa & Kiểm Toán Hệ Thống (Audit Log)
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              SRS mục 1.1: Lưu vết toàn bộ lịch sử chỉnh sửa lương cứng, ghi nhận Job, bàn giao máy móc và duyệt chi ngân sách.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Input
              placeholder="Tìm kiếm nhật ký..."
              prefix={<SearchOutlined className="text-slate-400 text-xs" />}
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56"
              allowClear
            />
            <Button icon={<ReloadOutlined />} onClick={loadLogs} size="small">
              Làm mới
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <Table
          dataSource={filteredLogs}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 12 }}
          size="middle"
        />
      </div>
    </div>
  );
};
