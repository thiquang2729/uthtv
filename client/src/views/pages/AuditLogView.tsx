import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  History,
  Search,
  RefreshCw,
  DollarSign,
  Video,
  Calendar,
  Users,
  ShieldCheck,
  X,
} from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from '@/components/ui/toast';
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
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải nhật ký hoạt động!');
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
        <Badge variant="gold" className="font-semibold">
          {label}
        </Badge>
      );
    }
    if (cat === 'DEVICE') {
      return (
        <Badge variant="cyan" className="font-semibold">
          {label}
        </Badge>
      );
    }
    if (cat === 'JOB') {
      return (
        <Badge variant="info" className="font-semibold">
          {label}
        </Badge>
      );
    }
    return (
      <Badge variant="purple" className="font-semibold">
        {label}
      </Badge>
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
              <Badge variant="teal" className="text-[10px] font-bold">
                Thống Trị
              </Badge>
            ) : record.userRole === 'ADMIN' ? (
              <Badge variant="warning" className="text-[10px] font-bold">
                Ban Quản Lý (Admin)
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[10px] font-bold">
                Thành Viên / CTV
              </Badge>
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
        <div className="flex flex-col gap-1">
          <div>{getActionBadge(record)}</div>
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
    <div className="audit-page-container flex flex-col gap-4">
      <div className="audit-top-banner">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="audit-banner-title m-0">
                <History className="size-5 text-[#00a299]" />
                Nhật Ký Giám Sát Hoạt Động Quản Trị (Audit Log)
              </h2>
              <Badge variant="teal" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5">
                <ShieldCheck className="size-3.5" /> Đặc quyền Thống Trị
              </Badge>
            </div>
            <p className="audit-banner-subtitle mt-1">
              Theo dõi toàn bộ thao tác của Ban Quản Lý (Admin): chỉnh sửa lương cứng, thêm thưởng/phụ cấp, thêm/xóa thiết bị, bàn giao máy móc, tạo Job và chấm công.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <InputGroup className="w-full sm:w-72 bg-background">
              <InputGroupAddon align="inline-start">
                <Search className="size-3.5 text-muted-foreground" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Tìm theo tên Admin, nhân sự, thiết bị, Job..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="text-xs"
              />
              {search && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setSearch('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
            <Button variant="outline" onClick={loadLogs} size="default" className="w-full sm:w-auto">
              <RefreshCw data-icon="inline-start" className={loading ? 'animate-spin' : undefined} />
              Làm mới
            </Button>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-100">
          <Tabs
            value={categoryFilter}
            onValueChange={(val) => setCategoryFilter(String(val))}
          >
            <TabsList className="flex-wrap h-auto">
              {[
                { key: 'ALL', label: 'Tất cả hoạt động', icon: <History /> },
                { key: 'PAYROLL', label: 'Lương, Thưởng & Kỳ Lương', icon: <DollarSign /> },
                { key: 'DEVICE', label: 'Thêm Thiết Bị & Bàn Giao Máy', icon: <Video /> },
                { key: 'JOB', label: 'Tạo Job & Sửa Thù Lao', icon: <Calendar /> },
                { key: 'PERSONNEL', label: 'Quản Lý Nhân Sự', icon: <Users /> },
              ].map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key} className="text-xs font-semibold">
                  {tab.icon}
                  <span>{tab.label}</span>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-bold">
                    {countByCat(tab.key)}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="audit-table-card">
        <DataTable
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
