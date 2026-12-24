import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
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

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getInitials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

import type { User } from '../../models/entities';
import {
  honorQuotesApi,
  HONOR_SPEC_ORDER,
  HONOR_SPEC_META,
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

const SPEC_STAGE_THEME: Record<
  HonorSpecCode,
  {
    icon: React.ReactNode;
    pillClass: string;
    ringClass: string;
    haloBgClass: string;
    accentTextClass: string;
    statPillClass: string;
    quoteBarClass: string;
    fallbackClass: string;
    orderNumber: string;
  }
> = {
  TECHNICAL: {
    icon: <Video className="size-3.5" />,
    pillClass: 'bg-[#1D5FA7] text-white shadow-[0_8px_20px_-6px_rgba(29,95,167,0.52)]',
    ringClass: 'border-[#1D5FA7]',
    haloBgClass: 'bg-blue-400/20',
    accentTextClass: 'text-[#1D5FA7]',
    statPillClass: 'bg-[#EFF6FF] text-[#14467D] border-[#93C5FD]',
    quoteBarClass: 'border-l-[#1D5FA7]',
    fallbackClass: 'bg-blue-100 text-[#14467D]',
    orderNumber: '01',
  },
  CONTENT: {
    icon: <PenLine className="size-3.5" />,
    pillClass: 'bg-[#C86419] text-white shadow-[0_8px_20px_-6px_rgba(200,100,25,0.5)]',
    ringClass: 'border-[#C86419]',
    haloBgClass: 'bg-orange-400/25',
    accentTextClass: 'text-[#C86419]',
    statPillClass: 'bg-[#FFF4EB] text-[#9A460E] border-[#F2BC8E]',
    quoteBarClass: 'border-l-[#C86419]',
    fallbackClass: 'bg-orange-100 text-[#9A460E]',
    orderNumber: '02',
  },
  LOGISTICS: {
    icon: <Wrench className="size-3.5" />,
    pillClass: 'bg-[#0D9488] text-white shadow-[0_8px_20px_-6px_rgba(13,148,136,0.52)]',
    ringClass: 'border-[#0D9488]',
    haloBgClass: 'bg-teal-400/20',
    accentTextClass: 'text-[#0D9488]',
    statPillClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#5EEAD4]',
    quoteBarClass: 'border-l-[#0D9488]',
    fallbackClass: 'bg-teal-100 text-[#0F766E]',
    orderNumber: '03',
  },
};

interface ConfettiRibbon {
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
  phaseSpeed: number;
  life: number;
  maxLife: number;
}

const FullscreenConfetti: React.FC<{ active: boolean }> = ({ active }) => {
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = [
      '#007a73',
      '#14b8a6',
      '#f59e0b',
      '#fbbf24',
      '#eb4d38',
      '#7c3aed',
      '#38bdf8',
    ];

    const ribbons: ConfettiRibbon[] = [];

    const fireCannon = (originX: number, originY: number, dirX: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const speed = 7 + Math.random() * 9;
        const spread = (Math.random() - 0.5) * 0.7;
        const baseAngle = dirX > 0 ? -Math.PI * 0.34 : -Math.PI * 0.66;
        const a = baseAngle + spread;
        ribbons.push({
          x: originX,
          y: originY,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - Math.random() * 3,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 3.5,
          color: palette[Math.floor(Math.random() * palette.length)],
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.18,
          phase: Math.random() * Math.PI * 2,
          phaseSpeed: 0.08 + Math.random() * 0.08,
          life: 0,
          maxLife: 150 + Math.random() * 90,
        });
      }
    };

    // Hai pháo giấy bắn chéo từ góc dưới trái & dưới phải lên khắp màn hình
    fireCannon(width * 0.04, height * 0.92, 1, 48);
    fireCannon(width * 0.96, height * 0.92, -1, 48);

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const r of ribbons) {
        r.life += 1;
        if (r.life >= r.maxLife) continue;
        alive += 1;

        r.vx *= 0.985;
        r.vy = r.vy * 0.985 + 0.14;
        r.x += r.vx + Math.sin(r.phase) * 0.55;
        r.y += r.vy;
        r.angle += r.spin;
        r.phase += r.phaseSpeed;

        const fadeStart = r.maxLife * 0.65;
        const alpha =
          r.life > fadeStart
            ? Math.max(0, 1 - (r.life - fadeStart) / (r.maxLife - fadeStart))
            : 0.92;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);
        ctx.scale(1, Math.max(0.2, Math.abs(Math.cos(r.phase))));
        ctx.fillStyle = r.color;
        ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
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
    if (!open || honors.length === 0) {
      setDraftQuotes({});
      setSubmittingSpec(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, honors.length, onOpenChange]);

  if (!open || honors.length === 0) return null;

  const monthPadded = String(month).padStart(2, '0');
  const periodText = `Tháng ${monthPadded}/${year}`;
  const currentUserWins = honors.filter((h) => h.userId === currentUser?.id);
  const hasPendingOwnQuote = currentUserWins.some((h) => !h.quote);
  const honorBySpec = new Map<HonorSpecCode, MonthlyTopHonorItem>(
    honors.map((h) => [h.specCode, h])
  );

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

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chúc mừng gương mặt tiêu biểu ${periodText}`}
      data-uth-dialog="true"
      className="honors-fs-overlay fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-y-auto text-slate-900"
    >
      {/* Chữ nền siêu lớn kiểu đồ họa truyền hình (không gây rối mắt) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden select-none"
      >
        <span className="honors-fs-watermark whitespace-nowrap text-[24vw] font-black leading-none tracking-tighter">
          TOP 01
        </span>
      </div>

      {/* Hai pháo giấy chúc mừng bắn từ 2 góc dưới toàn màn hình */}
      <FullscreenConfetti active={open} />

      {/* Thanh đỉnh tối giản kiểu sóng truyền hình */}
      <header className="relative z-30 flex w-full items-center justify-between px-5 py-4 sm:px-10 sm:py-6">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/80 px-3.5 py-1.5 backdrop-blur-md">
          <span className="inline-block size-2 rounded-full bg-[#007a73]" />
          <span className="text-[11px] font-extrabold tracking-[0.16em] text-slate-800 uppercase">
            UTH-TV MEDIA
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-[11px] font-semibold tracking-wider text-[#007a73] uppercase">
            {periodText}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Đóng màn hình chúc mừng"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur-md transition-all hover:border-slate-300 hover:bg-white hover:text-slate-900"
        >
          <span className="hidden sm:inline">Đóng</span>
          <X className="size-4" />
        </button>
      </header>

      {/* Sân khấu mở toàn màn hình (không đóng hộp modal) */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-5 py-4 sm:px-10">
        {/* Khối tiêu đề lớn nổi bật */}
        <div className="honors-fs-rise flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-100/90 px-4 py-1.5 text-xs font-extrabold tracking-wider text-amber-800 uppercase">
            <Trophy className="size-3.5 text-amber-600" />
            <span>VINH DANH TIÊU BIỂU {periodText.toUpperCase()}</span>
          </div>

          <h1
            className="m-0 mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl leading-[1.12]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Chúc Mừng{' '}
            <span className="text-[#007a73]">Các Quán Quân</span>{' '}
            {periodText}
          </h1>

          <p className="m-0 mt-2.5 max-w-xl text-sm text-slate-500 sm:text-base">
            Tôn vinh 3 gương mặt dẫn đầu số lượng Job hoàn thành xuất sắc nhất của 3 ban chuyên môn.
          </p>
        </div>

        {/* Dải chúc mừng riêng nếu chính tài khoản đang đăng nhập đạt giải */}
        {currentUserWins.length > 0 && (
          <div
            style={{ animationDelay: '90ms' }}
            className="honors-fs-rise mt-5 inline-flex max-w-2xl items-center gap-2.5 rounded-full border border-teal-200 bg-white/90 px-5 py-2 text-xs text-slate-800 shadow-sm backdrop-blur-md sm:text-sm"
          >
            <Award className="size-4 shrink-0 text-[#007a73]" />
            <span>
              <strong className="font-bold text-[#007a73]">
                Xin chúc mừng {currentUser?.name}!
              </strong>{' '}
              {hasPendingOwnQuote
                ? 'Hãy viết 1 câu nói dấu ấn của riêng bạn bên dưới (chỉ lưu 1 lần duy nhất).'
                : 'Bạn đã lưu câu nói dấu ấn vinh danh cho kỳ này.'}
            </span>
          </div>
        )}

        {/* Luôn trình diễn đủ 3 bục vinh danh cho 3 ban: Kỹ Thuật — Biên Tập — Hậu Cần */}
        <div className="mt-10 grid w-full grid-cols-1 items-start justify-items-center gap-10 sm:mt-12 md:grid-cols-3">
          {HONOR_SPEC_ORDER.map((specCode, idx) => {
            const theme = SPEC_STAGE_THEME[specCode];
            const meta = HONOR_SPEC_META[specCode];
            const item = honorBySpec.get(specCode) || null;

            if (!item) {
              return (
                <section
                  key={specCode}
                  style={{ animationDelay: `${140 + idx * 120}ms` }}
                  className="honors-fs-pop flex w-full max-w-[360px] flex-col items-center text-center"
                >
                  <div className="relative flex flex-col items-center">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-4 rounded-full blur-2xl opacity-55 ${theme.haloBgClass}`}
                    />

                    <span
                      data-dept-fixed="true"
                      className={`relative z-20 -mb-3.5 inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold tracking-wide uppercase ${theme.pillClass}`}
                    >
                      {theme.icon}
                      <span>{meta.label}</span>
                    </span>

                    <div className="relative z-10">
                      <div
                        data-dept-fixed="true"
                        className={`rounded-full border-[3px] border-dashed bg-white/80 p-1.5 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.16)] ${theme.ringClass}`}
                      >
                        <div className="flex size-28 sm:size-36 flex-col items-center justify-center rounded-full bg-slate-50/90 text-slate-400">
                          <Trophy className={`size-9 opacity-45 ${theme.accentTextClass}`} />
                        </div>
                      </div>

                      <span className="absolute -bottom-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-200 px-3 py-0.5 text-[10px] font-black tracking-[0.14em] text-slate-600 uppercase shadow-xs">
                        CHƯA CÓ TOP 1
                      </span>
                    </div>
                  </div>

                  <h2
                    className="m-0 mt-6 text-xl sm:text-2xl font-black tracking-tight text-slate-400 leading-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Chưa có Quán quân
                  </h2>

                  <p
                    data-dept-fixed="true"
                    className={`m-0 mt-1 text-sm font-bold opacity-75 ${theme.accentTextClass}`}
                  >
                    {meta.honorTitle}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                    <span
                      data-dept-fixed="true"
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold opacity-80 ${theme.statPillClass}`}
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>0 Job hoàn thành</span>
                    </span>
                  </div>

                  <div className="mt-5 w-full">
                    <div className="rounded-2xl border border-dashed border-slate-200/90 bg-white/65 px-4 py-3 text-center backdrop-blur-sm">
                      <p className="m-0 text-xs italic leading-relaxed text-slate-500">
                        Chưa có Job hoàn thành trong {periodText} — cơ hội dẫn đầu vẫn đang chờ gương mặt bứt phá!
                      </p>
                    </div>
                  </div>
                </section>
              );
            }

            const isOwnCard = currentUser?.id === item.userId;
            const canSubmitQuote = isOwnCard && !item.quote;
            const draftVal = draftQuotes[item.specCode] ?? '';
            const isSaving = submittingSpec === item.specCode;

            return (
              <section
                key={item.specCode}
                style={{ animationDelay: `${140 + idx * 120}ms` }}
                className="honors-fs-pop flex w-full max-w-[360px] flex-col items-center text-center"
              >
                {/* Cụm chân dung lớn nổi bật giữa không gian mở */}
                <div className="relative flex flex-col items-center">
                  {/* Vầng sáng pastel dịu theo màu bộ phận */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -inset-4 rounded-full blur-2xl ${theme.haloBgClass}`}
                  />

                  {/* Tag bộ phận nổi phía trên đầu */}
                  <span
                    data-dept-fixed="true"
                    className={`relative z-20 -mb-3.5 inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold tracking-wide uppercase ${theme.pillClass}`}
                  >
                    {theme.icon}
                    <span>{item.specLabel}</span>
                  </span>

                  {/* Avatar lớn viền đôi + Huy chương vàng #1 */}
                  <div className="relative z-10">
                    <div
                      data-dept-fixed="true"
                      className={`rounded-full border-[4px] bg-white p-1.5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.22)] ${theme.ringClass}`}
                    >
                      <Avatar className="size-28 sm:size-36">
                        <AvatarImage
                          src={item.avatarUrl || undefined}
                          alt={item.name}
                          className="object-cover"
                        />
                        <AvatarFallback
                          data-dept-fixed="true"
                          className={`text-3xl font-black ${theme.fallbackClass}`}
                        >
                          {getInitials(item.name)}
                        </AvatarFallback>
                      </Avatar>
                    </div>

                    {/* Huy chương vàng #1 đính lệch duyên dáng */}
                    <div className="honors-fs-medal absolute -right-1 bottom-2 z-20 flex size-11 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-white shadow-lg">
                      <Crown className="size-5 stroke-[2.4]" />
                    </div>

                    {/* Nhãn TOP 1 đặt gọn chân avatar */}
                    <span className="absolute -bottom-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900 px-3 py-0.5 text-[10px] font-black tracking-[0.16em] text-amber-300 uppercase shadow">
                      TOP 1
                    </span>
                  </div>
                </div>

                {/* Tên & Danh hiệu cỡ lớn */}
                <h2
                  className="m-0 mt-6 text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {item.name}
                </h2>

                {item.honorTitle && (
                  <p
                    data-dept-fixed="true"
                    className={`m-0 mt-1 text-sm font-bold ${theme.accentTextClass}`}
                  >
                    {item.honorTitle}
                  </p>
                )}

                {/* Chỉ số hoàn thành dạng pill thoáng */}
                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  <span
                    data-dept-fixed="true"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-extrabold ${theme.statPillClass}`}
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>{item.completedJobs} Job hoàn thành</span>
                  </span>
                  {item.completionRate > 0 && (
                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/85 px-3 py-1 text-xs font-bold text-slate-600">
                      Tỷ lệ {item.completionRate}%
                    </span>
                  )}
                </div>

                {/* Câu nói dấu ấn nổi tự do kiểu trích dẫn */}
                <div className="mt-5 w-full">
                  {item.quote ? (
                    <div
                      data-dept-fixed="true"
                      className={`rounded-2xl border border-slate-200/70 border-l-4 ${theme.quoteBarClass} bg-white/85 px-4 py-3 text-left shadow-[0_8px_28px_-14px_rgba(15,23,42,0.12)] backdrop-blur-sm`}
                    >
                      <div className="flex items-start gap-2">
                        <Quote className="mt-0.5 size-4 shrink-0 text-amber-500" />
                        <p className="m-0 break-words text-sm italic leading-relaxed text-slate-700">
                          “{item.quote}”
                        </p>
                      </div>
                      {isOwnCard && (
                        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-medium text-slate-400">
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
                      className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white/90 p-3.5 text-left shadow-sm backdrop-blur-sm"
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
                        className="h-9 rounded-xl border-slate-300 bg-white text-xs text-slate-900"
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
                          className="h-8 rounded-full bg-[#007a73] px-4 text-xs font-bold text-white hover:bg-[#005f5a]"
                        >
                          <Send className="size-3" />
                          <span>Lưu dấu ấn</span>
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="m-0 text-xs italic text-slate-400">
                      Chưa có chia sẻ từ Quán quân.
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>

      {/* Cụm nút tiếp tục nổi nhẹ ở chân màn hình */}
      <footer
        style={{ animationDelay: '320ms' }}
        className="honors-fs-rise relative z-30 flex flex-col items-center gap-2 px-5 pt-4 pb-7 sm:pb-9"
      >
        <Button
          type="button"
          onClick={() => onOpenChange(false)}
          className="h-11 rounded-full bg-[#007a73] px-8 text-sm font-extrabold text-white shadow-[0_12px_28px_-8px_rgba(0,122,115,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#005f5a]"
        >
          <span>Vào làm việc ngay</span>
          <ArrowRight className="size-4" />
        </Button>
        <span className="text-[11px] text-slate-400">
          Màn hình vinh danh {periodText} chỉ xuất hiện 1 lần duy nhất.
        </span>
      </footer>
    </div>
  );

  return createPortal(content, document.body);
};
