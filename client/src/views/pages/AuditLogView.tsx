import React, { useState, useEffect } from 'react';
import { Table, Tag, Button, Input } from 'antd';
import {
  HistoryOutlined,
  SearchOutlined,
  ReloadOutlined,
  DollarOutlined,
  VideoCameraOutlined,
  CalendarOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { AuditLog } from '../../models/entities';
import { auditApi } from '../../controllers';
import './AuditLogView.css';

export const AuditLogView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await auditApi.getLogs(200);
      setLogs(data);
    } catch {
      // ignore error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const getActionBadge = (record: AuditLog) => {
    const label = record.actionLabel || record.action;
    const cat = record.actionCategory;

    if (cat === 'PAYROLL') {
      return (
        <Tag color="gold" className="font-semibold text-xs m-0 px-2.5 py-0.5 rounded-md">
          💰 {label}
        </Tag>
      );
    }
    if (cat === 'DEVICE') {
      return (
        <Tag color="cyan" className="font-semibold text-xs m-0 px-2.5 py-0.5 rounded-md">
          📷 {label}
        </Tag>
      );
    }
    if (cat === 'JOB') {
      return (
        <Tag color="blue" className="font-semibold text-xs m-0 px-2.5 py-0.5 rounded-md">
          🎬 {label}
        </Tag>
      );
    }
    return (
      <Tag color="purple" className="font-semibold text-xs m-0 px-2.5 py-0.5 rounded-md">
        👥 {label}
      </Tag>
    );
  };

  const filteredLogs = logs.filter((l) => {
    if (categoryFilter !== 'ALL' && l.actionCategory !== categoryFilter) {
      return false;
    }
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      (l.actionLabel && l.actionLabel.toLowerCase().includes(term)) ||
      (l.entityLabel && l.entityLabel.toLowerCase().includes(term)) ||
      (l.userName && l.userName.toLowerCase().includes(term)) ||
      (l.summary && l.summary.toLowerCase().includes(term))
    );
  });

  const columns = [
    {
      title: 'Thời Gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 155,
      render: (t: string) => (
        <div className="text-xs font-mono text-slate-600">
          <div className="font-semibold text-slate-800">{dayjs(t).format('DD/MM/YYYY')}</div>
          <div className="text-[11px] text-slate-400">{dayjs(t).format('HH:mm:ss')}</div>
        </div>
      ),
    },
    {
      title: 'Người Thực Hiện (Admin)',
      key: 'actor',
      width: 210,
      render: (_: any, record: AuditLog) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-slate-800">{record.userName || 'Quản trị viên'}</span>
          <div>
            {record.userRole === 'SUPER_ADMIN' ? (
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7f6] text-[#007a73] border border-[#99f6e4]">
                Thống Trị
              </span>
            ) : (
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                Ban Quản Lý (Admin)
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Hành Động Quản Trị',
      key: 'action',
      width: 210,
      render: (_: any, record: AuditLog) => (
        <div className="space-y-1">
          {getActionBadge(record)}
          <div className="text-[11px] text-slate-400 font-medium">
            Phân hệ: <span className="text-slate-600">{record.entityLabel || record.entity}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Nội Dung Thao Tác Chi Tiết (Admin Đã Làm Gì)',
      key: 'summary',
      render: (_: any, record: AuditLog) => (
        <div className="text-xs sm:text-[13px] text-slate-800 font-medium leading-relaxed py-0.5">
          {record.summary || 'Thao tác quản trị hệ thống'}
        </div>
      ),
    },
  ];

  const countByCat = (cat: string) =>
    cat === 'ALL' ? logs.length : logs.filter((l) => l.actionCategory === cat).length;

  return (
    <div className="audit-page-container space-y-4">
      <div className="audit-top-banner">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="audit-banner-title m-0">
                <HistoryOutlined style={{ color: '#00a299' }} />
                Nhật Ký Giám Sát Hoạt Động Quản Trị (Audit Log)
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7f6] text-[#007a73] border border-[#99f6e4]">
                <SafetyCertificateOutlined /> Đặc quyền Thống Trị
              </span>
            </div>
            <p className="audit-banner-subtitle mt-1">
              Theo dõi toàn bộ thao tác của Ban Quản Lý (Admin): chỉnh sửa lương cứng, thêm thưởng/phụ cấp, thêm/xóa thiết bị, bàn giao máy móc, tạo Job và chấm công.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <Input
              placeholder="Tìm theo tên Admin, nhân sự, thiết bị, Job..."
              prefix={<SearchOutlined className="text-slate-400 text-xs" />}
              size="middle"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-72"
              allowClear
            />
            <Button icon={<ReloadOutlined />} onClick={loadLogs} size="middle" className="w-full sm:w-auto">
              Làm mới
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3.5 border-t border-slate-100">
          {[
            { key: 'ALL', label: 'Tất cả hoạt động', icon: <HistoryOutlined /> },
            { key: 'PAYROLL', label: 'Lương, Thưởng & Kỳ Lương', icon: <DollarOutlined /> },
            { key: 'DEVICE', label: 'Thêm Thiết Bị & Bàn Giao Máy', icon: <VideoCameraOutlined /> },
            { key: 'JOB', label: 'Tạo Job & Sửa Thù Lao', icon: <CalendarOutlined /> },
            { key: 'PERSONNEL', label: 'Quản Lý Nhân Sự', icon: <TeamOutlined /> },
          ].map((tab) => {
            const active = categoryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategoryFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[#007a73] text-white border-[#005f5a]'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-[#007a73] hover:text-[#007a73]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    active ? 'bg-[#005f5a] text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {countByCat(tab.key)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="audit-table-card">
        <Table
          dataSource={filteredLogs}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 12 }}
          size="middle"
          scroll={{ x: 820 }}
          locale={{
            emptyText: 'Chưa có thao tác quản trị nào được ghi nhận trong phân hệ này.',
          }}
        />
      </div>
    </div>
  );
};
