import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Lock,
  Send,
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

const SPEC_EDITORIAL_THEME: Record<
  HonorSpecCode,
  {
    accentHex: string;
    accentTextClass: string;
    tagBgClass: string;
    posterBgClass: string;
    quoteBarClass: string;
    shortCode: string;
  }
> = {
  TECHNICAL: {
    accentHex: '#007a73',
    accentTextClass: 'text-[#007a73]',
    tagBgClass: 'bg-[#007a73] text-white',
    posterBgClass: 'bg-[#007a73]',
    quoteBarClass: 'border-l-[#007a73]',
    shortCode: 'KỸ THUẬT',
  },
  CONTENT: {
    accentHex: '#eb4d38',
    accentTextClass: 'text-[#d93d29]',
    tagBgClass: 'bg-[#eb4d38] text-white',
    posterBgClass: 'bg-[#eb4d38]',
    quoteBarClass: 'border-l-[#eb4d38]',
    shortCode: 'BIÊN TẬP',
  },
  LOGISTICS: {
    accentHex: '#003366',
    accentTextClass: 'text-[#003366]',
    tagBgClass: 'bg-[#003366] text-white',
    posterBgClass: 'bg-[#003366]',
    quoteBarClass: 'border-l-[#003366]',
    shortCode: 'HẬU CẦN',
  },
};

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
  theme: (typeof SPEC_EDITORIAL_THEME)[HonorSpecCode];
  aspectClass: string;
}> = ({ item, theme, aspectClass }) => {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.avatarUrl) && !imgError;

  return (
    <div
      className={`group relative w-full overflow-hidden rounded-2xl ${aspectClass} ${theme.posterBgClass}`}
    >
      {showImage ? (
        <img
          src={item.avatarUrl}
          alt={item.name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-white select-none">
          <span
            className="text-5xl font-extrabold tracking-tight opacity-95"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {getInitials(item.name)}
          </span>
          <span className="mt-2 text-[10px] font-semibold tracking-[0.2em] uppercase opacity-75">
            UTH-TV MEDIA
          </span>
        </div>
      )}

      {/* Subtle bottom vignette chỉ để chữ rõ trên ảnh sáng */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 via-black/20 to-transparent"
      />

      {/* Tem góc trên trái kiểu bìa tạp chí */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5">
        <span className="inline-flex items-center rounded-md bg-[#121316] px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-white uppercase">
          NO. 01
        </span>
        <span
          className={`inline-flex items-center rounded-md px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] uppercase ${theme.tagBgClass}`}
        >
          {item.specLabel}
        </span>
      </div>

      {/* Chỉ số Job đặt gọn ở góc dưới trái của khung ảnh */}
      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
        <div className="flex items-baseline gap-1.5">
          <span
            className="text-2xl font-extrabold leading-none tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {String(item.completedJobs).padStart(2, '0')}
          </span>
          <span className="text-[11px] font-medium text-white/85">
            Job hoàn thành
          </span>
        </div>
        {item.completionRate > 0 && (
          <span className="rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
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
  const isSingleWinner = honors.length === 1;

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

  const renderQuoteBlock = (item: MonthlyTopHonorItem, compact = false) => {
    const theme = SPEC_EDITORIAL_THEME[item.specCode];
    const isOwnCard = currentUser?.id === item.userId;
    const canSubmitQuote = isOwnCard && !item.quote;
    const draftVal = draftQuotes[item.specCode] ?? '';
    const isSaving = submittingSpec === item.specCode;

    if (item.quote) {
      return (
        <div
          className={`border-l-[3px] ${theme.quoteBarClass} bg-[#f6f4ee] rounded-r-xl ${
            compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
          }`}
        >
          <p
            className={`m-0 break-words italic text-[#18181b] leading-relaxed ${
              compact ? 'text-xs' : 'text-[15px]'
            }`}
          >
            “{item.quote}”
          </p>
          {isOwnCard && (
            <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-stone-500">
              <Lock className="size-2.5" />
              <span>Đã lưu dấu ấn (1 lần duy nhất)</span>
            </div>
          )}
        </div>
      );
    }

    if (canSubmitQuote) {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveQuote(item);
          }}
          className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-[#faf9f6] p-3"
        >
          <label className="text-[11px] font-semibold text-[#111215]">
            Để lại một câu nói dấu ấn của bạn
          </label>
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
            placeholder="Viết vài lời chia sẻ..."
            className="h-9 rounded-lg border-stone-300 bg-white text-xs text-[#111215] placeholder:text-stone-400 focus-visible:border-[#121316] focus-visible:ring-0"
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="flex items-center gap-1 text-[10px] font-medium text-stone-500">
              <Lock className="size-2.5" />
              <span>Chỉ nhập 1 lần ({draftVal.length}/200)</span>
            </span>
            <Button
              type="submit"
              size="xs"
              loading={isSaving}
              disabled={isSaving || !draftVal.trim()}
              className="h-7 rounded-lg bg-[#121316] px-3 text-[11px] font-semibold text-white hover:bg-[#27272a]"
            >
              <Send className="size-3" />
              <span>Lưu</span>
            </Button>
          </div>
        </form>
      );
    }

    return (
      <div className="border-l-2 border-stone-300 pl-3 py-1 text-xs italic text-stone-400">
        Chưa có chia sẻ từ Quán quân.
      </div>
    );
  };

  const dialogWidthClass = isSingleWinner
    ? 'sm:max-w-[740px]'
    : honors.length === 2
    ? 'sm:max-w-[780px]'
    : 'sm:max-w-[960px]';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={`${dialogWidthClass} block gap-0 overflow-hidden rounded-2xl border border-stone-200/90 bg-[#faf8f4] p-0 text-[#111215] shadow-[0_24px_70px_-20px_rgba(17,18,21,0.35)]`}
      >
        {/* Masthead kiểu ấn phẩm tạp chí UTH-TV Media */}
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-stone-200/90 bg-[#121316] px-5 py-3.5 text-white sm:px-7">
          <div className="flex items-center gap-2.5">
            <span className="inline-block size-2 rounded-full bg-[#eb4d38]" />
            <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-white">
              UTH-TV MEDIA
            </span>
            <span className="text-stone-500">/</span>
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-stone-300">
              GƯƠNG MẶT TIÊU BIỂU • {monthPadded}.{year}
            </span>
          </div>

          <DialogClose
            data-slot="dialog-close"
            render={
              <button
                type="button"
                aria-label="Đóng"
                className="inline-flex size-7 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-white/10 hover:text-white"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </DialogHeader>

        {/* Nội dung chính */}
        <div className="max-h-[84vh] overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
          {/* Thông báo riêng nếu chính user đang xem là Quán quân */}
          {currentUserWins.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#007a73]/25 bg-[#e6f7f5] px-4 py-2.5 text-xs text-[#004d48]">
              <div>
                <strong className="font-bold">Chúc mừng {currentUser?.name}!</strong>{' '}
                {hasPendingOwnQuote
                  ? `Bạn là Quán quân ${periodText}. Hãy để lại 1 câu nói dấu ấn bên dưới nhé.`
                  : `Bạn là Quán quân ${periodText} và đã lưu câu nói vinh danh của mình.`}
              </div>
            </div>
          )}

          {isSingleWinner ? (
            /* Bố cục 2 cột kiểu trang bìa tạp chí khi có 1 Quán quân */
            (() => {
              const item = honors[0];
              const theme = SPEC_EDITORIAL_THEME[item.specCode];
              return (
                <div className="honors-editorial-card grid grid-cols-1 items-stretch gap-6 sm:grid-cols-12 sm:gap-7">
                  {/* Cột trái: Ảnh chân dung lớn */}
                  <div className="sm:col-span-5">
                    <PortraitFrame
                      item={item}
                      theme={theme}
                      aspectClass="aspect-[4/5] sm:h-full sm:min-h-[340px]"
                    />
                  </div>

                  {/* Cột phải: Nội dung vinh danh kiểu editorial */}
                  <div className="flex flex-col justify-between gap-5 sm:col-span-7 sm:py-1">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] uppercase">
                        <span className={theme.accentTextClass}>
                          QUÁN QUÂN {periodText.toUpperCase()}
                        </span>
                      </div>

                      <DialogTitle
                        className="mt-2 text-left text-2xl sm:text-[32px] font-extrabold tracking-[-0.025em] text-[#111215] leading-[1.12]"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {item.name}
                      </DialogTitle>

                      {item.honorTitle && (
                        <p className="mt-1.5 text-sm font-semibold text-stone-600">
                          {item.honorTitle}
                        </p>
                      )}

                      <DialogDescription className="mt-3 text-xs sm:text-[13px] leading-relaxed text-stone-500">
                        Ghi nhận đóng góp nổi bật và tinh thần trách nhiệm của thành viên dẫn đầu số lượng Job hoàn thành trong {periodText}.
                      </DialogDescription>

                      {/* Đường kẻ phân tách thanh lịch + thông số */}
                      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-y border-stone-200 py-3.5 sm:grid sm:grid-cols-3 sm:gap-3">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Ban chuyên môn
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[#111215]">
                            {item.specLabel}
                          </div>
                        </div>
                        <div className="sm:border-l sm:border-stone-200 sm:pl-3">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Hoàn thành
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[#111215]">
                            {item.completedJobs} Job
                          </div>
                        </div>
                        <div className="sm:border-l sm:border-stone-200 sm:pl-3">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Hiệu suất
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[#007a73]">
                            {item.completionRate > 0 ? `${item.completionRate}%` : 'Top 1'}
                          </div>
                        </div>
                      </div>

                      {/* Câu nói trích dẫn (Pull-quote) */}
                      <div className="mt-5">{renderQuoteBlock(item, false)}</div>
                    </div>

                    {/* Footer gọn gàng */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-[11px] text-stone-400">
                        Chỉ hiển thị 1 lần trong kỳ {periodText}
                      </span>
                      <Button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        className="h-10 rounded-full bg-[#121316] px-5 text-xs font-bold text-white transition-colors hover:bg-[#007a73]"
                      >
                        <span>Tiếp tục làm việc</span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            /* Bố cục Gallery 2 hoặc 3 cột khi có nhiều Quán quân */
            <div className="flex flex-col gap-6">
              <div className="flex flex-col justify-between gap-2 border-b border-stone-200 pb-4 sm:flex-row sm:items-end">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.14em] text-[#007a73] uppercase">
                    VINH DANH TOP 1 • {periodText.toUpperCase()}
                  </div>
                  <DialogTitle
                    className="mt-1 text-left text-2xl sm:text-[28px] font-extrabold tracking-[-0.025em] text-[#111215] leading-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Chúc Mừng Các Quán Quân {periodText}
                  </DialogTitle>
                </div>
                <DialogDescription className="max-w-xs text-xs leading-relaxed text-stone-500 sm:text-right">
                  Những gương mặt dẫn đầu số lượng Job hoàn thành ở từng ban chuyên môn.
                </DialogDescription>
              </div>

              <div
                className={`grid gap-5 ${
                  honors.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-3'
                }`}
              >
                {honors.map((item, idx) => {
                  const theme = SPEC_EDITORIAL_THEME[item.specCode];
                  return (
                    <article
                      key={item.specCode}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="honors-editorial-card flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-[0_2px_10px_rgba(17,18,21,0.04)]"
                    >
                      <div>
                        <PortraitFrame
                          item={item}
                          theme={theme}
                          aspectClass="aspect-[4/3]"
                        />

                        <div className="mt-3.5 px-1">
                          <h3
                            className="m-0 text-lg font-extrabold tracking-tight text-[#111215] leading-snug"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {item.name}
                          </h3>
                          {item.honorTitle && (
                            <p className="mt-0.5 text-xs font-medium text-stone-500">
                              {item.honorTitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3.5 pt-3 border-t border-stone-100">
                        {renderQuoteBlock(item, true)}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
                <span className="text-[11px] text-stone-400">
                  Bảng vinh danh {periodText} chỉ hiển thị 1 lần cho tài khoản của bạn.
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
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
