import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Lock,
  PenLine,
  Quote,
  Send,
  Trophy,
  Video,
  Wrench,
  X,
} from 'lucide-react';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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

const SPEC_CARD_THEME: Record<
  HonorSpecCode,
  {
    icon: React.ReactNode;
    topBarClass: string;
    cardBgClass: string;
    cardBorderClass: string;
    badgeClass: string;
    avatarRingClass: string;
    titleClass: string;
    statPillClass: string;
    quoteBorderClass: string;
    fallbackBgClass: string;
  }
> = {
  TECHNICAL: {
    icon: <Video className="size-3.5" />,
    topBarClass: 'bg-gradient-to-r from-[#007a73] to-emerald-400',
    cardBgClass: 'bg-gradient-to-b from-teal-50/75 via-white to-white',
    cardBorderClass: 'border-teal-200/80',
    badgeClass: 'bg-teal-50 text-[#007a73] border-teal-200',
    avatarRingClass: 'ring-teal-100',
    titleClass: 'text-[#007a73]',
    statPillClass: 'bg-teal-50 text-[#00695c] border-teal-200/90',
    quoteBorderClass: 'border-l-[#007a73]',
    fallbackBgClass: 'bg-teal-100 text-[#00695c]',
  },
  CONTENT: {
    icon: <PenLine className="size-3.5" />,
    topBarClass: 'bg-gradient-to-r from-violet-600 to-fuchsia-400',
    cardBgClass: 'bg-gradient-to-b from-violet-50/75 via-white to-white',
    cardBorderClass: 'border-violet-200/80',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    avatarRingClass: 'ring-violet-100',
    titleClass: 'text-violet-700',
    statPillClass: 'bg-violet-50 text-violet-700 border-violet-200/90',
    quoteBorderClass: 'border-l-violet-500',
    fallbackBgClass: 'bg-violet-100 text-violet-700',
  },
  LOGISTICS: {
    icon: <Wrench className="size-3.5" />,
    topBarClass: 'bg-gradient-to-r from-amber-500 to-orange-400',
    cardBgClass: 'bg-gradient-to-b from-amber-50/75 via-white to-white',
    cardBorderClass: 'border-amber-200/80',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    avatarRingClass: 'ring-amber-100',
    titleClass: 'text-amber-700',
    statPillClass: 'bg-amber-50 text-amber-800 border-amber-200/90',
    quoteBorderClass: 'border-l-amber-500',
    fallbackBgClass: 'bg-amber-100 text-amber-800',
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

interface PaperPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
  phase: number;
  life: number;
  maxLife: number;
}

const BannerConfetti: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.offsetWidth || 560;
    const height = canvas.offsetHeight || 170;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#fde68a', '#fbbf24', '#ffffff', '#99f6e4', '#fda4af', '#bae6fd'];
    const pieces: PaperPiece[] = [];

    for (let i = 0; i < 42; i++) {
      const fromLeft = i % 2 === 0;
      pieces.push({
        x: fromLeft ? width * (0.08 + Math.random() * 0.25) : width * (0.67 + Math.random() * 0.25),
        y: height * (0.15 + Math.random() * 0.4),
        vx: (fromLeft ? 1 : -1) * (0.8 + Math.random() * 2.2),
        vy: -(1.4 + Math.random() * 2.6),
        w: 5 + Math.random() * 4,
        h: 3 + Math.random() * 2.5,
        color: colors[i % colors.length],
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.14,
        phase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 110 + Math.random() * 65,
      });
    }

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      let remaining = 0;

      for (const p of pieces) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        remaining += 1;

        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.06;
        p.x += p.vx + Math.sin(p.phase) * 0.3;
        p.y += p.vy;
        p.angle += p.spin;
        p.phase += 0.08;

        const fadeAt = p.maxLife * 0.6;
        const alpha =
          p.life > fadeAt
            ? Math.max(0, 1 - (p.life - fadeAt) / (p.maxLife - fadeAt))
            : 0.9;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(p.phase))));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (remaining > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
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

  const periodText = `Tháng ${String(month).padStart(2, '0')}/${year}`;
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

  const dialogWidthClass =
    honors.length === 1
      ? 'sm:max-w-[480px]'
      : honors.length === 2
      ? 'sm:max-w-[740px]'
      : 'sm:max-w-[940px]';

  const gridClass =
    honors.length === 1
      ? 'grid-cols-1 max-w-[380px] mx-auto w-full'
      : honors.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 w-full'
      : 'grid-cols-1 md:grid-cols-3 w-full';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={`${dialogWidthClass} block gap-0 overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-0 text-slate-900 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.22)]`}
      >
        {/* Header Banner màu xanh teal UTH tươi sáng + pháo giấy nhẹ */}
        <DialogHeader className="relative items-center overflow-hidden bg-gradient-to-br from-[#008c84] via-[#007a73] to-[#005853] px-6 pt-6 pb-7 text-center text-white sm:px-8">
          {/* Vòng sáng hình học nhẹ làm nền banner */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-16 size-48 rounded-full bg-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-20 size-52 rounded-full bg-teal-300/15"
          />

          {/* Pháo giấy nhẹ chúc mừng trong khu vực banner */}
          <BannerConfetti active={open} />

          {/* Nút đóng */}
          <DialogClose
            data-slot="dialog-close"
            render={
              <button
                type="button"
                aria-label="Đóng"
                className="absolute top-3.5 right-3.5 z-20 inline-flex size-8 items-center justify-center rounded-full bg-white/15 text-white/90 transition-colors hover:bg-white/25 hover:text-white"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>

          <div className="relative z-10 flex flex-col items-center gap-2">
            {/* Huy hiệu Cúp tròn sáng nổi bật */}
            <div className="flex size-12 items-center justify-center rounded-2xl border border-white/25 bg-white/15 shadow-sm backdrop-blur-sm">
              <Trophy className="size-6 text-amber-300" />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-200 uppercase backdrop-blur-sm">
              <Crown className="size-3.5 text-amber-300" />
              <span>VINH DANH TIÊU BIỂU • {periodText.toUpperCase()}</span>
            </div>

            <DialogTitle
              className="!text-white mt-0.5 text-center text-xl sm:text-2xl font-extrabold leading-tight tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isSingleWinner
                ? `Chúc Mừng Quán Quân ${periodText}`
                : `Chúc Mừng Các Quán Quân ${periodText}`}
            </DialogTitle>

            <DialogDescription className="!text-teal-50/90 max-w-lg text-center text-xs sm:text-[13px] leading-relaxed">
              Ghi nhận thành tích nổi bật của những thành viên dẫn đầu số lượng Job hoàn thành ở mỗi bộ phận trong {periodText}.
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Nội dung chính trên nền trắng sạch */}
        <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {/* Thông báo riêng khi người đang đăng nhập là Quán quân */}
          {currentUserWins.length > 0 && (
            <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950">
              <Award className="size-5 shrink-0 text-amber-600" />
              <div className="leading-relaxed">
                <strong className="font-bold">Chúc mừng {currentUser?.name}!</strong>{' '}
                {hasPendingOwnQuote
                  ? `Bạn là thành viên tiêu biểu ${periodText}. Hãy nhập 1 câu nói dấu ấn bên dưới nhé (chỉ nhập 1 lần duy nhất).`
                  : `Bạn là thành viên tiêu biểu ${periodText} và đã lưu câu nói vinh danh của mình.`}
              </div>
            </div>
          )}

          {/* Danh sách thẻ Quán quân theo màu riêng từng bộ phận */}
          <div className={`grid ${gridClass} gap-4`}>
            {honors.map((item, idx) => {
              const theme = SPEC_CARD_THEME[item.specCode];
              const isOwnCard = currentUser?.id === item.userId;
              const canSubmitQuote = isOwnCard && !item.quote;
              const draftVal = draftQuotes[item.specCode] ?? '';
              const isSaving = submittingSpec === item.specCode;

              return (
                <div
                  key={item.specCode}
                  style={{ animationDelay: `${idx * 80}ms` }}
                  className={`honors-card-in flex flex-col justify-between overflow-hidden rounded-2xl border ${theme.cardBorderClass} ${theme.cardBgClass} shadow-[0_6px_24px_-12px_rgba(15,23,42,0.14)] transition-transform duration-200 hover:-translate-y-0.5`}
                >
                  <div>
                    {/* Dải màu nhận diện riêng của từng ban */}
                    <div className={`h-1.5 w-full ${theme.topBarClass}`} />

                    <div className="flex flex-col items-center px-5 pt-4 pb-4 text-center">
                      {/* Hàng Badge Bộ phận + Huy hiệu TOP 1 */}
                      <div className="mb-4 flex w-full items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass}`}
                        >
                          {theme.icon}
                          <span>{item.specLabel}</span>
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-800 uppercase">
                          <Award className="size-3 text-amber-500" />
                          <span>TOP 1</span>
                        </span>
                      </div>

                      {/* Avatar tròn sắc nét + Huy chương vàng #1 */}
                      <div className="relative mb-3">
                        <Avatar
                          className={`${
                            isSingleWinner ? 'size-24' : 'size-20'
                          } border-[3px] border-amber-400 ring-4 ${theme.avatarRingClass} shadow-md`}
                        >
                          <AvatarImage
                            src={item.avatarUrl || undefined}
                            alt={item.name}
                            className="object-cover"
                          />
                          <AvatarFallback
                            className={`text-lg font-extrabold ${theme.fallbackBgClass}`}
                          >
                            {getInitials(item.name)}
                          </AvatarFallback>
                        </Avatar>

                        {/* Huy chương vàng #1 gắn gọn góc dưới phải */}
                        <span className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border-[2.5px] border-white bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-md">
                          <Crown className="size-4" />
                        </span>
                      </div>

                      {/* Tên & Danh hiệu */}
                      <h3
                        className="m-0 text-lg font-extrabold tracking-tight text-slate-900 leading-snug"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {item.name}
                      </h3>

                      {item.honorTitle && (
                        <p className={`mt-0.5 text-xs font-semibold ${theme.titleClass}`}>
                          {item.honorTitle}
                        </p>
                      )}

                      {/* Thống kê thành tích */}
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${theme.statPillClass}`}
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>{item.completedJobs} Job hoàn thành</span>
                        </span>

                        {item.completionRate > 0 && (
                          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                            {item.completionRate}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Phần câu nói dấu ấn */}
                  <div className="border-t border-slate-100 bg-white/80 px-4 py-3.5">
                    {item.quote ? (
                      <div
                        className={`rounded-r-xl border border-slate-200/80 border-l-[3px] ${theme.quoteBorderClass} bg-slate-50/80 px-3 py-2.5 text-left`}
                      >
                        <div className="flex items-start gap-2">
                          <Quote className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                          <p className="m-0 break-words text-xs italic leading-relaxed text-slate-700">
                            “{item.quote}”
                          </p>
                        </div>
                        {isOwnCard && (
                          <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] font-medium text-slate-400">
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
                          className="h-8 rounded-lg border-slate-300 bg-white text-xs text-slate-900"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[10px] font-medium text-amber-700">
                            <Lock className="size-2.5" />
                            <span>Chỉ nhập 1 lần ({draftVal.length}/200)</span>
                          </span>
                          <Button
                            type="submit"
                            size="xs"
                            loading={isSaving}
                            disabled={isSaving || !draftVal.trim()}
                            className="h-7 rounded-lg bg-[#007a73] px-3 text-[11px] font-semibold text-white hover:bg-[#005f5a]"
                          >
                            <Send className="size-3" />
                            <span>Lưu</span>
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-center text-xs italic text-slate-400">
                        Chưa có chia sẻ từ Quán quân...
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer gọn gàng */}
        <DialogFooter className="flex-col items-center gap-1.5 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-col sm:justify-center">
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-10 min-w-[180px] rounded-full bg-[#007a73] px-6 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#005f5a]"
          >
            Chúc Mừng & Tiếp Tục
          </Button>
          <span className="text-[11px] text-slate-400">
            Bảng vinh danh {periodText} chỉ hiển thị 1 lần cho tài khoản của bạn.
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
