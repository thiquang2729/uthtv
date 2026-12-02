import React, { useState, useEffect, useRef } from 'react';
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
  Award,
  Star,
  CheckCircle2,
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

const SPEC_CARD_STYLE: Record<
  HonorSpecCode,
  {
    icon: React.ReactNode;
    pillClass: string;
    spotlightClass: string;
    accentGlow: string;
    metricClass: string;
  }
> = {
  TECHNICAL: {
    icon: <Video className="size-3.5" />,
    pillClass: 'bg-teal-500/15 text-teal-200 border-teal-400/35',
    spotlightClass: 'from-teal-500/20 via-amber-400/5 to-transparent',
    accentGlow: 'bg-teal-400/25',
    metricClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
  },
  CONTENT: {
    icon: <PenLine className="size-3.5" />,
    pillClass: 'bg-violet-500/15 text-violet-200 border-violet-400/35',
    spotlightClass: 'from-violet-500/20 via-amber-400/5 to-transparent',
    accentGlow: 'bg-violet-400/25',
    metricClass: 'bg-violet-500/15 text-violet-200 border-violet-400/30',
  },
  LOGISTICS: {
    icon: <Wrench className="size-3.5" />,
    pillClass: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    spotlightClass: 'from-amber-500/20 via-yellow-400/5 to-transparent',
    accentGlow: 'bg-amber-400/25',
    metricClass: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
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

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  flutterPhase: number;
  flutterSpeed: number;
  shape: 'ribbon' | 'spark';
  alpha: number;
  life: number;
  maxLife: number;
}

const CelebrationCanvas: React.FC<{ active: boolean }> = ({ active }) => {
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

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const width = canvas.offsetWidth || canvas.getBoundingClientRect().width || 600;
    const height = canvas.offsetHeight || canvas.getBoundingClientRect().height || 520;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = [
      '#fde68a',
      '#fbbf24',
      '#f59e0b',
      '#fffbeb',
      '#2dd4bf',
      '#14b8a6',
      '#fcd34d',
    ];

    const particles: ConfettiParticle[] = [];
    const spawnBurst = (originX: number, originY: number, count: number, spreadX: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * spreadX;
        const speed = 2.6 + Math.random() * 5.2;
        particles.push({
          x: originX + (Math.random() - 0.5) * 32,
          y: originY + (Math.random() - 0.5) * 16,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 1.4,
          vy: Math.sin(angle) * speed - Math.random() * 1.2,
          size: 3.5 + Math.random() * 4.5,
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.16,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 0.08 + Math.random() * 0.1,
          shape: Math.random() > 0.3 ? 'ribbon' : 'spark',
          alpha: 1,
          life: 0,
          maxLife: 135 + Math.random() * 85,
        });
      }
    };

    // Hai chùm pháo kim tuyến đối xứng + mưa ánh vàng nhẹ từ đỉnh sân khấu
    spawnBurst(width * 0.16, height * 0.28, 28, 1.35);
    spawnBurst(width * 0.84, height * 0.28, 28, 1.35);
    spawnBurst(width * 0.5, height * 0.08, 24, 2.2);

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let aliveCount = 0;

      for (const p of particles) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;

        aliveCount += 1;
        p.vx *= 0.986;
        p.vy = p.vy * 0.988 + 0.075;
        p.x += p.vx + Math.sin(p.flutterPhase) * 0.35;
        p.y += p.vy;
        p.rotation += p.vr;
        p.flutterPhase += p.flutterSpeed;

        const fadeStart = p.maxLife * 0.65;
        p.alpha =
          p.life > fadeStart
            ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
            : 1;

        ctx.save();
        ctx.globalAlpha = p.alpha * 0.9;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          const scaleY = Math.max(0.22, Math.abs(Math.cos(p.flutterPhase)));
          ctx.scale(1, scaleY);
          ctx.fillRect(-p.size * 0.65, -p.size * 0.32, p.size * 1.3, p.size * 0.64);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (aliveCount > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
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
      ? 'sm:max-w-[580px]'
      : honors.length === 2
      ? 'sm:max-w-[780px]'
      : 'sm:max-w-[960px]';

  const gridClass =
    honors.length === 1
      ? 'grid-cols-1 max-w-[430px] mx-auto w-full'
      : honors.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto w-full'
      : 'grid-cols-1 md:grid-cols-3 w-full';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={`honors-stage-dialog ${dialogWidthClass} block gap-0 overflow-hidden rounded-3xl border border-amber-400/45 p-0 text-slate-100`}
      >
        {/* Thanh ánh kim tuyến vàng trên cùng */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-teal-400 via-amber-300 via-50% to-amber-500"
        />

        {/* Họa tiết nền sân khấu & ngôi sao lấp lánh */}
        <div
          aria-hidden="true"
          className="honors-stage-grid pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl"
        />

        {/* Ngôi sao điểm sáng trang trí */}
        <Star
          aria-hidden="true"
          className="honors-star-twinkle pointer-events-none absolute top-10 left-8 size-3.5 fill-amber-300/80 text-amber-300/80"
        />
        <Sparkles
          aria-hidden="true"
          className="honors-star-twinkle pointer-events-none absolute top-16 right-12 size-4 text-amber-200/70"
          style={{ animationDelay: '0.8s' }}
        />
        <Star
          aria-hidden="true"
          className="honors-star-twinkle pointer-events-none absolute bottom-20 left-7 size-3 fill-teal-300/70 text-teal-300/70"
          style={{ animationDelay: '1.4s' }}
        />
        <Star
          aria-hidden="true"
          className="honors-star-twinkle pointer-events-none absolute bottom-24 right-8 size-2.5 fill-amber-300/70 text-amber-300/70"
          style={{ animationDelay: '0.4s' }}
        />

        {/* Pháo hoa kim tuyến chúc mừng khi mở */}
        <CelebrationCanvas active={open} />

        {/* Nút đóng kính mờ nổi bật trên nền tối */}
        <DialogClose
          data-slot="dialog-close"
          render={
            <button
              type="button"
              aria-label="Đóng bảng vinh danh"
              className="absolute top-4 right-4 z-30 inline-flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-amber-100/80 backdrop-blur-md transition-all hover:border-amber-300/50 hover:bg-amber-400/20 hover:text-white"
            />
          }
        >
          <X className="size-4" />
        </DialogClose>

        {/* Nội dung chính có thể cuộn mượt trên màn hình nhỏ */}
        <div className="relative z-10 flex max-h-[88vh] flex-col gap-5 overflow-y-auto px-5 py-6 sm:px-8 sm:py-7">
          <DialogHeader className="items-center text-center gap-2.5">
            {/* Biểu tượng Cúp Vàng tỏa sáng */}
            <div className="relative mb-0.5 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="honors-aura-pulse absolute size-16 rounded-full bg-amber-400/35 blur-xl"
              />
              <div className="relative flex size-14 items-center justify-center rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.55)]">
                <Trophy className="size-7 stroke-[2.2]" />
              </div>
            </div>

            {/* Huy hiệu Hall of Fame có ánh kim quét qua */}
            <div className="honors-shimmer-track inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-amber-400/15 px-3.5 py-1 text-[11px] font-extrabold tracking-[0.14em] text-amber-200 uppercase shadow-[0_0_20px_rgba(251,191,36,0.2)]">
              <Sparkles className="size-3.5 text-amber-300" />
              <span>HALL OF FAME • VINH DANH TOP 1 {periodText.toUpperCase()}</span>
              <Sparkles className="size-3.5 text-amber-300" />
            </div>

            <DialogTitle
              className="honors-gold-text text-center text-2xl sm:text-[28px] font-black tracking-tight leading-tight drop-shadow-sm"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isSingleWinner
                ? `Chúc Mừng Quán Quân ${periodText}`
                : `Chúc Mừng Các Quán Quân ${periodText}`}
            </DialogTitle>

            <DialogDescription className="max-w-xl text-center text-xs sm:text-sm leading-relaxed text-slate-300">
              Tôn vinh thành tích xuất sắc và tinh thần bứt phá của những gương mặt dẫn đầu số lượng Job hoàn thành tại UTH-TV Media trong{' '}
              <span className="font-semibold text-amber-200">{periodText}</span>.
            </DialogDescription>
          </DialogHeader>

          {/* Dải chúc mừng riêng khi chính người đang đăng nhập là Quán quân */}
          {currentUserWins.length > 0 && (
            <div className="honors-shimmer-track flex items-center gap-3 rounded-2xl border border-amber-300/45 bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-teal-500/20 px-4 py-3 text-xs text-amber-50 shadow-[0_0_25px_-6px_rgba(251,191,36,0.35)]">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-400/25 text-amber-200">
                <Award className="size-5" />
              </div>
              <div className="leading-relaxed">
                <strong className="font-extrabold text-amber-200">
                  Xin chúc mừng {currentUser?.name}!
                </strong>{' '}
                {hasPendingOwnQuote
                  ? `Bạn đã xuất sắc lên ngôi Quán quân ${periodText}. Hãy để lại 1 câu nói dấu ấn của riêng bạn bên dưới (lưu ý: chỉ được khắc 1 lần duy nhất).`
                  : `Bạn đã xuất sắc đạt Top 1 ${periodText} và đã lưu câu nói dấu ấn vinh danh của mình.`}
              </div>
            </div>
          )}

          {/* Danh sách thẻ Quán quân */}
          <div className={`grid ${gridClass} gap-4 pt-1`}>
            {honors.map((item, idx) => {
              const style = SPEC_CARD_STYLE[item.specCode];
              const isOwnCard = currentUser?.id === item.userId;
              const canSubmitQuote = isOwnCard && !item.quote;
              const draftVal = draftQuotes[item.specCode] ?? '';
              const isSaving = submittingSpec === item.specCode;

              return (
                <div
                  key={item.specCode}
                  style={{ animationDelay: `${120 + idx * 120}ms` }}
                  className="honors-card-reveal honors-card-shell group relative rounded-2xl p-[1.5px] transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="relative flex h-full flex-col items-center justify-between overflow-hidden rounded-[14.5px] bg-gradient-to-b from-[#131e36] via-[#0e172a] to-[#09101f] p-5 text-center">
                    {/* Ánh sáng spotlight theo ban chuyên môn */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b ${style.spotlightClass}`}
                    />

                    {/* Hàng Badge: Ban chuyên môn & Vương miện TOP 1 */}
                    <div className="relative z-10 mb-4 flex w-full items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide ${style.pillClass}`}
                      >
                        {style.icon}
                        <span>{item.specLabel}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-2.5 py-1 text-[10px] font-black tracking-wider text-slate-950 uppercase shadow-[0_0_14px_rgba(251,191,36,0.5)]">
                        <Crown className="size-3 stroke-[2.5]" />
                        <span>TOP 1</span>
                      </span>
                    </div>

                    {/* Khung Avatar Quán Quân + Vòng Hào Quang Xoay + Vương Miện Nổi */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div className="relative mb-3 mt-2">
                        {/* Vương miện nổi phía trên */}
                        <div className="honors-crown-float absolute -top-5 left-1/2 z-20 -translate-x-1/2">
                          <div className="flex size-8 items-center justify-center rounded-full border border-amber-200/80 bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.75)]">
                            <Crown className="size-4 stroke-[2.4]" />
                          </div>
                        </div>

                        {/* Vòng sáng tỏa phía sau */}
                        <div
                          aria-hidden="true"
                          className={`honors-aura-pulse absolute -inset-3 rounded-full blur-xl ${style.accentGlow}`}
                        />

                        {/* Vòng hào quang vàng xoay quanh avatar */}
                        <div className="relative rounded-full p-[3px] shadow-[0_0_32px_rgba(251,191,36,0.38)]">
                          <div
                            aria-hidden="true"
                            className="honors-halo-ring absolute inset-0 rounded-full"
                          />
                          <div className="relative rounded-full bg-slate-950 p-[3px]">
                            <Avatar
                              className={isSingleWinner ? 'size-24' : 'size-20'}
                            >
                              <AvatarImage
                                src={item.avatarUrl || undefined}
                                alt={item.name}
                                className="object-cover"
                              />
                              <AvatarFallback className="bg-gradient-to-br from-amber-200 to-amber-400 text-slate-950 font-black text-lg">
                                {getInitials(item.name)}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                        </div>

                        {/* Huy hiệu #1 dưới góc avatar */}
                        <span className="absolute -bottom-1.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200/70 bg-slate-950 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-amber-300 shadow-md">
                          #1 QUÁN QUÂN
                        </span>
                      </div>

                      {/* Tên & Danh hiệu vinh danh */}
                      <h3
                        className={`mt-2.5 font-black text-white tracking-tight leading-snug m-0 ${
                          isSingleWinner ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
                        }`}
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {item.name}
                      </h3>

                      {item.honorTitle && (
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-300/95">
                          <Star className="size-2.5 fill-amber-300 text-amber-300 shrink-0" />
                          <span>{item.honorTitle}</span>
                          <Star className="size-2.5 fill-amber-300 text-amber-300 shrink-0" />
                        </div>
                      )}

                      {/* Chỉ số thành tích nổi bật */}
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold shadow-sm ${style.metricClass}`}
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>{item.completedJobs} Job hoàn thành</span>
                        </span>

                        {item.completionRate > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                            <span>Tỷ lệ {item.completionRate}%</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Khung Câu Nói Dấu Ấn (Quote Plaque) */}
                    <div className="relative z-10 mt-5 w-full border-t border-white/10 pt-4">
                      {item.quote ? (
                        <div className="relative rounded-xl border border-amber-300/25 bg-gradient-to-br from-white/[0.07] via-amber-400/[0.04] to-transparent px-3.5 py-3 text-left shadow-inner">
                          <div className="flex items-start gap-2">
                            <Quote className="mt-0.5 size-4 shrink-0 text-amber-400" />
                            <p className="m-0 break-words text-xs sm:text-[13px] italic leading-relaxed text-amber-50/95">
                              “{item.quote}”
                            </p>
                          </div>
                          {isOwnCard && (
                            <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-medium text-amber-200/65">
                              <Lock className="size-2.5" />
                              <span>Đã khắc dấu ấn (1 lần duy nhất)</span>
                            </div>
                          )}
                        </div>
                      ) : canSubmitQuote ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveQuote(item);
                          }}
                          className="flex flex-col gap-2.5 text-left"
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
                            placeholder="Nhập câu nói dấu ấn Quán quân của bạn..."
                            className="h-9 rounded-xl border-amber-300/35 bg-slate-950/75 text-xs text-white placeholder:text-slate-400 focus-visible:border-amber-300 focus-visible:ring-amber-400/30"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 text-[10px] font-medium text-amber-200/80">
                              <Lock className="size-2.5" />
                              <span>Chỉ nhập 1 lần ({draftVal.length}/200)</span>
                            </span>
                            <Button
                              type="submit"
                              size="xs"
                              loading={isSaving}
                              disabled={isSaving || !draftVal.trim()}
                              className="h-7 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 px-3 text-[11px] font-extrabold text-slate-950 shadow-sm hover:from-amber-300 hover:to-yellow-400 disabled:opacity-50"
                            >
                              <Send className="size-3" />
                              <span>Lưu dấu ấn</span>
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-3 py-2.5 text-xs italic text-slate-400">
                          Chưa có chia sẻ từ Quán quân...
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer với nút hành động tỏa sáng & ghi chú chỉ hiển thị 1 lần */}
          <DialogFooter className="flex-col items-center gap-2 border-t border-white/10 pt-4 sm:flex-col sm:justify-center">
            <Button
              type="button"
              onClick={() => onOpenChange(false)}
              className="honors-shimmer-track h-10 min-w-[200px] rounded-full border border-amber-200/60 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-6 text-sm font-extrabold text-slate-950 shadow-[0_0_28px_-4px_rgba(251,191,36,0.65)] transition-all hover:scale-[1.02] hover:from-amber-300 hover:to-yellow-400"
            >
              <Sparkles className="size-4" />
              <span>Chúc Mừng & Tiếp Tục</span>
            </Button>
            <span className="text-[11px] text-slate-400">
              Bảng vinh danh {periodText} chỉ hiển thị duy nhất 1 lần cho tài khoản của bạn.
            </span>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
