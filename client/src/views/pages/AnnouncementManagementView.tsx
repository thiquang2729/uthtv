import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import {
  CalendarClock,
  Check,
  Clock,
  Eye,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';

import type {
  AnnouncementCategory,
  AnnouncementStatus,
  AnnouncementTargetScope,
  SystemAnnouncement,
  User,
} from '../../models/entities';
import {
  announcementApi,
  ANNOUNCEMENT_DEPARTMENT_OPTIONS,
  formatAnnouncementTargetLabel,
  getAnnouncementStatus,
} from '../../controllers';
import { canManageAnnouncements, canManageAppUpdates } from '../../core/permissions';
import { AnnouncementPopupDialog } from '../components/AnnouncementPopupDialog';

interface AnnouncementManagementViewProps {
  currentUser: User | null;
}

const STATUS_META: Record<
  AnnouncementStatus,
  { label: string; badgeClass: string }
> = {
  ACTIVE: {
    label: 'Đang hiển thị',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  SCHEDULED: {
    label: 'Đã hẹn giờ',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-300',
  },
  EXPIRED: {
    label: 'Hết hạn popup',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300',
  },
  INACTIVE: {
    label: 'Đã tắt',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = dayjs(iso);
  return d.isValid() ? d.format('YYYY-MM-DDTHH:mm') : '';
}

const HOUR_24_OPTIONS = Array.from({ length: 24 }, (_, idx) => {
  const hh = String(idx).padStart(2, '0');
  return { value: hh, label: `${hh} giờ` };
});

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, idx) => {
  const mm = String(idx).padStart(2, '0');
  return { value: mm, label: `${mm} phút` };
});

interface DateTime24hPickerProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  allowClear?: boolean;
  defaultTime?: string;
}

const DateTime24hPicker: React.FC<DateTime24hPickerProps> = ({
  id,
  value,
  onChange,
  disabled = false,
  allowClear = false,
  defaultTime,
}) => {
  const parsed = value ? dayjs(value) : null;
  const isValid = Boolean(parsed && parsed.isValid());
  const dateVal = isValid ? parsed : null;
  const hourVal = isValid ? parsed!.format('HH') : undefined;
  const minuteVal = isValid ? parsed!.format('mm') : undefined;

  const resolveFallbackHM = (): [string, string] => {
    if (defaultTime && /^\d{2}:\d{2}$/.test(defaultTime)) {
      const [h, m] = defaultTime.split(':');
      return [h, m];
    }
    const now = dayjs();
    return [now.format('HH'), now.format('mm')];
  };

  const handleDateChange = (nextDate: dayjs.Dayjs | null) => {
    if (!nextDate || !nextDate.isValid()) {
      onChange('');
      return;
    }
    const [defH, defM] = resolveFallbackHM();
    const hh = hourVal ?? defH;
    const mm = minuteVal ?? defM;
    onChange(`${nextDate.format('YYYY-MM-DD')}T${hh}:${mm}`);
  };

  const handleHourChange = (nextHour: string) => {
    if (!nextHour) return;
    const baseDate = dateVal ? dateVal.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    const [, defM] = resolveFallbackHM();
    const mm = minuteVal ?? defM;
    onChange(`${baseDate}T${nextHour}:${mm}`);
  };

  const handleMinuteChange = (nextMinute: string) => {
    if (!nextMinute) return;
    const baseDate = dateVal ? dateVal.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    const [defH] = resolveFallbackHM();
    const hh = hourVal ?? defH;
    onChange(`${baseDate}T${hh}:${nextMinute}`);
  };

  return (
    <div className="space-y-1.5">
      <DatePicker
        id={id}
        value={dateVal}
        onChange={handleDateChange}
        disabled={disabled}
        allowClear={allowClear}
        format="DD/MM/YYYY"
        placeholder="Chọn ngày (DD/MM/YYYY)"
        className="h-9 bg-background text-xs tabular-nums"
      />
      <div className="flex items-center gap-1.5">
        <div className="flex-1 min-w-0">
          <SelectField
            id={`${id}-hour`}
            size="sm"
            value={hourVal}
            disabled={disabled}
            placeholder="Giờ (00–23)"
            options={HOUR_24_OPTIONS}
            onChange={(val) => {
              if (val !== undefined) handleHourChange(String(val));
            }}
            className="h-8 bg-background text-xs tabular-nums"
          />
        </div>
        <span className="text-xs font-bold text-muted-foreground select-none">:</span>
        <div className="flex-1 min-w-0">
          <SelectField
            id={`${id}-minute`}
            size="sm"
            value={minuteVal}
            disabled={disabled}
            placeholder="Phút (00–59)"
            options={MINUTE_OPTIONS}
            onChange={(val) => {
              if (val !== undefined) handleMinuteChange(String(val));
            }}
            className="h-8 bg-background text-xs tabular-nums"
          />
        </div>
      </div>
    </div>
  );
};

export const AnnouncementManagementView: React.FC<AnnouncementManagementViewProps> = ({
  currentUser,
}) => {
  const canManage = canManageAnnouncements(currentUser?.role);
  const canCreateAppUpdate = canManageAppUpdates(currentUser?.role);

  const [items, setItems] = useState<SystemAnnouncement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Preview modal
  const [previewItem, setPreviewItem] = useState<SystemAnnouncement | null>(null);

  // Create / Edit modal state
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<SystemAnnouncement | null>(null);
  const [category, setCategory] = useState<AnnouncementCategory>('GENERAL');
  const [appVersion, setAppVersion] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [targetScope, setTargetScope] = useState<AnnouncementTargetScope>('ALL');
  const [targetDepartments, setTargetDepartments] = useState<string[]>([]);
  const [publishAtLocal, setPublishAtLocal] = useState<string>('');
  const [expiresAtLocal, setExpiresAtLocal] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    if (!canManage) return;
    try {
      setLoading(true);
      const data = await announcementApi.getAllForAdmin();
      setItems(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách thông báo!');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const openCreateModal = (initialCategory: AnnouncementCategory = 'GENERAL') => {
    const safeCategory: AnnouncementCategory =
      initialCategory === 'APP_UPDATE' && canCreateAppUpdate ? 'APP_UPDATE' : 'GENERAL';
    setEditingItem(null);
    setCategory(safeCategory);
    setAppVersion('');
    setTitle('');
    setContent('');
    setTargetScope('ALL');
    setTargetDepartments([]);
    setPublishAtLocal(dayjs().format('YYYY-MM-DDTHH:mm'));
    setExpiresAtLocal('');
    setIsActive(true);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openEditModal = (item: SystemAnnouncement) => {
    if (item.category === 'APP_UPDATE' && !canCreateAppUpdate) {
      toast.error('Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa cập nhật ứng dụng!');
      return;
    }
    setEditingItem(item);
    setCategory(item.category);
    setAppVersion(item.appVersion || '');
    setTitle(item.title);
    setContent(item.content);
    setTargetScope(item.targetScope);
    setTargetDepartments(item.targetDepartments || []);
    setPublishAtLocal(toDateTimeLocalValue(item.publishAt));
    setExpiresAtLocal(toDateTimeLocalValue(item.expiresAt));
    setIsActive(item.isActive);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const toggleDepartment = (deptCode: string) => {
    setTargetDepartments((prev) =>
      prev.includes(deptCode)
        ? prev.filter((code) => code !== deptCode)
        : [...prev, deptCode]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || saving) return;
    setFormError(null);

    const publishIso = publishAtLocal
      ? new Date(publishAtLocal).toISOString()
      : new Date().toISOString();
    const expiresIso = expiresAtLocal
      ? new Date(expiresAtLocal).toISOString()
      : null;

    try {
      setSaving(true);
      const payload = {
        title,
        content,
        category: canCreateAppUpdate ? category : ('GENERAL' as AnnouncementCategory),
        appVersion: category === 'APP_UPDATE' ? appVersion : null,
        targetScope,
        targetDepartments: targetScope === 'DEPARTMENTS' ? targetDepartments : [],
        publishAt: publishIso,
        expiresAt: expiresIso,
        isActive,
      };

      if (editingItem) {
        const updated = await announcementApi.updateAnnouncement(
          editingItem.id,
          editingItem,
          payload,
          currentUser
        );
        setItems((prev) =>
          prev.map((it) =>
            it.id === editingItem.id ? { ...updated, readCount: it.readCount } : it
          )
        );
        toast.success('Đã cập nhật thông báo thành công!');
      } else {
        const created = await announcementApi.createAnnouncement(payload, currentUser);
        setItems((prev) => [created, ...prev]);
        toast.success(
          created.category === 'APP_UPDATE'
            ? 'Đã phát hành thông báo cập nhật ứng dụng!'
            : 'Đã tạo thông báo thành công!'
        );
      }

      setIsEditorOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Không thể lưu thông báo!';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: SystemAnnouncement) => {
    if (!currentUser || togglingId) return;
    try {
      setTogglingId(item.id);
      const updated = await announcementApi.toggleActive(item, currentUser);
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...updated, readCount: it.readCount } : it
        )
      );
      toast.success(updated.isActive ? 'Đã bật hiển thị thông báo.' : 'Đã tắt thông báo.');
    } catch (err: any) {
      toast.error(err?.message || 'Không thể đổi trạng thái thông báo!');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (item: SystemAnnouncement) => {
    if (!currentUser) return;
    try {
      await announcementApi.deleteAnnouncement(item, currentUser);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      toast.success('Đã xóa thông báo.');
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa thông báo!');
    }
  };

  const stats = useMemo(() => {
    const now = new Date();
    let active = 0;
    let scheduled = 0;
    let appUpdates = 0;
    for (const item of items) {
      const st = getAnnouncementStatus(item, now);
      if (st === 'ACTIVE') active += 1;
      if (st === 'SCHEDULED') scheduled += 1;
      if (item.category === 'APP_UPDATE') appUpdates += 1;
    }
    return {
      total: items.length,
      active,
      scheduled,
      appUpdates,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const now = new Date();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && getAnnouncementStatus(item, now) !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.content} ${item.appVersion || ''} ${item.createdByName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter, deferredSearch]);

  if (!canManage) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-3">
          <ShieldAlert className="size-10 text-destructive" />
          <div className="font-editorial-title text-base font-bold text-foreground">
            Bạn không có quyền truy cập trang Quản Lý Thông Báo
          </div>
          <p className="text-xs text-muted-foreground max-w-md m-0">
            Chỉ Ban Quản Lý (Admin) và Thống Trị (Super Admin) mới có quyền soạn và quản lý thông báo hệ thống.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Nút tạo mới */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial-title text-lg font-extrabold text-foreground m-0 flex items-center gap-2">
            <Megaphone className="size-5 text-primary" />
            <span>Quản Lý Thông Báo &amp; Cập Nhật Ứng Dụng</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1 mb-0">
            Gửi thông báo theo ban hoặc toàn hệ thống, hẹn ngày giờ phát hành; tự bật popup 1 lần khi đăng nhập và lưu tại nút cái chuông.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadAnnouncements()}
            disabled={loading}
            className="h-9 text-xs"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => openCreateModal('GENERAL')}
            className="h-9 text-xs font-bold bg-[#007a73] hover:bg-[#00635d] text-white"
          >
            <Plus className="size-4" />
            <span>Viết Thông Báo</span>
          </Button>

          {canCreateAppUpdate && (
            <Button
              type="button"
              size="sm"
              onClick={() => openCreateModal('APP_UPDATE')}
              className="h-9 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <Sparkles className="size-3.5" />
              <span>Cập Nhật Mới Ứng Dụng</span>
            </Button>
          )}
        </div>
      </div>

      {/* Thống kê nhanh */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-border/80 bg-card">
          <CardContent className="p-3.5">
            <div className="text-[11px] font-semibold text-muted-foreground">Tổng thông báo</div>
            <div className="mt-1 text-2xl font-extrabold text-foreground tabular-nums">
              {stats.total}
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <CardContent className="p-3.5">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Đang hiển thị
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {stats.active}
            </div>
          </CardContent>
        </Card>
        <Card className="border-sky-200/80 bg-sky-50/40 dark:border-sky-500/30 dark:bg-sky-500/10">
          <CardContent className="p-3.5">
            <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              Đã hẹn giờ
            </div>
            <div className="mt-1 text-2xl font-extrabold text-sky-700 dark:text-sky-300 tabular-nums">
              {stats.scheduled}
            </div>
          </CardContent>
        </Card>
        <Card className="border-indigo-200/80 bg-indigo-50/40 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <CardContent className="p-3.5">
            <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              Bản cập nhật ứng dụng
            </div>
            <div className="mt-1 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {stats.appUpdates}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bộ lọc */}
      <Card className="border-border/80 bg-card">
        <CardContent className="p-3.5 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tiêu đề, nội dung, phiên bản hoặc người tạo..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
            <div className="sm:w-44">
              <SelectField
                value={categoryFilter}
                onChange={(val) => setCategoryFilter(String(val || 'ALL'))}
                options={[
                  { value: 'ALL', label: 'Tất cả loại' },
                  { value: 'GENERAL', label: 'Thông báo nội bộ' },
                  { value: 'APP_UPDATE', label: 'Cập nhật ứng dụng' },
                ]}
              />
            </div>

            <div className="sm:w-44">
              <SelectField
                value={statusFilter}
                onChange={(val) => setStatusFilter(String(val || 'ALL'))}
                options={[
                  { value: 'ALL', label: 'Tất cả trạng thái' },
                  { value: 'ACTIVE', label: 'Đang hiển thị' },
                  { value: 'SCHEDULED', label: 'Đã hẹn giờ' },
                  { value: 'EXPIRED', label: 'Hết hạn popup' },
                  { value: 'INACTIVE', label: 'Đã tắt' },
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Danh sách thông báo */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2.5 text-muted-foreground">
          <Spinner className="size-6 text-primary" />
          <span className="text-xs font-medium">Đang tải danh sách thông báo...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="border-border/80 bg-card">
          <CardContent className="py-14 text-center space-y-2">
            <Megaphone className="size-9 text-muted-foreground/50 mx-auto" />
            <div className="text-sm font-bold text-foreground">
              Chưa có thông báo nào phù hợp
            </div>
            <p className="text-xs text-muted-foreground m-0">
              Bấm <strong>Viết Thông Báo</strong> để tạo thông báo mới gửi tới các ban hoặc toàn bộ thành viên.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const status = getAnnouncementStatus(item);
            const statusMeta = STATUS_META[status];
            const isAppUpdate = item.category === 'APP_UPDATE';
            const canEditThisItem = !isAppUpdate || canCreateAppUpdate;
            const targetLabel = formatAnnouncementTargetLabel(
              item.targetScope,
              item.targetDepartments
            );

            return (
              <Card
                key={item.id}
                className={`border transition-colors ${
                  isAppUpdate
                    ? 'border-indigo-200/90 bg-indigo-50/20 dark:border-indigo-500/30 dark:bg-indigo-500/5'
                    : 'border-border/85 bg-card'
                }`}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isAppUpdate
                              ? 'bg-indigo-600 text-white'
                              : 'bg-[#007a73] text-white'
                          }`}
                        >
                          {isAppUpdate ? (
                            <Sparkles className="size-3" />
                          ) : (
                            <Megaphone className="size-3" />
                          )}
                          <span>
                            {isAppUpdate ? 'Cập Nhật Ứng Dụng' : 'Thông Báo Nội Bộ'}
                          </span>
                        </span>

                        {isAppUpdate && item.appVersion && (
                          <span className="inline-flex items-center rounded-full border border-violet-300 bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-800 dark:border-violet-400/40 dark:bg-violet-500/20 dark:text-violet-200">
                            {item.appVersion}
                          </span>
                        )}

                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          <Users className="size-3" />
                          <span>{targetLabel}</span>
                        </span>
                      </div>

                      <h3 className="font-editorial-title text-sm sm:text-base font-bold text-foreground m-0">
                        {item.title}
                      </h3>
                    </div>

                    {/* Hành động */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewItem(item)}
                        className="h-8 px-2.5 text-xs"
                        title="Xem thử giao diện popup"
                      >
                        <Eye className="size-3.5" />
                        <span>Xem popup</span>
                      </Button>

                      {canEditThisItem ? (
                        <>
                          <div
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 h-8"
                            title={item.isActive ? 'Tắt thông báo' : 'Bật thông báo'}
                          >
                            <Switch
                              size="sm"
                              checked={item.isActive}
                              disabled={togglingId === item.id}
                              onCheckedChange={() => void handleToggleActive(item)}
                              aria-label={item.isActive ? 'Tắt thông báo' : 'Bật thông báo'}
                            />
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => openEditModal(item)}
                            className="h-8 w-8"
                            title="Chỉnh sửa thông báo"
                          >
                            <Pencil className="size-3.5" />
                          </Button>

                          <ConfirmDialog
                            title="Xóa thông báo này?"
                            description={`Thông báo "${item.title}" sẽ bị xóa khỏi hệ thống và khỏi nút chuông của mọi thành viên.`}
                            okText="Xóa"
                            danger
                            onConfirm={() => handleDelete(item)}
                          >
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="Xóa thông báo"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </ConfirmDialog>
                        </>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 px-2.5 h-8 text-[11px] font-semibold text-muted-foreground"
                          title="Chỉ Super Admin mới có quyền chỉnh sửa bản cập nhật ứng dụng"
                        >
                          <Lock className="size-3" />
                          <span>Chỉ Super Admin</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] leading-relaxed text-muted-foreground whitespace-pre-wrap break-words m-0 bg-muted/35 rounded-xl border border-border/60 p-3">
                    {item.content}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-0.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1 font-studio-mono">
                        <CalendarClock className="size-3.5 text-primary" />
                        <span>
                          Bắt đầu: <strong className="text-foreground">{dayjs(item.publishAt).format('HH:mm · DD/MM/YYYY')}</strong>
                        </span>
                      </span>

                      {item.expiresAt ? (
                        <span className="inline-flex items-center gap-1 font-studio-mono">
                          <Clock className="size-3.5 text-amber-600" />
                          <span>
                            Kết thúc popup: <strong className="text-foreground">{dayjs(item.expiresAt).format('HH:mm · DD/MM/YYYY')}</strong>
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          <span>Không giới hạn ngày kết thúc</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Eye className="size-3.5 text-primary" />
                        <span>{item.readCount ?? 0} đã xem</span>
                      </span>
                      {item.createdByName && (
                        <span className="inline-flex items-center gap-1">
                          <UserIcon className="size-3.5" />
                          <span>{item.createdByName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal tạo / chỉnh sửa thông báo */}
      <Dialog
        open={isEditorOpen}
        onOpenChange={(nextOpen) => {
          if (!saving) setIsEditorOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-[600px] max-h-[92vh] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:p-6 text-foreground shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-editorial-title text-base sm:text-lg font-bold flex items-center gap-2">
              {category === 'APP_UPDATE' ? (
                <Sparkles className="size-5 text-indigo-600" />
              ) : (
                <Megaphone className="size-5 text-[#007a73]" />
              )}
              <span>
                {editingItem
                  ? category === 'APP_UPDATE'
                    ? 'Chỉnh Sửa Cập Nhật Ứng Dụng'
                    : 'Chỉnh Sửa Thông Báo Nội Bộ'
                  : category === 'APP_UPDATE'
                  ? 'Tạo Thông Báo Cập Nhật Mới Ứng Dụng'
                  : 'Soạn Thông Báo Nội Bộ Mới'}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Thông báo sẽ tự động hiện popup 1 lần cho người nhận khi vào hệ thống trong thời gian hiệu lực và xuất hiện tại nút cái chuông.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-1">
            {/* Chỉ SUPER_ADMIN mới chọn được giữa Thông Báo Nội Bộ & Cập Nhật Ứng Dụng */}
            {canCreateAppUpdate && (
              <Field>
                <FieldLabel className="text-xs font-bold text-foreground">
                  Loại thông báo
                </FieldLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setCategory('GENERAL')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      category === 'GENERAL'
                        ? 'border-[#007a73] bg-teal-50/70 dark:bg-teal-500/15 ring-1 ring-[#007a73]/30'
                        : 'border-border bg-background hover:bg-muted/50'
                    }`}
                  >
                    <Megaphone className="size-4 text-[#007a73] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">Thông Báo Nội Bộ</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Tin tức, lịch họp, điều hành gửi các ban
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setCategory('APP_UPDATE')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      category === 'APP_UPDATE'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600/30'
                        : 'border-border bg-background hover:bg-muted/50'
                    }`}
                  >
                    <Sparkles className="size-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">
                        Cập Nhật Mới Ứng Dụng
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Tính năng mới, phiên bản mới (Super Admin)
                      </div>
                    </div>
                  </button>
                </div>
              </Field>
            )}

            {/* Số phiên bản (chỉ cho APP_UPDATE) */}
            {category === 'APP_UPDATE' && canCreateAppUpdate && (
              <Field>
                <FieldLabel htmlFor="ann-version" className="text-xs font-bold text-foreground">
                  Số phiên bản ứng dụng <span className="text-red-500">*</span>
                </FieldLabel>
                <Input
                  id="ann-version"
                  value={appVersion}
                  disabled={saving}
                  onChange={(e) => setAppVersion(e.target.value)}
                  placeholder="VD: v1.3.0"
                  className="h-9 text-xs font-semibold"
                />
              </Field>
            )}

            {/* Tiêu đề */}
            <Field>
              <FieldLabel htmlFor="ann-title" className="text-xs font-bold text-foreground">
                Tiêu đề <span className="text-red-500">*</span>
              </FieldLabel>
              <Input
                id="ann-title"
                value={title}
                disabled={saving}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  category === 'APP_UPDATE'
                    ? 'VD: Ra mắt tính năng thông báo & cập nhật giao diện mới'
                    : 'VD: Thông báo lịch họp tổng kết tháng 12'
                }
                className="h-9 text-xs"
              />
            </Field>

            {/* Nội dung */}
            <Field>
              <FieldLabel htmlFor="ann-content" className="text-xs font-bold text-foreground">
                Nội dung chi tiết <span className="text-red-500">*</span>
              </FieldLabel>
              <Textarea
                id="ann-content"
                rows={5}
                value={content}
                disabled={saving}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  category === 'APP_UPDATE'
                    ? 'Liệt kê các tính năng mới, điểm cải thiện hoặc lưu ý cho người dùng...'
                    : 'Nhập nội dung thông báo chi tiết gửi đến thành viên...'
                }
                className="text-xs leading-relaxed resize-y"
              />
            </Field>

            {/* Đối tượng nhận: Tất cả hoặc Chọn Ban */}
            <Field>
              <FieldLabel className="text-xs font-bold text-foreground">
                Đối tượng nhận thông báo <span className="text-red-500">*</span>
              </FieldLabel>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={targetScope === 'ALL' ? 'default' : 'outline'}
                  disabled={saving}
                  onClick={() => setTargetScope('ALL')}
                  className="h-8 text-xs font-semibold"
                >
                  {targetScope === 'ALL' && <Check className="size-3.5" />}
                  <span>Tất cả thành viên</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={targetScope === 'DEPARTMENTS' ? 'default' : 'outline'}
                  disabled={saving}
                  onClick={() => setTargetScope('DEPARTMENTS')}
                  className="h-8 text-xs font-semibold"
                >
                  {targetScope === 'DEPARTMENTS' && <Check className="size-3.5" />}
                  <span>Chọn theo Ban</span>
                </Button>
              </div>

              {targetScope === 'DEPARTMENTS' && (
                <div className="mt-2 rounded-xl border border-border bg-muted/40 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Chọn một hoặc nhiều ban sẽ nhận thông báo:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ANNOUNCEMENT_DEPARTMENT_OPTIONS.map((dept) => {
                      const selected = targetDepartments.includes(dept.code);
                      return (
                        <button
                          key={dept.code}
                          type="button"
                          disabled={saving}
                          onClick={() => toggleDepartment(dept.code)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                            selected
                              ? 'border-primary bg-primary text-primary-foreground shadow-2xs'
                              : 'border-border bg-background text-foreground hover:bg-muted'
                          }`}
                        >
                          {selected && <Check className="size-3.5" />}
                          <span>{dept.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Field>

            {/* Set ngày giờ bắt đầu & kết thúc */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/35 p-3.5">
              <Field>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel
                    htmlFor="ann-publish-at"
                    className="text-xs font-bold text-foreground m-0"
                  >
                    Ngày giờ bắt đầu hiển thị <span className="text-red-500">*</span>
                  </FieldLabel>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setPublishAtLocal(dayjs().format('YYYY-MM-DDTHH:mm'))}
                    className="text-[11px] font-bold text-primary hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Gửi ngay
                  </button>
                </div>
                <DateTime24hPicker
                  id="ann-publish-at"
                  value={publishAtLocal}
                  disabled={saving}
                  onChange={setPublishAtLocal}
                />
                <FieldDescription className="text-[11px] m-0">
                  Định dạng 24 giờ (00:00–23:59). Có thể chọn giờ tương lai để hẹn lịch gửi.
                </FieldDescription>
              </Field>

              <Field>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel
                    htmlFor="ann-expires-at"
                    className="text-xs font-bold text-foreground m-0"
                  >
                    Ngày giờ kết thúc popup (tùy chọn)
                  </FieldLabel>
                  {expiresAtLocal && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setExpiresAtLocal('')}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-muted-foreground hover:text-destructive bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <X className="size-3" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
                <DateTime24hPicker
                  id="ann-expires-at"
                  value={expiresAtLocal}
                  disabled={saving}
                  allowClear
                  defaultTime="23:59"
                  onChange={setExpiresAtLocal}
                />
                <FieldDescription className="text-[11px] m-0">
                  Định dạng 24 giờ. Hết hạn sẽ ngừng bật popup tự động, vẫn giữ ở cái chuông.
                </FieldDescription>
              </Field>
            </div>

            {/* Trạng thái kích hoạt */}
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/25 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-bold text-foreground">
                  Kích hoạt hiển thị thông báo
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Tắt nếu muốn lưu nháp tạm thời chưa gửi tới thành viên.
                </div>
              </div>
              <Switch
                checked={isActive}
                disabled={saving}
                onCheckedChange={(checked) => setIsActive(Boolean(checked))}
              />
            </div>

            {formError && (
              <FieldError className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
                {formError}
              </FieldError>
            )}

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setIsEditorOpen(false)}
                className="h-9 text-xs"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className={`h-9 text-xs font-bold ${
                  category === 'APP_UPDATE'
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    : 'bg-[#007a73] hover:bg-[#00635d] text-white'
                }`}
              >
                {saving && <Spinner className="size-3.5" />}
                <span>{editingItem ? 'Lưu Thay Đổi' : 'Đăng Thông Báo'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Xem trước Popup */}
      <AnnouncementPopupDialog
        open={Boolean(previewItem)}
        announcements={previewItem ? [previewItem] : []}
        mode="preview"
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
};
