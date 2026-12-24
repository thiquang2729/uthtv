import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { getInitials } from '@/lib/utils';
import dayjs from 'dayjs';
import {
  Bug,
  CheckCircle2,
  Clock,
  Eye,
  Lightbulb,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { ImagePreview } from '@/components/ui/image-preview';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { RoleBadge } from '@/components/nav-user';

import type {
  FeedbackCategory,
  FeedbackStatus,
  User,
  UserFeedback,
} from '../../models/entities';
import {
  feedbackApi,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
} from '../../controllers';
import { canManageFeedbackStatus, canViewFeedbacks } from '../../core/permissions';
import { getDepartmentBrandMeta } from '../../core/departmentTheme';

interface FeedbackManagementViewProps {
  currentUser: User | null;
}

const CATEGORY_ICONS: Record<FeedbackCategory, React.ReactNode> = {
  BUG: <Bug className="size-3.5" />,
  SUGGESTION: <Lightbulb className="size-3.5" />,
  FEATURE: <Sparkles className="size-3.5" />,
};

export const FeedbackManagementView: React.FC<FeedbackManagementViewProps> = ({
  currentUser,
}) => {
  const [feedbacks, setFeedbacks] = useState<UserFeedback[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const PAGE_SIZE = 12;

  const canView = canViewFeedbacks(currentUser?.role);
  const canUpdateStatus = canManageFeedbackStatus(currentUser?.role);

  const loadFeedbacks = useCallback(async () => {
    if (!canView) return;
    try {
      setLoading(true);
      const data = await feedbackApi.getAllFeedbacks();
      setFeedbacks(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách feedback!');
    } finally {
      setLoading(false);
    }
  }, [canView]);

  useEffect(() => {
    void loadFeedbacks();
  }, [loadFeedbacks]);

  const handleToggleStatus = async (item: UserFeedback, nextStatus: FeedbackStatus) => {
    if (!canUpdateStatus || !currentUser?.id || item.status === nextStatus) return;
    try {
      setUpdatingId(item.id);
      const updated = await feedbackApi.updateStatus({
        id: item.id,
        status: nextStatus,
        actorId: currentUser.id,
      });
      setFeedbacks((prev) => prev.map((fb) => (fb.id === item.id ? updated : fb)));
      toast.success(
        nextStatus === 'RESOLVED'
          ? 'Đã đánh dấu feedback là Đã xử lý.'
          : 'Đã chuyển feedback về trạng thái Đã tiếp nhận.'
      );
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật trạng thái feedback!');
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = feedbacks.length;
    const received = feedbacks.filter((f) => f.status === 'RECEIVED').length;
    const resolved = feedbacks.filter((f) => f.status === 'RESOLVED').length;
    return { total, received, resolved };
  }, [feedbacks]);

  const filteredFeedbacks = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.content} ${item.user?.name || ''} ${item.user?.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [feedbacks, categoryFilter, statusFilter, deferredSearchQuery]);

  useEffect(() => {
    setPage(1);
  }, [deferredSearchQuery, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredFeedbacks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedFeedbacks = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredFeedbacks.slice(start, start + PAGE_SIZE);
  }, [filteredFeedbacks, safePage]);

  if (!canView) {
    return (
      <Card className="border-[#fecaca] bg-[#fef2f2]">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <ShieldAlert className="size-8 text-red-600" />
          <h2 className="text-sm font-bold text-red-900 m-0">
            Không Có Quyền Truy Cập
          </h2>
          <p className="text-xs text-red-700 m-0 max-w-md">
            Chỉ tài khoản Ban Quản Lý (Admin) và Thống Trị (Super Admin) mới có quyền xem danh sách feedback của toàn hệ thống.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {!canUpdateStatus && (
        <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50/90 px-4 py-2.5 text-xs text-sky-900">
          <Eye className="size-4 shrink-0 text-sky-600" />
          <span>
            <strong>Chế độ chỉ đọc (Ban Quản Lý):</strong> Bạn có thể xem toàn bộ góp ý, tìm kiếm, lọc và xem hình ảnh đính kèm. Quyền đánh dấu <em>Đã xử lý</em> chỉ dành cho Thống Trị (Super Admin).
          </span>
        </div>
      )}

      {/* Thống kê nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card className="relative border-border bg-card shadow-[var(--uth-shadow-sm)] before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-primary">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground m-0">
                Tổng Feedback
              </p>
              <p className="font-editorial-title text-2xl font-extrabold text-foreground mt-1 mb-0 tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="size-10 rounded-xl bg-teal-50 border border-teal-200 text-[#007a73] flex items-center justify-center">
              <MessageSquareText className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="relative border-border bg-card shadow-[var(--uth-shadow-sm)] before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-amber-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-amber-700 m-0">
                Đã Tiếp Nhận
              </p>
              <p className="font-editorial-title text-2xl font-extrabold text-amber-700 mt-1 mb-0 tabular-nums">
                {stats.received}
              </p>
            </div>
            <div className="size-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <Clock className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="relative border-border bg-card shadow-[var(--uth-shadow-sm)] before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-emerald-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-emerald-700 m-0">
                Đã Xử Lý
              </p>
              <p className="font-editorial-title text-2xl font-extrabold text-emerald-700 mt-1 mb-0 tabular-nums">
                {stats.resolved}
              </p>
            </div>
            <div className="size-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Thanh lọc & tìm kiếm */}
      <Card className="border-[#e2e8f0] bg-white shadow-xs">
        <CardContent className="p-3.5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="size-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tiêu đề, nội dung hoặc tên người gửi..."
              className="pl-9 h-9 text-xs border-[#cbd5e1]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <SelectField
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val || 'ALL')}
              className="h-9 sm:w-[175px] border-[#cbd5e1]"
              options={[
                { value: 'ALL', label: 'Tất cả loại' },
                ...(Object.keys(FEEDBACK_CATEGORY_META) as FeedbackCategory[]).map((key) => ({
                  value: key,
                  label: FEEDBACK_CATEGORY_META[key].label,
                })),
              ]}
            />

            <SelectField
              value={statusFilter}
              onChange={(val) => setStatusFilter(val || 'ALL')}
              className="h-9 sm:w-[165px] border-[#cbd5e1]"
              options={[
                { value: 'ALL', label: 'Tất cả trạng thái' },
                { value: 'RECEIVED', label: 'Đã tiếp nhận' },
                { value: 'RESOLVED', label: 'Đã xử lý' },
              ]}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void loadFeedbacks()}
              className="h-9 px-3 text-xs font-semibold border-[#cbd5e1] col-span-2 sm:col-span-1"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danh sách Feedback */}
      {loading ? (
        <Card className="border-[#e2e8f0] bg-white">
          <CardContent className="py-14 flex flex-col items-center justify-center gap-2.5 text-xs text-[#64748b]">
            <Spinner className="size-7 text-[#007a73]" />
            <span>Đang tải danh sách feedback...</span>
          </CardContent>
        </Card>
      ) : filteredFeedbacks.length === 0 ? (
        <Card className="border-[#e2e8f0] bg-white">
          <CardContent className="py-14 flex flex-col items-center justify-center text-center gap-2">
            <MessageSquareText className="size-9 text-[#94a3b8]" />
            <p className="text-sm font-bold text-[#334155] m-0">
              Không có feedback nào phù hợp
            </p>
            <p className="text-xs text-[#64748b] m-0">
              {feedbacks.length === 0
                ? 'Chưa có thành viên nào gửi feedback.'
                : 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {paginatedFeedbacks.map((item) => {
            const catMeta = FEEDBACK_CATEGORY_META[item.category];
            const statusMeta = FEEDBACK_STATUS_META[item.status];
            const isUpdating = updatingId === item.id;

            return (
              <Card
                key={item.id}
                className="border-[#e2e8f0] bg-white shadow-xs transition-colors hover:border-[#cbd5e1]"
              >
                <CardContent className="p-4 sm:p-5 space-y-3">
                  {/* Header: Người gửi + Badges + Hành động */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar className="size-9 border border-[#e2e8f0] shrink-0">
                        <AvatarImage src={item.user?.avatarUrl || undefined} alt={item.user?.name} />
                        <AvatarFallback className="bg-slate-100 text-slate-700 text-xs font-bold">
                          {getInitials(item.user?.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-[#0f172a] truncate">
                            {item.user?.name || 'Thành viên'}
                          </span>
                          {item.user?.role && <RoleBadge role={item.user.role} />}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748b] mt-0.5">
                          <span>{dayjs(item.createdAt).format('HH:mm · DD/MM/YYYY')}</span>
                          {(() => {
                            const deptMeta = getDepartmentBrandMeta(item.user?.department);
                            if (deptMeta) {
                              return (
                                <span
                                  data-dept-fixed="true"
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0 text-[10px] font-bold ${deptMeta.badgeClass}`}
                                >
                                  <span
                                    data-dept-fixed="true"
                                    className={`size-1.5 rounded-full ${deptMeta.dotClass}`}
                                  />
                                  {deptMeta.label}
                                </span>
                              );
                            }
                            return item.user?.department ? <span>· {item.user.department}</span> : null;
                          })()}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Badge variant={catMeta.badgeVariant} className="text-[11px] font-semibold">
                        {CATEGORY_ICONS[item.category]}
                        <span>{catMeta.label}</span>
                      </Badge>

                      <Badge variant={statusMeta.badgeVariant} className="text-[11px] font-semibold">
                        {item.status === 'RESOLVED' ? (
                          <CheckCircle2 className="size-3" />
                        ) : (
                          <Clock className="size-3" />
                        )}
                        <span>{statusMeta.label}</span>
                      </Badge>

                      {canUpdateStatus &&
                        (item.status === 'RECEIVED' ? (
                          <Button
                            type="button"
                            size="xs"
                            disabled={isUpdating}
                            onClick={() => void handleToggleStatus(item, 'RESOLVED')}
                            className="h-7 px-2.5 text-[11px] font-semibold bg-[#007a73] hover:bg-[#005f5a] text-white"
                          >
                            {isUpdating ? (
                              <Spinner className="size-3" />
                            ) : (
                              <CheckCircle2 className="size-3" />
                            )}
                            <span>Đánh dấu Đã xử lý</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isUpdating}
                            onClick={() => void handleToggleStatus(item, 'RECEIVED')}
                            className="h-7 px-2.5 text-[11px] font-semibold border-[#cbd5e1] text-[#475569]"
                          >
                            {isUpdating ? <Spinner className="size-3" /> : <Clock className="size-3" />}
                            <span>Chuyển về Đã tiếp nhận</span>
                          </Button>
                        ))}
                    </div>
                  </div>

                  {/* Nội dung */}
                  <div className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] p-3.5 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#0f172a] m-0">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#334155] whitespace-pre-wrap leading-relaxed m-0">
                      {item.content}
                    </p>
                  </div>

                  {/* Ảnh đính kèm */}
                  {item.imageUrls.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#64748b]">
                        Hình ảnh đính kèm ({item.imageUrls.length}) — bấm vào ảnh để phóng to:
                      </span>
                      <div className="flex flex-wrap gap-2.5">
                        {item.imageUrls.map((url, idx) => (
                          <ImagePreview
                            key={`${item.id}-img-${idx}`}
                            src={url}
                            alt={`${item.title} - Ảnh ${idx + 1}`}
                            previewTitle={`${item.title} (Ảnh ${idx + 1}/${item.imageUrls.length})`}
                            className="h-20 w-32 rounded-lg border border-[#cbd5e1] object-cover bg-white shadow-xs hover:opacity-90 transition-opacity"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Thông tin xử lý nếu đã xong */}
                  {item.status === 'RESOLVED' && item.resolvedAt && (
                    <div className="pt-1 border-t border-[#f1f5f9] flex items-center justify-end text-[11px] text-emerald-700">
                      <span>
                        Đã xử lý lúc {dayjs(item.resolvedAt).format('HH:mm · DD/MM/YYYY')}
                        {item.resolver?.name ? ` bởi ${item.resolver.name}` : ''}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {totalPages > 1 && (
            <Card className="border-[#e2e8f0] bg-white shadow-xs">
              <CardContent className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#64748b]">
                  Hiển thị{' '}
                  <strong className="text-[#0f172a]">
                    {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredFeedbacks.length)}
                  </strong>{' '}
                  / <strong className="text-[#0f172a]">{filteredFeedbacks.length}</strong> feedback
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 text-xs"
                  >
                    Trang trước
                  </Button>
                  <span className="px-2.5 text-xs font-bold text-[#334155] tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 text-xs"
                  >
                    Trang sau
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
