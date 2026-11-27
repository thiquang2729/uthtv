import React, { useState, useEffect } from 'react';
import {
  Crown,
  Trophy,
  Video,
  PenLine,
  Wrench,
  Quote,
  Send,
  Lock,
  Sparkles,
} from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

import type { User } from '../../models/entities';
import {
  honorQuotesApi,
  type HonorSpecCode,
  type MonthlyTopHonorItem,
} from '../../controllers';

interface MonthlyTopHonorsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: number;
  year: number;
  honors: MonthlyTopHonorItem[];
  currentUser: User | null;
  onQuoteSaved: (specCode: HonorSpecCode, quote: string, createdAt: string) => void;
}

const SPEC_CARD_STYLE: Record<
  HonorSpecCode,
  {
    icon: React.ReactNode;
    badgeVariant: 'teal' | 'purple' | 'gold';
    ringClass: string;
    bgClass: string;
  }
> = {
  TECHNICAL: {
    icon: <Video className="size-3.5" />,
    badgeVariant: 'teal',
    ringClass: 'border-[#007a73]/40 ring-[#007a73]/15',
    bgClass: 'from-teal-50/80 via-white to-white',
  },
  CONTENT: {
    icon: <PenLine className="size-3.5" />,
    badgeVariant: 'purple',
    ringClass: 'border-violet-400/50 ring-violet-200/50',
    bgClass: 'from-violet-50/80 via-white to-white',
  },
  LOGISTICS: {
    icon: <Wrench className="size-3.5" />,
    badgeVariant: 'gold',
    ringClass: 'border-amber-400/60 ring-amber-200/60',
    bgClass: 'from-amber-50/80 via-white to-white',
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

  const periodText = `Tháng ${String(month).padStart(2, '0')}/${year}`;
  const currentUserWins = honors.filter((h) => h.userId === currentUser?.id);
  const hasPendingOwnQuote = currentUserWins.some((h) => !h.quote);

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

  const gridClass =
    honors.length === 1
      ? 'grid-cols-1 max-w-sm mx-auto'
      : honors.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto'
      : 'grid-cols-1 md:grid-cols-3';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[840px] max-h-[90vh] overflow-y-auto p-5 sm:p-6">
        <DialogHeader className="items-center text-center gap-2 pb-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-700">
            <Trophy className="size-3.5 text-amber-500" />
            <span>VINH DANH TOP 1 • {periodText.toUpperCase()}</span>
          </div>

          <DialogTitle
            className="text-lg sm:text-xl font-extrabold text-slate-900 text-center"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Chúc Mừng Các Quán Quân {periodText}
          </DialogTitle>

          <DialogDescription className="text-xs sm:text-sm text-slate-600 text-center max-w-xl">
            Ghi nhận thành tích xuất sắc của những thành viên dẫn đầu số lượng Job hoàn thành ở từng khối chuyên môn trong {periodText}.
          </DialogDescription>
        </DialogHeader>

        {currentUserWins.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-teal-50/60 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-950">
            <Sparkles className="size-4 text-amber-600 shrink-0" />
            <div className="leading-relaxed">
              <strong className="font-bold">Chúc mừng {currentUser?.name}!</strong>{' '}
              {hasPendingOwnQuote
                ? `Bạn đã xuất sắc đạt Top 1 ${periodText}. Hãy nhập 1 câu nói dấu ấn bên dưới (lưu ý: chỉ được nhập 1 lần duy nhất).`
                : `Bạn đã xuất sắc đạt Top 1 ${periodText} và đã lưu câu nói vinh danh của mình.`}
            </div>
          </div>
        )}

        <div className={`grid ${gridClass} gap-3.5 pt-1`}>
          {honors.map((item) => {
            const style = SPEC_CARD_STYLE[item.specCode];
            const isOwnCard = currentUser?.id === item.userId;
            const canSubmitQuote = isOwnCard && !item.quote;
            const draftVal = draftQuotes[item.specCode] ?? '';
            const isSaving = submittingSpec === item.specCode;

            return (
              <div
                key={item.specCode}
                className={`relative flex flex-col items-center justify-between rounded-2xl border bg-gradient-to-b ${style.bgClass} border-slate-200 p-4 text-center shadow-xs transition-all`}
              >
                {/* Badge Khối & #1 */}
                <div className="w-full flex items-center justify-between gap-2 mb-3">
                  <Badge variant={style.badgeVariant} className="text-[11px] font-bold py-0.5 px-2">
                    {style.icon}
                    <span>{item.specLabel}</span>
                  </Badge>
                  <Badge variant="gold" className="text-[10px] font-black py-0.5 px-2 gap-1">
                    <Crown className="size-3 text-amber-600" />
                    <span>TOP 1</span>
                  </Badge>
                </div>

                {/* Avatar tròn + Tên + Số Job */}
                <div className="flex flex-col items-center gap-2">
                  <div className="relative">
                    <Avatar
                      className={`size-16 border-2 ring-4 shadow-sm ${style.ringClass}`}
                    >
                      <AvatarImage src={item.avatarUrl || undefined} alt={item.name} />
                      <AvatarFallback className="bg-slate-100 text-slate-700 font-extrabold text-base">
                        {getInitials(item.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="absolute -top-1.5 -right-1.5 size-6 rounded-full bg-amber-400 text-white flex items-center justify-center shadow border-2 border-white">
                      <Crown className="size-3.5" />
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-0.5">
                    <h3
                      className="text-sm sm:text-base font-extrabold text-slate-900 m-0 leading-snug"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {item.name}
                    </h3>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                      {item.completedJobs} Job hoàn thành
                    </span>
                  </div>
                </div>

                {/* Phần câu nói custom bên dưới Avatar & Tên */}
                <div className="w-full mt-3.5 pt-3 border-t border-slate-200/80">
                  {item.quote ? (
                    <div className="rounded-xl bg-white/90 border border-slate-200/90 px-3 py-2.5 text-left">
                      <div className="flex items-start gap-1.5">
                        <Quote className="size-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <p className="text-xs text-slate-800 italic leading-relaxed m-0 break-words">
                          “{item.quote}”
                        </p>
                      </div>
                      {isOwnCard && (
                        <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-slate-400 font-medium">
                          <Lock className="size-2.5" />
                          <span>Đã lưu (1 lần duy nhất)</span>
                        </div>
                      )}
                    </div>
                  ) : canSubmitQuote ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveQuote(item);
                      }}
                      className="flex flex-col gap-2 text-left"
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
                        className="h-8 text-xs bg-white"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-amber-700 font-medium flex items-center gap-1">
                          <Lock className="size-2.5" />
                          <span>Chỉ nhập 1 lần ({draftVal.length}/200)</span>
                        </span>
                        <Button
                          type="submit"
                          size="xs"
                          variant="default"
                          loading={isSaving}
                          disabled={isSaving || !draftVal.trim()}
                          className="h-7 px-2.5 text-[11px] font-semibold"
                        >
                          <Send className="size-3" />
                          <span>Lưu</span>
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-xl bg-slate-50/80 border border-dashed border-slate-200 px-3 py-2.5 text-xs italic text-slate-400">
                      Chưa có chia sẻ từ Quán quân...
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="pt-2 border-t border-border/60 sm:justify-center">
          <Button
            variant="default"
            onClick={() => onOpenChange(false)}
            className="min-w-[140px] font-semibold"
          >
            Đóng & Tiếp Tục
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
