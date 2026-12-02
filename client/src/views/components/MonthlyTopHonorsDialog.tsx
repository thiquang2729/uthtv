import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Lock,
  PenLine,
  Send,
  Video,
  Wrench,
  X,
} from 'lucide-react';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

import type { User } from '../../models/entities';
import {
  honorQuotesApi,
  type HonorSpecCode,
  type MonthlyTopHonorItem,
} from '../../controllers';
import './MonthlyTopHonorsDialog.css';

interface MonthlyTopHonorsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: number;
  year: number;
  honors: MonthlyTopHonorItem[];
  currentUser: User | null;
  onQuoteSaved: (specCode: HonorSpecCode, quote: string, createdAt: string) => void;
}

const DEPARTMENT_SLOTS: Array<{
  specCode: HonorSpecCode;
  label: string;
  subtitle: string;
  accentBarClass: string;
  accentTextClass: string;
  tagBgClass: string;
  posterBgClass: string;
  quoteBarClass: string;
  icon: React.ReactNode;
}> = [
  {
    specCode: 'TECHNICAL',
    label: 'Ban Kỹ Thuật',
    subtitle: 'Quay Dựng & Thiết Kế',
    accentBarClass: 'bg-[#007a73]',
    accentTextClass: 'text-[#007a73]',
    tagBgClass: 'bg-[#007a73] text-white',
    posterBgClass: 'bg-[#007a73]',
    quoteBarClass: 'border-l-[#007a73]',
    icon: <Video className="size-3.5" />,
  },
  {
    specCode: 'CONTENT',
    label: 'Ban Biên Tập',
    subtitle: 'Content & MC',
    accentBarClass: 'bg-[#eb4d38]',
    accentTextClass: 'text-[#d93d29]',
    tagBgClass: 'bg-[#eb4d38] text-white',
    posterBgClass: 'bg-[#eb4d38]',
    quoteBarClass: 'border-l-[#eb4d38]',
    icon: <PenLine className="size-3.5" />,
  },
  {
    specCode: 'LOGISTICS',
    label: 'Ban Hậu Cần',
    subtitle: 'Sản Xuất & Đạo Cụ',
    accentBarClass: 'bg-[#003366]',
    accentTextClass: 'text-[#003366]',
    tagBgClass: 'bg-[#003366] text-white',
    posterBgClass: 'bg-[#003366]',
    quoteBarClass: 'border-l-[#003366]',
    icon: <Wrench className="size-3.5" />,
  },
];

function getInitials(name?: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  return parts
    .slice(-2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

const PortraitFrame: React.FC<{
  item: MonthlyTopHonorItem;
  posterBgClass: string;
}> = ({ item, posterBgClass }) => {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.avatarUrl) && !imgError;

  return (
    <div
      className={`group relative aspect-[4/3] w-full overflow-hidden rounded-xl ${posterBgClass}`}
    >
      {showImage ? (
        <img
          src={item.avatarUrl}
          alt={item.name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-5 text-white select-none">
          <span
            className="text-4xl font-extrabold tracking-tight opacity-95"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {getInitials(item.name)}
          </span>
          <span className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase opacity-75">
            UTH-TV MEDIA
          </span>
        </div>
      )}

      {/* Lớp phủ nhẹ đáy ảnh để số Job luôn dễ đọc */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
      />

      {/* Tem TOP 1 trên góc ảnh */}
      <span className="absolute top-2.5 left-2.5 inline-flex items-center rounded-md bg-[#121316]/90 px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-white uppercase backdrop-blur-sm">
        TOP 1
      </span>

      {/* Số Job hoàn thành & tỷ lệ */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
        <div className="flex items-baseline gap-1.5">
          <span
            className="text-xl font-extrabold leading-none tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {String(item.completedJobs).padStart(2, '0')}
          </span>
          <span className="text-[11px] font-medium text-white/90">
            Job hoàn thành
          </span>
        </div>
        {item.completionRate > 0 && (
          <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
            {item.completionRate}%
          </span>
        )}
      </div>
    </div>
  );
};

export const MonthlyTopHonorsDialog: React.FC<MonthlyTopHonorsDialogProps> = ({
  open,
  onOpenChange,
  month,
  year,
  honors,
  currentUser,
  onQuoteSaved,
}) => {
  const [draftQuotes, setDraftQuotes] = useState<Record<string, string>>({});
  const [submittingSpec, setSubmittingSpec] = useState<HonorSpecCode | null>(null);

  useEffect(() => {
    if (!open) {
      setDraftQuotes({});
      setSubmittingSpec(null);
    }
  }, [open]);

  if (honors.length === 0) return null;

  const monthPadded = String(month).padStart(2, '0');
  const periodText = `Tháng ${monthPadded}/${year}`;
  const currentUserWins = honors.filter((h) => h.userId === currentUser?.id);
  const hasPendingOwnQuote = currentUserWins.some((h) => !h.quote);

  const honorBySpec = new Map<HonorSpecCode, MonthlyTopHonorItem>();
  honors.forEach((h) => honorBySpec.set(h.specCode, h));

  const handleSaveQuote = async (item: MonthlyTopHonorItem) => {
    if (!currentUser || currentUser.id !== item.userId) return;
    if (item.quote) return;

    const rawText = (draftQuotes[item.specCode] || '').trim();
    if (!rawText) {
      toast.warning('Vui lòng nhập câu nói của bạn trước khi lưu!');
      return;
    }

    try {
      setSubmittingSpec(item.specCode);
      const saved = await honorQuotesApi.submitTopHonorQuote({
        month,
        year,
        specCode: item.specCode,
        userId: currentUser.id,
        quote: rawText,
      });
      onQuoteSaved(item.specCode, saved.quote, saved.createdAt);
      toast.success('Đã lưu câu nói vinh danh của bạn!');
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu câu nói. Vui lòng thử lại!');
    } finally {
      setSubmittingSpec(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[960px] block gap-0 overflow-hidden rounded-2xl border border-stone-200/90 bg-[#faf8f4] p-0 text-[#111215] shadow-[0_24px_70px_-20px_rgba(17,18,21,0.32)]"
      >
        {/* Masthead kiểu ấn phẩm UTH-TV Media */}
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-stone-800 bg-[#121316] px-5 py-3.5 text-white sm:px-7">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-block size-2 shrink-0 rounded-full bg-[#eb4d38]" />
            <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-white shrink-0">
              UTH-TV MEDIA
            </span>
            <span className="text-stone-600">/</span>
            <span className="truncate text-[11px] font-medium tracking-[0.1em] uppercase text-stone-300">
              TIÊU BIỂU BỘ PHẬN • {monthPadded}.{year}
            </span>
          </div>

          <DialogClose
            data-slot="dialog-close"
            render={
              <button
                type="button"
                aria-label="Đóng"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-white/10 hover:text-white"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </DialogHeader>

        {/* Thân bảng vinh danh 3 bộ phận */}
        <div className="max-h-[85vh] overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
          {/* Tiêu đề chính */}
          <div className="flex flex-col justify-between gap-2 border-b border-stone-200 pb-4 sm:flex-row sm:items-end">
            <div>
              <div className="text-[11px] font-bold tracking-[0.14em] text-[#007a73] uppercase">
                VINH DANH HÀNG THÁNG • {periodText.toUpperCase()}
              </div>
              <DialogTitle
                className="mt-1 text-left text-2xl sm:text-[28px] font-extrabold tracking-[-0.025em] text-[#111215] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Gương Mặt Tiêu Biểu {periodText}
              </DialogTitle>
            </div>
            <DialogDescription className="max-w-xs text-xs leading-relaxed text-stone-500 sm:text-right">
              Mỗi bộ phận chuyên môn ghi nhận 01 thành viên dẫn đầu số lượng Job hoàn thành trong tháng.
            </DialogDescription>
          </div>

          {/* Dải chúc mừng riêng nếu chính người đang đăng nhập là 1 trong các gương mặt tiêu biểu */}
          {currentUserWins.length > 0 && (
            <div className="mt-4 rounded-xl border border-[#007a73]/25 bg-[#e6f7f5] px-4 py-2.5 text-xs text-[#004d48]">
              <strong className="font-bold">Chúc mừng {currentUser?.name}!</strong>{' '}
              {hasPendingOwnQuote
                ? `Bạn là gương mặt tiêu biểu ${periodText}. Hãy nhập 1 câu nói dấu ấn của riêng bạn ở thẻ bộ phận bên dưới.`
                : `Bạn là gương mặt tiêu biểu ${periodText} và đã lưu câu nói vinh danh của mình.`}
            </div>
          )}

          {/* Lưới 3 cột cố định tương ứng 3 bộ phận: Kỹ Thuật - Biên Tập - Hậu Cần */}
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {DEPARTMENT_SLOTS.map((slot, idx) => {
              const item = honorBySpec.get(slot.specCode);

              if (!item) {
                return (
                  <article
                    key={slot.specCode}
                    style={{ animationDelay: `${idx * 70}ms` }}
                    className="honors-editorial-card flex flex-col justify-between overflow-hidden rounded-2xl border border-dashed border-stone-300 bg-[#f4f2ec] text-[#111215]"
                  >
                    <div>
                      <div className={`h-1 w-full opacity-40 ${slot.accentBarClass}`} />
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase text-stone-500">
                            {slot.icon}
                            <span>{slot.label}</span>
                          </span>
                          <span className="text-[10px] font-medium text-stone-400">
                            {slot.subtitle}
                          </span>
                        </div>

                        <div className="mt-3 flex aspect-[4/3] flex-col items-center justify-center rounded-xl border border-stone-200/80 bg-[#faf8f4] px-4 text-center">
                          <span className="text-xs font-semibold text-stone-500">
                            Chưa có gương mặt tiêu biểu
                          </span>
                          <span className="mt-1 text-[11px] text-stone-400 leading-relaxed">
                            Chưa phát sinh Job hoàn thành ở {slot.label} trong {periodText}.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-stone-200/70 px-4 py-3 text-[11px] text-stone-400">
                      Kỳ vinh danh {periodText}
                    </div>
                  </article>
                );
              }

              const isOwnCard = currentUser?.id === item.userId;
              const canSubmitQuote = isOwnCard && !item.quote;
              const draftVal = draftQuotes[item.specCode] ?? '';
              const isSaving = submittingSpec === item.specCode;

              return (
                <article
                  key={slot.specCode}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className="honors-editorial-card flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-[0_2px_12px_rgba(17,18,21,0.05)]"
                >
                  <div>
                    {/* Thanh màu nhận diện bộ phận */}
                    <div className={`h-1 w-full ${slot.accentBarClass}`} />

                    <div className="p-4">
                      {/* Header bộ phận */}
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase ${slot.tagBgClass}`}
                        >
                          {slot.icon}
                          <span>{slot.label}</span>
                        </span>
                        <span className="text-[10px] font-medium text-stone-400">
                          {slot.subtitle}
                        </span>
                      </div>

                      {/* Ảnh chân dung lớn */}
                      <PortraitFrame
                        item={item}
                        posterBgClass={slot.posterBgClass}
                      />

                      {/* Tên & Danh hiệu */}
                      <div className="mt-3.5">
                        <h3
                          className="m-0 text-lg font-extrabold tracking-tight text-[#111215] leading-snug"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {item.name}
                        </h3>
                        {item.honorTitle && (
                          <p className={`mt-0.5 text-xs font-semibold ${slot.accentTextClass}`}>
                            {item.honorTitle}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Phần câu nói dấu ấn */}
                  <div className="border-t border-stone-100 px-4 py-3.5">
                    {item.quote ? (
                      <div
                        className={`border-l-[3px] ${slot.quoteBarClass} rounded-r-lg bg-[#f6f4ee] px-3 py-2.5`}
                      >
                        <p className="m-0 break-words text-xs italic leading-relaxed text-[#18181b]">
                          “{item.quote}”
                        </p>
                        {isOwnCard && (
                          <div className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-stone-500">
                            <Lock className="size-2.5" />
                            <span>Đã lưu dấu ấn (1 lần duy nhất)</span>
                          </div>
                        )}
                      </div>
                    ) : canSubmitQuote ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSaveQuote(item);
                        }}
                        className="flex flex-col gap-2"
                      >
                        <Input
                          value={draftVal}
                          maxLength={200}
                          disabled={isSaving}
                          onChange={(e) =>
                            setDraftQuotes((prev) => ({
                              ...prev,
                              [item.specCode]: e.target.value,
                            }))
                          }
                          placeholder="Nhập câu nói dấu ấn của bạn..."
                          className="h-8 rounded-lg border-stone-300 bg-[#faf8f4] text-xs text-[#111215] placeholder:text-stone-400 focus-visible:border-[#121316] focus-visible:ring-0"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[10px] font-medium text-stone-500">
                            <Lock className="size-2.5" />
                            <span>1 lần ({draftVal.length}/200)</span>
                          </span>
                          <Button
                            type="submit"
                            size="xs"
                            loading={isSaving}
                            disabled={isSaving || !draftVal.trim()}
                            className="h-7 rounded-lg bg-[#121316] px-2.5 text-[11px] font-semibold text-white hover:bg-[#007a73]"
                          >
                            <Send className="size-3" />
                            <span>Lưu</span>
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="border-l-2 border-stone-200 pl-3 py-1 text-xs italic text-stone-400">
                        Chưa có chia sẻ từ thành viên tiêu biểu.
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
            <span className="text-[11px] text-stone-400">
              Bảng vinh danh {periodText} chỉ hiển thị duy nhất 1 lần cho tài khoản của bạn.
            </span>
            <Button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-full bg-[#121316] px-6 text-xs font-bold text-white transition-colors hover:bg-[#007a73]"
            >
              <span>Tiếp tục làm việc</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
