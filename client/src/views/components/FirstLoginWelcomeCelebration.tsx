import { StoredImage } from '@/components/ui/stored-image';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ArrowRight, PartyPopper, Sparkles } from 'lucide-react';
import type { User } from '../../models/entities';
import {
  getDepartmentBrandMeta,
  resolveUserDepartmentTheme,
  type DepartmentThemeKey,
} from '../../core/departmentTheme';
import './FirstLoginWelcomeCelebration.css';

const seenWelcomeMemory = new Set<string>();

export function getFirstLoginWelcomeSeenKey(userId: string): string {
  return `uth_first_login_welcome_seen_v1_${userId}`;
}

export function hasSeenFirstLoginWelcome(userId: string): boolean {
  if (!userId) return true;
  const key = getFirstLoginWelcomeSeenKey(userId);
  if (seenWelcomeMemory.has(key)) return true;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function markFirstLoginWelcomeSeen(userId: string): void {
  if (!userId) return;
  const key = getFirstLoginWelcomeSeenKey(userId);
  seenWelcomeMemory.add(key);
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

interface ThemePalette {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  soft: string;
  border: string;
  glow: string;
  confettiColors: string[];
}

const APP_THEME_PALETTES: Record<DepartmentThemeKey, ThemePalette> = {
  default: {
    primary: '#007a73',
    primaryDark: '#005e58',
    primaryLight: '#14b8a6',
    soft: '#e6f6f4',
    border: '#99ddd6',
    glow: 'rgba(0, 122, 115, 0.34)',
    confettiColors: [
      '#007a73',
      '#14b8a6',
      '#5eead4',
      '#005e58',
      '#f59e0b',
      '#fcd34d',
      '#e11d48',
      '#ffffff',
    ],
  },
  content: {
    primary: '#c86419',
    primaryDark: '#9a460e',
    primaryLight: '#f59e42',
    soft: '#fff4eb',
    border: '#f2bc8e',
    glow: 'rgba(200, 100, 25, 0.34)',
    confettiColors: [
      '#c86419',
      '#f59e42',
      '#fdba74',
      '#9a460e',
      '#f59e0b',
      '#007a73',
      '#e11d48',
      '#ffffff',
    ],
  },
  technical: {
    primary: '#1d5fa7',
    primaryDark: '#14467d',
    primaryLight: '#60a5fa',
    soft: '#eff6ff',
    border: '#93c5fd',
    glow: 'rgba(29, 95, 167, 0.34)',
    confettiColors: [
      '#1d5fa7',
      '#3b82f6',
      '#60a5fa',
      '#93c5fd',
      '#007a73',
      '#14b8a6',
      '#f59e0b',
      '#ffffff',
    ],
  },
  logistics: {
    primary: '#0d9488',
    primaryDark: '#0f766e',
    primaryLight: '#2dd4bf',
    soft: '#f0fdfa',
    border: '#5eead4',
    glow: 'rgba(13, 148, 136, 0.34)',
    confettiColors: [
      '#0d9488',
      '#14b8a6',
      '#2dd4bf',
      '#5eead4',
      '#007a73',
      '#f59e0b',
      '#fcd34d',
      '#ffffff',
    ],
  },
};

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  shape: 'rect' | 'ribbon' | 'diamond' | 'circle' | 'star';
  alpha: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function getInitials(name?: string | null): string {
  const parts = String(name || 'UT')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'UT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface FirstLoginWelcomeCelebrationProps {
  open: boolean;
  currentUser: User | null;
  onContinue: () => void;
}

export const FirstLoginWelcomeCelebration: React.FC<
  FirstLoginWelcomeCelebrationProps
> = ({ open, currentUser, onContinue }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<ConfettiParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  const themeKey = useMemo<DepartmentThemeKey>(
    () => resolveUserDepartmentTheme(currentUser?.role, currentUser?.department),
    [currentUser?.role, currentUser?.department]
  );

  const palette = APP_THEME_PALETTES[themeKey] || APP_THEME_PALETTES.default;
  const paletteRef = useRef<ThemePalette>(palette);
  paletteRef.current = palette;

  const pickColor = useCallback(() => {
    const colors = paletteRef.current.confettiColors;
    return colors[Math.floor(Math.random() * colors.length)];
  }, []);

  const spawnSideCannons = useCallback(
    (width: number, height: number, countPerSide = 95) => {
      const shapes: ConfettiParticle['shape'][] = [
        'rect',
        'rect',
        'ribbon',
        'ribbon',
        'diamond',
        'circle',
        'star',
      ];
      for (let side = 0; side < 2; side++) {
        const fromLeft = side === 0;
        const originX = fromLeft ? width * 0.04 : width * 0.96;
        const originY = height * 0.92;
        for (let i = 0; i < countPerSide; i++) {
          const spread = Math.random() * 0.84 + 0.1;
          const angle = fromLeft ? -Math.PI / 2 + spread : -Math.PI / 2 - spread;
          const speed = 10 + Math.random() * 14;
          particlesRef.current.push({
            x: originX,
            y: originY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - Math.random() * 3.5,
            size: 6 + Math.random() * 7,
            color: pickColor(),
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.28,
            tilt: Math.random() * Math.PI * 2,
            tiltSpeed: 0.09 + Math.random() * 0.14,
            swayPhase: Math.random() * Math.PI * 2,
            swaySpeed: 0.04 + Math.random() * 0.05,
            swayAmp: 0.35 + Math.random() * 0.65,
            shape: shapes[Math.floor(Math.random() * shapes.length)],
            alpha: 1,
            gravity: 0.2 + Math.random() * 0.08,
            drag: 0.985,
            life: 0,
            maxLife: 165 + Math.random() * 90,
          });
        }
      }
    },
    [pickColor]
  );

  const spawnTopConfettiShower = useCallback(
    (width: number, count = 115) => {
      const shapes: ConfettiParticle['shape'][] = [
        'rect',
        'rect',
        'ribbon',
        'ribbon',
        'diamond',
        'star',
      ];
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: Math.random() * width,
          y: -15 - Math.random() * 240,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 1.8 + Math.random() * 3.2,
          size: 6 + Math.random() * 7,
          color: pickColor(),
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.22,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 0.08 + Math.random() * 0.12,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 0.04 + Math.random() * 0.06,
          swayAmp: 0.8 + Math.random() * 1.2,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          alpha: 1,
          gravity: 0.045 + Math.random() * 0.03,
          drag: 0.992,
          life: 0,
          maxLife: 220 + Math.random() * 110,
        });
      }
    },
    [pickColor]
  );

  const spawnConfettiBurst = useCallback(
    (cx: number, cy: number, sparks = 48) => {
      const shapes: ConfettiParticle['shape'][] = ['rect', 'ribbon', 'star', 'circle'];
      for (let i = 0; i < sparks; i++) {
        const angle = (Math.PI * 2 * i) / sparks + (Math.random() - 0.5) * 0.2;
        const speed = 3 + Math.random() * 7.5;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 4.5 + Math.random() * 5.5,
          color: pickColor(),
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.3,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.12,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 0.05,
          swayAmp: 0.4,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          alpha: 1,
          gravity: 0.12,
          drag: 0.965,
          life: 0,
          maxLife: 90 + Math.random() * 50,
        });
      }
    },
    [pickColor]
  );

  useEffect(() => {
    if (!open || !currentUser) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (cardRef.current) {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          cardRef.current,
          { opacity: 0, y: 26, scale: 0.9 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: prefersReducedMotion ? 0.2 : 0.68,
            ease: prefersReducedMotion ? 'power2.out' : 'back.out(1.4)',
          }
        );
        gsap.fromTo(
          '.uth-welcome-stagger',
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: prefersReducedMotion ? 0.15 : 0.45,
            stagger: prefersReducedMotion ? 0.02 : 0.08,
            delay: prefersReducedMotion ? 0 : 0.14,
            ease: 'power2.out',
          }
        );
      }, cardRef);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onContinue();
        }
      };
      window.addEventListener('keydown', handleKeyDown);

      return () => {
        ctx.revert();
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [open, currentUser, onContinue]);

  useEffect(() => {
    if (!open || !currentUser) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    particlesRef.current = [];

    const timers: number[] = [];
    let showerInterval: number | null = null;
    if (!prefersReducedMotion) {
      spawnSideCannons(width, height, 95);
      spawnTopConfettiShower(width, 115);
      timers.push(
        window.setTimeout(() => {
          spawnConfettiBurst(width * 0.22, height * 0.22, 48);
        }, 300),
        window.setTimeout(() => {
          spawnConfettiBurst(width * 0.78, height * 0.2, 48);
        }, 620),
        window.setTimeout(() => {
          spawnSideCannons(width, height, 70);
          spawnTopConfettiShower(width, 85);
        }, 1200),
        window.setTimeout(() => {
          spawnConfettiBurst(width * 0.5, height * 0.16, 52);
          spawnTopConfettiShower(width, 70);
        }, 2400)
      );
      // Duy trì mưa pháo giấy rơi liên tục trong suốt lúc thẻ chào mừng đang mở
      showerInterval = window.setInterval(() => {
        if (particlesRef.current.length < 420) {
          spawnTopConfettiShower(width, 16);
        }
      }, 450);
    } else {
      spawnSideCannons(width, height, 24);
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life += 1;
        if (p.life >= p.maxLife || p.y > height + 40) {
          list.splice(i, 1);
          continue;
        }
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.swayPhase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.swayPhase) * p.swayAmp;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;

        const fadeRatio =
          1 - Math.max(0, (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28));
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * fadeRatio));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.scale(1, Math.cos(p.tilt));
          ctx.fillRect(-p.size * 0.65, -p.size * 0.38, p.size * 1.3, p.size * 0.76);
        } else if (p.shape === 'ribbon') {
          ctx.scale(1, Math.cos(p.tilt));
          ctx.fillRect(-p.size * 1.05, -p.size * 0.22, p.size * 2.1, p.size * 0.44);
        } else if (p.shape === 'diamond') {
          ctx.scale(1, Math.cos(p.tilt));
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.65);
          ctx.lineTo(p.size * 0.5, 0);
          ctx.lineTo(0, p.size * 0.65);
          ctx.lineTo(-p.size * 0.5, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'star') {
          drawStar(ctx, p.size * 0.72, p.size * 0.32);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafRef.current = window.requestAnimationFrame(render);
    };

    rafRef.current = window.requestAnimationFrame(render);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (showerInterval !== null) {
        window.clearInterval(showerInterval);
      }
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      particlesRef.current = [];
    };
  }, [open, currentUser, spawnConfettiBurst, spawnSideCannons, spawnTopConfettiShower]);

  if (!open || !currentUser) return null;

  const deptMeta = getDepartmentBrandMeta(currentUser.department);
  const roleLabel =
    currentUser.role === 'SUPER_ADMIN'
      ? 'Super Admin · UTH-TV Media'
      : currentUser.role === 'ADMIN'
      ? `Trưởng Ban · ${deptMeta?.label || 'Ban Quản Lý'}`
      : deptMeta?.label || 'Thành viên UTH-TV Media';

  const overlayVars = {
    '--w-primary': palette.primary,
    '--w-primary-dark': palette.primaryDark,
    '--w-primary-light': palette.primaryLight,
    '--w-soft': palette.soft,
    '--w-border': palette.border,
    '--w-glow': palette.glow,
  } as React.CSSProperties;

  return (
    <div
      className="uth-welcome-overlay"
      style={overlayVars}
      role="dialog"
      aria-modal="true"
      aria-label="Chào mừng đăng nhập lần đầu"
    >
      <div className="uth-welcome-aurora uth-welcome-aurora-1" />
      <div className="uth-welcome-aurora uth-welcome-aurora-2" />
      <div className="uth-welcome-aurora uth-welcome-aurora-3" />
      <canvas ref={canvasRef} className="uth-welcome-canvas" />

      <div ref={cardRef} className="uth-welcome-card-shell">
        <div className="uth-welcome-card">
          <div
            className="uth-welcome-stagger relative z-10 inline-flex items-center gap-1.5 rounded-full border border-solid px-3.5 py-1 text-[11px] font-extrabold tracking-wide"
            style={{
              backgroundColor: palette.soft,
              borderColor: palette.border,
              color: palette.primaryDark,
            }}
          >
            <PartyPopper className="size-3.5" style={{ color: palette.primary }} />
            <span>CHÀO MỪNG · UTH-TV MEDIA</span>
            <Sparkles className="size-3.5 text-amber-500" />
          </div>

          <div className="uth-welcome-stagger relative z-10 mt-6 mb-4 flex justify-center">
            <div className="uth-welcome-avatar-ring">
              <div className="uth-welcome-avatar-inner">
                {currentUser.avatarUrl ? (
                  <StoredImage
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{getInitials(currentUser.name)}</span>
                )}
              </div>
            </div>
          </div>

          <h2 className="uth-welcome-stagger uth-welcome-title-gradient font-editorial-title relative z-10 m-0 text-xl sm:text-2xl font-black tracking-tight leading-snug">
            {currentUser.name}
          </h2>

          <div className="uth-welcome-stagger relative z-10 mt-3 flex justify-center">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold border border-solid"
              style={{
                backgroundColor: palette.soft,
                borderColor: palette.border,
                color: palette.primaryDark,
              }}
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: palette.primary }}
              />
              <span>{roleLabel}</span>
            </span>
          </div>

          <div className="uth-welcome-stagger relative z-10 mt-6">
            <button
              type="button"
              onClick={onContinue}
              className="uth-welcome-cta w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-0 text-white font-extrabold text-xs sm:text-[13px] px-5 py-2.5 cursor-pointer"
            >
              <span>Bắt Đầu Ngay</span>
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
