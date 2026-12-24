import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Megaphone,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { SystemAnnouncement } from '../../models/entities';
import { formatAnnouncementTargetLabel } from '../../controllers';

interface AnnouncementPopupDialogProps {
  open: boolean;
  announcements: SystemAnnouncement[];
  mode?: 'auto' | 'preview';
  onMarkRead?: (announcementId: string) => void | Promise<void>;
  onClose: () => void;
}

export const AnnouncementPopupDialog: React.FC<AnnouncementPopupDialogProps> = ({
  open,
  announcements,
  mode = 'auto',
  onMarkRead,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  useEffect(() => {
    if (open) {
      setCurrentIndex(0);
    }
  }, [open, announcements.length]);

  if (!open || announcements.length === 0) return null;

  const safeIndex = Math.min(currentIndex, announcements.length - 1);
  const current = announcements[safeIndex];
  const isAppUpdate = current.category === 'APP_UPDATE';
  const total = announcements.length;
  const hasNext = safeIndex < total - 1;
  const hasPrev = safeIndex > 0;
  const targetLabel = formatAnnouncementTargetLabel(
    current.targetScope,
    current.targetDepartments
  );

  const handleAcknowledgeCurrent = () => {
    if (mode === 'auto') {
      void onMarkRead?.(current.id);
    }
    if (hasNext) {
      setCurrentIndex((idx) => Math.min(idx + 1, total - 1));
    } else {
      onClose();
    }
  };

  const handleDismissAll = () => {
    if (mode === 'auto') {
      void onMarkRead?.(current.id);
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleDismissAll();
        }
      }}
    >
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-hidden p-0 rounded-2xl border border-border bg-card text-foreground shadow-2xl gap-0">
        {/* Banner Header phân biệt Thông Báo Nội Bộ vs Cập Nhật Ứng Dụng */}
        <div
          className={`px-5 pt-5 pb-4 border-b border-border/70 ${
            isAppUpdate
              ? 'bg-gradient-to-br from-indigo-600/12 via-violet-500/10 to-sky-500/10 dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-sky-500/15'
              : 'bg-gradient-to-br from-teal-600/10 via-emerald-500/8 to-cyan-500/8 dark:from-teal-500/20 dark:via-emerald-500/12 dark:to-cyan-500/12'
          }`}
        >
          <DialogHeader className="gap-2 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                    isAppUpdate
                      ? 'border-indigo-300/80 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200'
                      : 'border-teal-300/80 bg-teal-50 text-[#007a73] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200'
                  }`}
                >
                  {isAppUpdate ? (
                    <Sparkles className="size-3.5" />
                  ) : (
                    <Megaphone className="size-3.5" />
                  )}
                  <span>
                    {isAppUpdate ? 'Cập Nhật Mới Ứng Dụng' : 'Thông Báo Nội Bộ'}
                  </span>
                </span>

                {isAppUpdate && current.appVersion && (
                  <span className="inline-flex items-center rounded-full border border-violet-300/80 bg-violet-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
                    {current.appVersion}
                  </span>
                )}
              </div>

              {total > 1 && (
                <span className="inline-flex items-center rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground tabular-nums">
                  {safeIndex + 1} / {total}
                </span>
              )}
            </div>

            <DialogTitle className="font-editorial-title text-base sm:text-lg font-extrabold leading-snug text-foreground">
              {current.title}
            </DialogTitle>

            <DialogDescription className="sr-only">
              Nội dung chi tiết thông báo hệ thống
            </DialogDescription>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium">
                <Users className="size-3.5 shrink-0 text-primary" />
                <span>{targetLabel}</span>
              </span>

              <span className="inline-flex items-center gap-1 font-studio-mono">
                <CalendarClock className="size-3.5 shrink-0" />
                <span>{dayjs(current.publishAt).format('HH:mm · DD/MM/YYYY')}</span>
              </span>

              {current.createdByName && (
                <span className="inline-flex items-center gap-1">
                  <UserIcon className="size-3.5 shrink-0" />
                  <span>{current.createdByName}</span>
                </span>
              )}
            </div>
          </DialogHeader>
        </div>

        {/* Nội dung chính */}
        <div className="px-5 py-4 max-h-[52vh] overflow-y-auto space-y-3">
          <div className="rounded-xl border border-border/75 bg-muted/35 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
            {current.content}
          </div>

          {current.expiresAt && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Clock className="size-3.5 shrink-0" />
              <span>
                Hiệu lực hiển thị đến:{' '}
                <strong className="text-foreground">
                  {dayjs(current.expiresAt).format('HH:mm · DD/MM/YYYY')}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Footer điều hướng & xác nhận đã xem */}
        <DialogFooter className="px-5 py-3.5 border-t border-border/70 bg-muted/20 flex-row items-center justify-between gap-2 sm:justify-between">
          <div className="flex items-center gap-1.5">
            {total > 1 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasPrev}
                  onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
                  className="h-8 px-2.5 text-xs"
                >
                  <ChevronLeft className="size-3.5" />
                  <span>Trước</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasNext}
                  onClick={() => {
                    if (mode === 'auto') {
                      void onMarkRead?.(current.id);
                    }
                    setCurrentIndex((idx) => Math.min(total - 1, idx + 1));
                  }}
                  className="h-8 px-2.5 text-xs"
                >
                  <span>Sau</span>
                  <ChevronRight className="size-3.5" />
                </Button>
              </>
            )}
          </div>

          <Button
            type="button"
            onClick={handleAcknowledgeCurrent}
            className={`h-9 px-4 text-xs font-bold shadow-xs ${
              isAppUpdate
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'bg-[#007a73] hover:bg-[#00635d] text-white'
            }`}
          >
            <Check className="size-3.5" />
            <span>
              {mode === 'preview'
                ? 'Đóng'
                : hasNext
                ? 'Đã hiểu · Tiếp theo'
                : 'Đã hiểu'}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
