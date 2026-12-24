import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import dayjs from 'dayjs';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  Lock,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { SelectField } from '@/components/ui/select-field';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import {
  systemAuditApi,
  SYSTEM_AUDIT_RESOURCE_LABELS,
  formatUserDepartmentsLabel,
  type DbChangeOperation,
  type SystemAuditEvent,
  type SessionAuditRow,
  type BusinessAnomalyItem,
  type SystemAuditSnapshot,
} from '@/controllers';

type MainAuditTab = 'changes' | 'anomalies' | 'sessions' | 'health';
type TimeRangeFilter = '24H' | '7D' | '30D' | 'ALL';

const OP_META: Record<
  DbChangeOperation,
  { label: string; variant: 'success' | 'info' | 'error' | 'secondary' }
> = {
  INSERT: { label: 'THÊM (INSERT)', variant: 'success' },
  UPDATE: { label: 'SỬA (UPDATE)', variant: 'info' },
  DELETE: { label: 'XÓA (DELETE)', variant: 'error' },
  OTHER: { label: 'KHÁC', variant: 'secondary' },
};

const ANOMALY_CATEGORY_LABEL: Record<BusinessAnomalyItem['category'], string> = {
  OVERDUE_DEVICE: 'Thiết bị quá hạn',
  PAST_INCOMPLETE_JOB: 'Job quá ngày chưa xong',
  MISSING_PROOF_OR_OVERRIDE: 'Thiếu minh chứng / Override',
};

export const SystemAuditView: React.FC = () => {
  const [snapshot, setSnapshot] = useState<SystemAuditSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<MainAuditTab>('changes');

  // Realtime auto-refresh state
  const [realtimeEnabled, setRealtimeEnabled] = useState<boolean>(true);
  const [realtimeStatus, setRealtimeStatus] = useState<
    'SUBSCRIBED' | 'DISCONNECTED' | 'ERROR'
  >('DISCONNECTED');
  const [realtimePulseCount, setRealtimePulseCount] = useState<number>(0);

  // Bộ lọc tab Biến động DB
  const [searchText, setSearchText] = useState<string>('');
  const [opFilter, setOpFilter] = useState<'ALL' | DbChangeOperation>('ALL');
  const [resourceFilter, setResourceFilter] = useState<string>('ALL');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('7D');
  const [onlySensitive, setOnlySensitive] = useState<boolean>(false);

  // Bộ lọc tab Bất thường
  const [anomalyFilter, setAnomalyFilter] = useState<
    'ALL' | BusinessAnomalyItem['category']
  >('ALL');

  // Bộ lọc tab Phiên & Tài khoản
  const [sessionFilter, setSessionFilter] = useState<
    'ALL' | 'ONLINE' | 'LOCKED' | 'INCOMPLETE'
  >('ALL');
  const [sessionSearch, setSessionSearch] = useState<string>('');

  // Dialog xem chi tiết diff
  const [selectedEvent, setSelectedEvent] = useState<SystemAuditEvent | null>(
    null
  );

  const debounceReloadRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const loadSnapshot = useCallback(async (silent: boolean = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await systemAuditApi.loadSnapshot(400);
      if (isMountedRef.current) {
        setSnapshot(data);
      }
    } catch (err: any) {
      if (!silent) {
        toast.error(err?.message || 'Không thể tải dữ liệu kiểm toán hệ thống!');
      }
    } finally {
      if (isMountedRef.current && !silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadSnapshot(false);
    return () => {
      isMountedRef.current = false;
      if (debounceReloadRef.current) {
        window.clearTimeout(debounceReloadRef.current);
      }
    };
  }, [loadSnapshot]);

  // Đăng ký lắng nghe Supabase Realtime trên bảng public.audit_logs
  useEffect(() => {
    if (!realtimeEnabled) {
      setRealtimeStatus('DISCONNECTED');
      return;
    }

    const unsubscribe = systemAuditApi.subscribeAuditLogsRealtime(
      () => {
        if (!isMountedRef.current) return;
        setRealtimePulseCount((c) => c + 1);
        if (debounceReloadRef.current) {
          window.clearTimeout(debounceReloadRef.current);
        }
        debounceReloadRef.current = window.setTimeout(() => {
          void loadSnapshot(true);
        }, 650);
      },
      (status) => {
        if (isMountedRef.current) {
          setRealtimeStatus(status);
        }
      }
    );

    return () => {
      unsubscribe();
      if (debounceReloadRef.current) {
        window.clearTimeout(debounceReloadRef.current);
      }
    };
  }, [realtimeEnabled, loadSnapshot]);

  const events = snapshot?.events || [];
  const sessions = snapshot?.sessions || [];
  const anomalies = snapshot?.anomalies || [];
  const healthChecks = snapshot?.healthChecks || [];

  // Chỉ số KPI tổng hợp
  const kpi = useMemo(() => {
    const cutoff7d = dayjs().subtract(7, 'day').valueOf();
    let insert7d = 0;
    let update7d = 0;
    let delete7d = 0;
    let sensitive7d = 0;

    for (const ev of events) {
      const ts = dayjs(ev.createdAt).valueOf();
      if (ts >= cutoff7d) {
        if (ev.operation === 'INSERT') insert7d += 1;
        else if (ev.operation === 'UPDATE') update7d += 1;
        else if (ev.operation === 'DELETE') delete7d += 1;
        if (ev.isSensitive) sensitive7d += 1;
      }
    }

    const activeSessions = sessions.filter((s) => s.isSessionActive).length;
    const lockedUsers = sessions.filter((s) => !s.isActive).length;
    const incompleteUsers = sessions.filter(
      (s) => s.isActive && (s.mustCompleteOnboarding || s.missingProfileFields.length > 0)
    ).length;

    const highAnomalies = anomalies.filter((a) => a.severity === 'HIGH').length;
    const passHealth = healthChecks.filter((c) => c.status === 'PASS').length;
    const failHealth = healthChecks.filter((c) => c.status === 'FAIL').length;

    return {
      insert7d,
      update7d,
      delete7d,
      total7d: insert7d + update7d + delete7d,
      sensitive7d,
      activeSessions,
      lockedUsers,
      incompleteUsers,
      highAnomalies,
      passHealth,
      failHealth,
    };
  }, [events, sessions, anomalies, healthChecks]);

  // Danh sách bảng xuất hiện trong log + danh sách 18 bảng chuẩn
  const resourceOptions = useMemo(() => {
    const set = new Set<string>(Object.keys(SYSTEM_AUDIT_RESOURCE_LABELS));
    events.forEach((e) => set.add(e.resource));
    return [
      { value: 'ALL', label: 'Tất cả bảng dữ liệu' },
      ...Array.from(set).map((res) => ({
        value: res,
        label: `${SYSTEM_AUDIT_RESOURCE_LABELS[res] || res} (${res})`,
      })),
    ];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const now = dayjs();
    const cutoff =
      timeRange === '24H'
        ? now.subtract(24, 'hour').valueOf()
        : timeRange === '7D'
        ? now.subtract(7, 'day').valueOf()
        : timeRange === '30D'
        ? now.subtract(30, 'day').valueOf()
        : 0;

    const q = searchText.trim().toLowerCase();

    return events.filter((ev) => {
      if (cutoff > 0 && dayjs(ev.createdAt).valueOf() < cutoff) return false;
      if (opFilter !== 'ALL' && ev.operation !== opFilter) return false;
      if (resourceFilter !== 'ALL' && ev.resource !== resourceFilter) return false;
      if (onlySensitive && !ev.isSensitive) return false;
      if (q) {
        const hit =
          ev.actorName.toLowerCase().includes(q) ||
          ev.resource.toLowerCase().includes(q) ||
          ev.resourceLabel.toLowerCase().includes(q) ||
          ev.summary.toLowerCase().includes(q) ||
          (ev.sensitiveReason || '').toLowerCase().includes(q) ||
          ev.diffs.some(
            (d) =>
              d.label.toLowerCase().includes(q) ||
              d.oldValue.toLowerCase().includes(q) ||
              d.newValue.toLowerCase().includes(q)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [events, timeRange, opFilter, resourceFilter, onlySensitive, searchText]);

  const filteredAnomalies = useMemo(() => {
    if (anomalyFilter === 'ALL') return anomalies;
    return anomalies.filter((a) => a.category === anomalyFilter);
  }, [anomalies, anomalyFilter]);

  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    return sessions
      .filter((s) => {
        if (sessionFilter === 'ONLINE' && !s.isSessionActive) return false;
        if (sessionFilter === 'LOCKED' && s.isActive) return false;
        if (
          sessionFilter === 'INCOMPLETE' &&
          !(s.isActive && (s.mustCompleteOnboarding || s.missingProfileFields.length > 0))
        ) {
          return false;
        }
        if (q) {
          return (
            s.name.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q) ||
            (s.deviceInfo || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isSessionActive !== b.isSessionActive) return a.isSessionActive ? -1 : 1;
        return (b.lastActivity || '').localeCompare(a.lastActivity || '');
      });
  }, [sessions, sessionFilter, sessionSearch]);

  const eventColumns: DataTableColumn<SystemAuditEvent>[] = [
    {
      title: 'Thời gian',
      key: 'createdAt',
      width: 138,
      render: (_: any, r: SystemAuditEvent) => (
        <div className="text-xs font-mono">
          <div className="font-semibold text-foreground">
            {dayjs(r.createdAt).format('DD/MM/YYYY')}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {dayjs(r.createdAt).format('HH:mm:ss')}
          </div>
        </div>
      ),
    },
    {
      title: 'Loại & Bảng DB',
      key: 'operation',
      width: 195,
      render: (_: any, r: SystemAuditEvent) => {
        const op = OP_META[r.operation];
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant={op.variant} className="text-[10px] font-bold">
                {op.label}
              </Badge>
              {r.isSensitive && (
                <Badge variant="warning" className="text-[10px] font-bold">
                  <ShieldAlert className="size-2.5" />
                  Nhạy cảm
                </Badge>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">{r.resourceLabel}</span>{' '}
              <span className="font-mono text-[10px]">({r.resource})</span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 185,
      render: (_: any, r: SystemAuditEvent) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-foreground">{r.actorName}</span>
          <div className="flex items-center gap-1 flex-wrap">
            {r.actorRole === 'SUPER_ADMIN' ? (
              <Badge variant="teal" className="text-[10px]">
                Thống Trị
              </Badge>
            ) : r.actorRole === 'ADMIN' ? (
              <Badge variant="warning" className="text-[10px]">
                Admin
              </Badge>
            ) : r.actorRole === 'EMPLOYEE' ? (
              <Badge variant="secondary" className="text-[10px]">
                Thành viên
              </Badge>
            ) : (
              <Badge variant="neutral" className="text-[10px]">
                Hệ thống
              </Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Thay đổi dữ liệu',
      key: 'summary',
      render: (_: any, r: SystemAuditEvent) => (
        <div className="space-y-1">
          <div className="text-xs text-foreground leading-relaxed">{r.summary}</div>
          {r.isSensitive && r.sensitiveReason && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
              Cảnh báo: {r.sensitiveReason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Diff',
      key: 'inspect',
      width: 96,
      align: 'right',
      render: (_: any, r: SystemAuditEvent) => (
        <Button
          size="xs"
          variant="outline"
          onClick={() => setSelectedEvent(r)}
          className="text-[11px]"
        >
          <Eye className="size-3" />
          Chi tiết
        </Button>
      ),
    },
  ];

  const anomalyColumns: DataTableColumn<BusinessAnomalyItem>[] = [
    {
      title: 'Mức độ',
      key: 'severity',
      width: 110,
      render: (_: any, r: BusinessAnomalyItem) => (
        <Badge variant={r.severity === 'HIGH' ? 'error' : 'warning'} className="font-bold">
          {r.severity === 'HIGH' ? 'Cao' : 'Trung bình'}
        </Badge>
      ),
    },
    {
      title: 'Phân loại',
      key: 'category',
      width: 185,
      render: (_: any, r: BusinessAnomalyItem) => (
        <Badge variant="outline" className="text-[11px]">
          {ANOMALY_CATEGORY_LABEL[r.category]}
        </Badge>
      ),
    },
    {
      title: 'Mô tả bất thường',
      key: 'title',
      render: (_: any, r: BusinessAnomalyItem) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-foreground">{r.title}</div>
          <div className="text-[11px] text-muted-foreground leading-relaxed">
            {r.description}
          </div>
        </div>
      ),
    },
    {
      title: 'Liên quan',
      key: 'related',
      width: 185,
      render: (_: any, r: BusinessAnomalyItem) => (
        <div className="text-xs space-y-0.5">
          <div className="font-medium text-foreground">{r.relatedUser || '—'}</div>
          {r.relatedDepartment && (
            <div className="text-[11px] text-muted-foreground">
              {formatUserDepartmentsLabel(r.relatedDepartment)}
            </div>
          )}
          {r.date && (
            <div className="text-[10px] font-mono text-muted-foreground">
              {dayjs(r.date).format('DD/MM/YYYY')}
            </div>
          )}
        </div>
      ),
    },
  ];

  const sessionColumns: DataTableColumn<SessionAuditRow>[] = [
    {
      title: 'Tài khoản',
      key: 'user',
      width: 220,
      render: (_: any, r: SessionAuditRow) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
            <span>{r.name}</span>
            {!r.isActive && (
              <Badge variant="error" className="text-[10px]">
                <Lock className="size-2.5" /> Đã khóa
              </Badge>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground truncate">{r.email}</div>
        </div>
      ),
    },
    {
      title: 'Vai trò & Ban',
      key: 'role',
      width: 175,
      render: (_: any, r: SessionAuditRow) => (
        <div className="space-y-1">
          <Badge
            variant={
              r.role === 'SUPER_ADMIN'
                ? 'teal'
                : r.role === 'ADMIN'
                ? 'warning'
                : 'secondary'
            }
            className="text-[10px]"
          >
            {r.role === 'SUPER_ADMIN'
              ? 'Thống Trị'
              : r.role === 'ADMIN'
              ? 'Admin'
              : 'Thành viên'}
          </Badge>
          <div className="text-[11px] text-muted-foreground">
            {formatUserDepartmentsLabel(r.department)}
          </div>
        </div>
      ),
    },
    {
      title: 'Phiên đăng nhập',
      key: 'session',
      width: 195,
      render: (_: any, r: SessionAuditRow) => (
        <div className="space-y-1">
          {r.isSessionActive ? (
            <Badge variant="success" className="text-[10px] font-bold">
              Đang hoạt động
            </Badge>
          ) : (
            <Badge variant="neutral" className="text-[10px]">
              Ngoại tuyến
            </Badge>
          )}
          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]" title={r.deviceInfo || undefined}>
            {r.deviceInfo || 'Chưa có thiết bị'}
          </div>
        </div>
      ),
    },
    {
      title: 'Hoạt động gần nhất',
      key: 'lastActivity',
      width: 155,
      render: (_: any, r: SessionAuditRow) => (
        <div className="text-[11px] font-mono text-muted-foreground space-y-0.5">
          <div>
            {r.lastActivity ? dayjs(r.lastActivity).format('DD/MM HH:mm:ss') : '—'}
          </div>
          {r.sessionExpiresAt && r.isSessionActive && (
            <div className="text-[10px] text-emerald-700 dark:text-emerald-300">
              Hết hạn: {dayjs(r.sessionExpiresAt).format('DD/MM HH:mm')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tình trạng hồ sơ',
      key: 'profile',
      render: (_: any, r: SessionAuditRow) => {
        if (!r.isActive) {
          return <span className="text-[11px] text-rose-600 dark:text-rose-400">Tài khoản bị vô hiệu hóa</span>;
        }
        if (!r.mustCompleteOnboarding && r.missingProfileFields.length === 0) {
          return (
            <Badge variant="success" className="text-[10px]">
              Đầy đủ hồ sơ
            </Badge>
          );
        }
        return (
          <div className="flex flex-wrap gap-1">
            {r.mustCompleteOnboarding && (
              <Badge variant="warning" className="text-[10px]">
                Chưa Onboarding
              </Badge>
            )}
            {r.missingProfileFields.map((field) => (
              <Badge key={field} variant="outline" className="text-[10px] text-amber-700 dark:text-amber-300">
                Thiếu {field}
              </Badge>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Banner đầu trang */}
      <Card className="border-border/80 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="m-0 text-base sm:text-lg font-extrabold tracking-tight text-foreground flex items-center gap-2">
                  <ShieldCheck className="size-5 text-primary shrink-0" />
                  <span>Kiểm Toán &amp; Bảo Mật Hệ Thống</span>
                </h2>
                <Badge variant="teal" className="text-[11px] font-bold">
                  Đặc quyền Thống Trị · Chỉ Đọc
                </Badge>
                <Badge
                  variant={
                    realtimeEnabled && realtimeStatus === 'SUBSCRIBED'
                      ? 'success'
                      : realtimeEnabled && realtimeStatus === 'ERROR'
                      ? 'warning'
                      : 'neutral'
                  }
                  className="text-[10px] font-bold"
                >
                  <Radio
                    className={
                      realtimeEnabled && realtimeStatus === 'SUBSCRIBED'
                        ? 'size-3 animate-pulse'
                        : 'size-3'
                    }
                  />
                  {realtimeEnabled
                    ? realtimeStatus === 'SUBSCRIBED'
                      ? `Realtime đang bật${realtimePulseCount > 0 ? ` (+${realtimePulseCount})` : ''}`
                      : realtimeStatus === 'ERROR'
                      ? 'Realtime tạm gián đoạn'
                      : 'Đang kết nối Realtime...'
                    : 'Realtime đang tắt'}
                </Badge>
              </div>
              <p className="m-0 text-xs sm:text-[13px] text-muted-foreground">
                Giám sát toàn bộ biến động dữ liệu Database (Thêm / Sửa / Xóa), thao tác nhạy cảm, phiên đăng nhập, bất thường nghiệp vụ và sức khỏe bảo mật RLS/migration.
              </p>
              {snapshot?.loadedAt && (
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Clock className="size-3" />
                  <span>
                    Đồng bộ gần nhất: {dayjs(snapshot.loadedAt).format('HH:mm:ss · DD/MM/YYYY')}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant={realtimeEnabled ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setRealtimeEnabled((v) => !v)}
              >
                <Radio className="size-3.5" />
                {realtimeEnabled ? 'Tắt Realtime' : 'Bật Realtime'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadSnapshot(false)}
                disabled={loading}
              >
                <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
                Làm mới
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 Thẻ KPI tổng quan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card className="border-border/80">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Biến động DB (7 ngày)
              </span>
              <Database className="size-4 text-primary" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums">
              {kpi.total7d}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px]">
              <Badge variant="success" className="text-[10px]">
                +{kpi.insert7d} Thêm
              </Badge>
              <Badge variant="info" className="text-[10px]">
                ~{kpi.update7d} Sửa
              </Badge>
              <Badge variant="error" className="text-[10px]">
                -{kpi.delete7d} Xóa
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Thao tác Nhạy cảm (7 ngày)
              </span>
              <ShieldAlert className="size-4 text-amber-500" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums">
              {kpi.sensitive7d}
            </div>
            <p className="mt-1.5 m-0 text-[11px] text-muted-foreground">
              Lệnh Xóa, sửa lương/thưởng, phân quyền &amp; khóa tài khoản
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Bất thường Nghiệp vụ
              </span>
              <AlertTriangle
                className={
                  kpi.highAnomalies > 0 ? 'size-4 text-rose-500' : 'size-4 text-emerald-500'
                }
              />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums">
              {anomalies.length}
            </div>
            <p className="mt-1.5 m-0 text-[11px] text-muted-foreground">
              {kpi.highAnomalies > 0
                ? `${kpi.highAnomalies} cảnh báo mức Cao cần đối soát`
                : 'Không có bất thường nghiêm trọng'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Phiên mở &amp; Sức khỏe DB
              </span>
              <Activity className="size-4 text-primary" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums">
              {kpi.activeSessions}{' '}
              <span className="text-xs font-semibold text-muted-foreground">
                phiên · {kpi.passHealth}/{healthChecks.length} đạt
              </span>
            </div>
            <p className="mt-1.5 m-0 text-[11px] text-muted-foreground">
              {kpi.lockedUsers} bị khóa · {kpi.incompleteUsers} thiếu hồ sơ
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Thanh chuyển 4 Tab kiểm toán */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MainAuditTab)}
      >
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="changes" className="text-xs font-semibold">
            <Database className="size-3.5" />
            <span>Biến động DB &amp; Nhạy cảm</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
              {events.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="anomalies" className="text-xs font-semibold">
            <AlertTriangle className="size-3.5" />
            <span>Bất thường Nghiệp vụ</span>
            <Badge
              variant={kpi.highAnomalies > 0 ? 'error' : 'secondary'}
              className="px-1.5 py-0 text-[10px]"
            >
              {anomalies.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="sessions" className="text-xs font-semibold">
            <Users className="size-3.5" />
            <span>Phiên &amp; Tài khoản</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
              {kpi.activeSessions}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="health" className="text-xs font-semibold">
            <ShieldCheck className="size-3.5" />
            <span>Sức khỏe DB &amp; Bảo mật</span>
            <Badge
              variant={kpi.failHealth > 0 ? 'error' : 'success'}
              className="px-1.5 py-0 text-[10px]"
            >
              {kpi.passHealth}/{healthChecks.length}
            </Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* TAB 1: BIẾN ĐỘNG DATABASE (INSERT / UPDATE / DELETE) & THAO TÁC NHẠY CẢM */}
      {activeTab === 'changes' && (
        <Card className="border-border/80">
          <CardHeader className="pb-3 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center gap-2.5 justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'INSERT', label: 'Thêm (INSERT)' },
                    { key: 'UPDATE', label: 'Sửa (UPDATE)' },
                    { key: 'DELETE', label: 'Xóa (DELETE)' },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.key}
                    size="xs"
                    variant={opFilter === item.key ? 'default' : 'outline'}
                    onClick={() => setOpFilter(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
                <Button
                  size="xs"
                  variant={onlySensitive ? 'default' : 'outline'}
                  onClick={() => setOnlySensitive((v) => !v)}
                  className={
                    onlySensitive
                      ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-600'
                      : ''
                  }
                >
                  <ShieldAlert className="size-3" />
                  Chỉ thao tác nhạy cảm
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <SelectField
                  size="sm"
                  value={timeRange}
                  onChange={(v) => setTimeRange(v as TimeRangeFilter)}
                  className="w-full sm:w-36"
                  options={[
                    { value: '24H', label: '24 giờ qua' },
                    { value: '7D', label: '7 ngày qua' },
                    { value: '30D', label: '30 ngày qua' },
                    { value: 'ALL', label: 'Toàn bộ đã tải' },
                  ]}
                />
                <SelectField
                  size="sm"
                  value={resourceFilter}
                  onChange={(v) => setResourceFilter(String(v || 'ALL'))}
                  className="w-full sm:w-56"
                  options={resourceOptions}
                />
                <InputGroup className="w-full sm:w-60 bg-background">
                  <InputGroupAddon align="inline-start">
                    <Search className="size-3.5 text-muted-foreground" />
                  </InputGroupAddon>
                  <InputGroupInput
                    placeholder="Tìm người sửa, bảng, giá trị..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    className="text-xs"
                  />
                  {searchText && (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        onClick={() => setSearchText('')}
                        aria-label="Xóa tìm kiếm"
                      >
                        <X />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <DataTable
              dataSource={filteredEvents}
              columns={eventColumns}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 12 }}
              size="middle"
              scroll={{ x: 860 }}
              locale={{
                emptyText:
                  'Không tìm thấy biến động dữ liệu nào khớp bộ lọc hiện tại.',
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* TAB 2: BẤT THƯỜNG NGHIỆP VỤ */}
      {activeTab === 'anomalies' && (
        <Card className="border-border/80">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'ALL', label: `Tất cả (${anomalies.length})` },
                  {
                    key: 'OVERDUE_DEVICE',
                    label: `Thiết bị quá hạn (${anomalies.filter((a) => a.category === 'OVERDUE_DEVICE').length})`,
                  },
                  {
                    key: 'PAST_INCOMPLETE_JOB',
                    label: `Job quá ngày (${anomalies.filter((a) => a.category === 'PAST_INCOMPLETE_JOB').length})`,
                  },
                  {
                    key: 'MISSING_PROOF_OR_OVERRIDE',
                    label: `Minh chứng / Override (${anomalies.filter((a) => a.category === 'MISSING_PROOF_OR_OVERRIDE').length})`,
                  },
                ] as const
              ).map((item) => (
                <Button
                  key={item.key}
                  size="xs"
                  variant={anomalyFilter === item.key ? 'default' : 'outline'}
                  onClick={() => setAnomalyFilter(item.key)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <DataTable
              dataSource={filteredAnomalies}
              columns={anomalyColumns}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 12 }}
              size="middle"
              scroll={{ x: 760 }}
              locale={{
                emptyText:
                  'Tuyệt vời! Không phát hiện bất thường nghiệp vụ nào trong phạm vi này.',
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* TAB 3: PHIÊN ĐĂNG NHẬP & TÀI KHOẢN */}
      {activeTab === 'sessions' && (
        <Card className="border-border/80">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'ALL', label: `Tất cả (${sessions.length})` },
                    { key: 'ONLINE', label: `Đang mở phiên (${kpi.activeSessions})` },
                    { key: 'LOCKED', label: `Bị khóa (${kpi.lockedUsers})` },
                    {
                      key: 'INCOMPLETE',
                      label: `Thiếu hồ sơ / Onboarding (${kpi.incompleteUsers})`,
                    },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.key}
                    size="xs"
                    variant={sessionFilter === item.key ? 'default' : 'outline'}
                    onClick={() => setSessionFilter(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>

              <InputGroup className="w-full sm:w-64 bg-background">
                <InputGroupAddon align="inline-start">
                  <Search className="size-3.5 text-muted-foreground" />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder="Tìm tên, email, thiết bị..."
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  className="text-xs"
                />
                {sessionSearch && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      onClick={() => setSessionSearch('')}
                      aria-label="Xóa tìm kiếm"
                    >
                      <X />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <DataTable
              dataSource={filteredSessions}
              columns={sessionColumns}
              rowKey="userId"
              loading={loading}
              pagination={{ pageSize: 12 }}
              size="middle"
              scroll={{ x: 840 }}
              locale={{
                emptyText: 'Không có tài khoản nào khớp bộ lọc hiện tại.',
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* TAB 4: SỨC KHỎE DATABASE & BẢO MẬT */}
      {activeTab === 'health' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                Danh mục kiểm tra Bảo mật &amp; Migration Database
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {healthChecks.map((check) => (
                <div
                  key={check.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border/80 bg-muted/25 p-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {check.status === 'PASS' ? (
                      <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : check.status === 'WARN' ? (
                      <AlertTriangle className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="size-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold text-foreground">
                        {check.label}
                      </div>
                      <div className="text-[11px] text-muted-foreground leading-relaxed">
                        {check.detail}
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={
                      check.status === 'PASS'
                        ? 'success'
                        : check.status === 'WARN'
                        ? 'warning'
                        : 'error'
                    }
                    className="shrink-0 text-[10px] font-bold"
                  >
                    {check.status === 'PASS'
                      ? 'Đạt'
                      : check.status === 'WARN'
                      ? 'Cảnh báo'
                      : 'Lỗi'}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <UserCheck className="size-4 text-primary" />
                Bảng đang gắn Audit Trigger
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {snapshot?.dbHealth?.audited_tables?.length ? (
                <>
                  <p className="m-0 text-[11px] text-muted-foreground">
                    Các bảng trong schema <code className="font-mono">public</code> đang tự động ghi nhật ký Thêm / Sửa / Xóa vào <code className="font-mono">audit_logs</code>:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {snapshot.dbHealth.audited_tables.map((tbl) => (
                      <Badge
                        key={tbl}
                        variant="outline"
                        className="font-mono text-[10px]"
                      >
                        {tbl}
                      </Badge>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  Chưa đọc được danh sách trigger trực tiếp từ catalog Postgres vì môi trường Supabase chưa chạy migration{' '}
                  <code className="font-mono font-bold">007_system_audit_coverage.sql</code>. Sau khi chạy migration 007 trên Supabase SQL Editor, mục này sẽ hiển thị đầy đủ 18 bảng và trạng thái RLS thực tế.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Dialog xem chi tiết Diff Trước -> Sau */}
      <Dialog
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      >
        <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 flex-wrap">
              <span>Chi tiết Biến động Database</span>
              {selectedEvent && (
                <Badge variant={OP_META[selectedEvent.operation].variant}>
                  {OP_META[selectedEvent.operation].label}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedEvent && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-border/80 bg-muted/30 p-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Thời điểm: </span>
                  <span className="font-mono font-semibold text-foreground">
                    {dayjs(selectedEvent.createdAt).format('DD/MM/YYYY HH:mm:ss')}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Người thực hiện: </span>
                  <span className="font-semibold text-foreground">
                    {selectedEvent.actorName} ({selectedEvent.actorRole})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Bảng dữ liệu: </span>
                  <span className="font-semibold text-foreground">
                    {selectedEvent.resourceLabel}
                  </span>{' '}
                  <code className="text-[11px] text-muted-foreground">
                    ({selectedEvent.resource})
                  </code>
                </div>
                <div>
                  <span className="text-muted-foreground">Mã bản ghi: </span>
                  <code className="text-[11px] text-foreground break-all">
                    {selectedEvent.resourceId || '—'}
                  </code>
                </div>
              </div>

              {selectedEvent.isSensitive && selectedEvent.sensitiveReason && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <ShieldAlert className="size-4 shrink-0" />
                  <span>
                    <strong>Thao tác nhạy cảm:</strong> {selectedEvent.sensitiveReason}
                  </span>
                </div>
              )}

              <div>
                <div className="text-xs font-bold text-foreground mb-2">
                  So sánh thay đổi từng trường ({selectedEvent.diffs.length})
                </div>
                {selectedEvent.diffs.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-border/80">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-muted/50 border-b border-border/80 text-left">
                          <th className="py-2 px-3 font-semibold text-muted-foreground">
                            Trường dữ liệu
                          </th>
                          <th className="py-2 px-3 font-semibold text-muted-foreground">
                            Giá trị cũ
                          </th>
                          <th className="py-2 px-3 font-semibold text-muted-foreground">
                            Giá trị mới
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {selectedEvent.diffs.map((d) => (
                          <tr key={d.field}>
                            <td className="py-2 px-3 font-semibold text-foreground align-top whitespace-nowrap">
                              <div>{d.label}</div>
                              <div className="text-[10px] font-mono text-muted-foreground">
                                {d.field}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-rose-700 dark:text-rose-300 font-mono break-all align-top">
                              {d.oldValue}
                            </td>
                            <td className="py-2 px-3 text-emerald-700 dark:text-emerald-300 font-mono break-all align-top">
                              {d.newValue}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="m-0 text-xs text-muted-foreground">
                    Bản ghi này không chứa chi tiết trường thay đổi dạng JSON.
                  </p>
                )}
              </div>

              {selectedEvent.rawDetails && (
                <div>
                  <div className="text-xs font-bold text-foreground mb-1.5">
                    Dữ liệu JSON gốc (đã chuẩn hóa)
                  </div>
                  <pre className="m-0 max-h-48 overflow-auto rounded-xl border border-border/80 bg-muted/40 p-3 text-[11px] font-mono text-foreground">
                    {JSON.stringify(selectedEvent.rawDetails, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
