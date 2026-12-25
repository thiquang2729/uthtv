import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Toaster, toast } from '@/components/ui/toast';
import { Spinner } from '@/components/ui/spinner';
import { getVisibleNavItems } from '@/components/app-sidebar';
import { ThemeProvider } from '@/hooks/use-theme';
import { Navbar } from './views/components/Navbar';
import {
  FirstLoginWelcomeCelebration,
  hasSeenFirstLoginWelcome,
  markFirstLoginWelcomeSeen,
} from './views/components/FirstLoginWelcomeCelebration';
import { Login } from './views/pages/Login';
import { User, MatrixResponse, SystemAnnouncement } from './models/entities';
import {
  authApi,
  payrollApi,
  honorQuotesApi,
  getPreviousMonthPeriod,
  type MonthlyTopHonorsPayload,
  type HonorSpecCode,
} from './controllers';
import { useAnnouncements } from './hooks';
import { supabase, getStoredSessionToken, setStoredSessionToken, isSupabaseConfigured } from './core/supabaseClient';
import { canManageAnnouncements, canViewFeedbacks, canViewSystemAudit } from './core/permissions';
import { resolveUserDepartmentTheme } from './core/departmentTheme';

const MatrixPayroll = lazy(() =>
  import('./views/pages/MatrixPayroll').then((m) => ({ default: m.MatrixPayroll }))
);
const PersonnelDirectory = lazy(() =>
  import('./views/pages/PersonnelDirectory').then((m) => ({ default: m.PersonnelDirectory }))
);
const DailyJobs = lazy(() =>
  import('./views/pages/DailyJobs').then((m) => ({ default: m.DailyJobs }))
);
const SpecializationLeaderboardView = lazy(() =>
  import('./views/pages/SpecializationLeaderboardView').then((m) => ({
    default: m.SpecializationLeaderboardView,
  }))
);
const EquipmentManagement = lazy(() =>
  import('./views/pages/EquipmentManagement').then((m) => ({ default: m.EquipmentManagement }))
);
const PayoutRoutingView = lazy(() =>
  import('./views/pages/PayoutRoutingView').then((m) => ({ default: m.PayoutRoutingView }))
);
const JobLevelRatesView = lazy(() =>
  import('./views/pages/JobLevelRatesView').then((m) => ({ default: m.JobLevelRatesView }))
);
const EmployeePortal = lazy(() =>
  import('./views/pages/EmployeePortal').then((m) => ({ default: m.EmployeePortal }))
);
const AuditLogView = lazy(() =>
  import('./views/pages/AuditLogView').then((m) => ({ default: m.AuditLogView }))
);
const SystemAuditView = lazy(() =>
  import('./views/pages/SystemAuditView').then((m) => ({ default: m.SystemAuditView }))
);
const FeedbackManagementView = lazy(() =>
  import('./views/pages/FeedbackManagementView').then((m) => ({
    default: m.FeedbackManagementView,
  }))
);
const AnnouncementManagementView = lazy(() =>
  import('./views/pages/AnnouncementManagementView').then((m) => ({
    default: m.AnnouncementManagementView,
  }))
);
const AnnouncementPopupDialog = lazy(() =>
  import('./views/components/AnnouncementPopupDialog').then((m) => ({
    default: m.AnnouncementPopupDialog,
  }))
);
const UserGuideView = lazy(() =>
  import('./views/pages/UserGuideView').then((m) => ({ default: m.UserGuideView }))
);
const FirstLoginOnboardingDialog = lazy(() =>
  import('./views/components/FirstLoginOnboardingDialog').then((m) => ({
    default: m.FirstLoginOnboardingDialog,
  }))
);
const MonthlyTopHonorsDialog = lazy(() =>
  import('./views/components/MonthlyTopHonorsDialog').then((m) => ({
    default: m.MonthlyTopHonorsDialog,
  }))
);
const ResetPasswordDialog = lazy(() =>
  import('./views/components/ResetPasswordDialog').then((m) => ({
    default: m.ResetPasswordDialog,
  }))
);

const TabLoadingFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
    <div className="flex size-11 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
      <Spinner className="size-5 text-primary" />
    </div>
    <div className="text-center">
      <p className="text-xs font-semibold text-foreground m-0">Đang tải không gian làm việc...</p>
      <p className="text-[11px] text-muted-foreground mt-0.5 m-0">UTH-TV Media Ops Studio</p>
    </div>
  </div>
);

const seenTopHonorsMemory = new Set<string>();

function getTopHonorsSeenKey(userId: string, month: number, year: number): string {
  return `uth_top_honors_seen_v5_${userId}_${year}_${String(month).padStart(2, '0')}`;
}

function hasSeenTopHonors(userId: string, month: number, year: number): boolean {
  const key = getTopHonorsSeenKey(userId, month, year);
  if (seenTopHonorsMemory.has(key)) return true;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markTopHonorsSeen(userId: string, month: number, year: number): void {
  const key = getTopHonorsSeenKey(userId, month, year);
  seenTopHonorsMemory.add(key);
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('jobs');
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [matrixData, setMatrixData] = useState<MatrixResponse | null>(null);
  const [loadingMatrix, setLoadingMatrix] = useState<boolean>(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [error, setError] = useState<string | null>(null);
  const [supersededSessionInfo, setSupersededSessionInfo] = useState<{
    open: boolean;
    deviceInfo: string;
    loginTime: string;
  } | null>(null);
  const [monthlyHonors, setMonthlyHonors] = useState<MonthlyTopHonorsPayload | null>(null);
  const [topHonorsModalOpen, setTopHonorsModalOpen] = useState<boolean>(false);
  const [welcomeDismissedUserId, setWelcomeDismissedUserId] = useState<string | null>(null);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState<boolean>(false);
  const [autoAnnouncementQueue, setAutoAnnouncementQueue] = useState<SystemAnnouncement[]>([]);
  const [autoAnnouncementOpen, setAutoAnnouncementOpen] = useState<boolean>(false);
  const dismissedAnnouncementIdsRef = useRef<Set<string>>(new Set());
  const sessionCheckRef = useRef<number | null>(null);
  const currentUserRef = useRef<User | null>(null);
  const matrixRequestIdRef = useRef<number>(0);
  const usersFetchPromiseRef = useRef<Promise<User[]> | null>(null);

  const isRecoveryUrl = () => {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    return (
      hash.includes('type=recovery') ||
      hash.includes('recovery_token') ||
      search.includes('type=recovery')
    );
  };

  const clearRecoveryUrlParams = () => {
    const url = new URL(window.location.href);
    url.hash = '';
    url.searchParams.delete('type');
    url.searchParams.delete('recovery_token');
    const nextSearch = url.searchParams.toString();
    window.history.replaceState(null, '', url.pathname + (nextSearch ? `?${nextSearch}` : ''));
  };

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;
    const safetyTimeout = setTimeout(() => {
      if (isMounted) {
        setIsLoadingAuth(false);
      }
    }, 6000);

    const initAuth = async () => {
      try {
        if (!isSupabaseConfigured) {
          setError('Hệ thống chưa nhận được biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY. Hãy cấu hình trong Vercel Settings -> Environment Variables.');
          return;
        }

        localStorage.removeItem('uth_saved_password');

        // Nếu đang ở luồng đặt lại mật khẩu từ link email, không chạy restoreSession để tránh phá phiên recovery
        if (isRecoveryUrl()) {
          if (isMounted) {
            setIsResetPasswordModalOpen(true);
            setIsAuthenticated(false);
            setCurrentUser(null);
          }
          return;
        }

        const restoredUser = await authApi.restoreSession();

        if (isMounted && restoredUser) {
          setCurrentUser(restoredUser);
          setIsAuthenticated(true);
          localStorage.setItem('uth_current_user', JSON.stringify(restoredUser));
          const allowedTabs = getVisibleNavItems(restoredUser.role).map((i) => i.key);
          setActiveTab((prev) =>
            allowedTabs.includes(prev) ? prev : restoredUser.role === 'EMPLOYEE' ? 'portal' : 'jobs'
          );
        } else if (isMounted) {
          localStorage.removeItem('uth_current_user');
          localStorage.removeItem('uth_access_token');
        }
      } catch (error: any) {
        if (isMounted) {
          setError(error?.message || 'Không thể kết nối Supabase');
          toast.error('Không thể kết nối Supabase! Kiểm tra cấu hình môi trường');
        }
      } finally {
        if (isMounted) {
          setIsLoadingAuth(false);
          clearTimeout(safetyTimeout);
        }
      }
    };

    initAuth();
    return () => {
      isMounted = false;
      clearTimeout(safetyTimeout);
    };
  }, []);

  useEffect(() => {
    // Tự động bắt sự kiện và tham số URL khi người dùng bấm vào link khôi phục mật khẩu từ email
    if (isRecoveryUrl()) {
      setIsResetPasswordModalOpen(true);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsResetPasswordModalOpen(true);
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const startModalDrag = (clientX: number, clientY: number, target: HTMLElement | null, preventDefault: () => void) => {
      if (!target) return;
      if (target.closest('[data-slot="dialog-close"], button, input, textarea, a, [data-slot="select-trigger"]')) {
        return;
      }

      const headerEl = target.closest('[data-slot="dialog-header"], [data-slot="alert-dialog-header"]') as HTMLElement | null;
      if (!headerEl) return;

      const modalEl = headerEl.closest('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]') as HTMLElement | null;
      if (!modalEl) return;

      preventDefault();

      const startX = clientX;
      const startY = clientY;
      const initialX = parseFloat(modalEl.dataset.dragX || '0') || 0;
      const initialY = parseFloat(modalEl.dataset.dragY || '0') || 0;

      modalEl.classList.add('uth-modal-dragging');

      const updatePosition = (moveX: number, moveY: number) => {
        const dx = moveX - startX;
        const dy = moveY - startY;
        const maxOffsetX = Math.max(window.innerWidth * 0.45, 120);
        const maxOffsetY = Math.max(window.innerHeight * 0.45, 120);
        const nextX = Math.min(Math.max(initialX + dx, -maxOffsetX), maxOffsetX);
        const nextY = Math.min(Math.max(initialY + dy, -maxOffsetY), maxOffsetY);

        modalEl.dataset.dragX = String(nextX);
        modalEl.dataset.dragY = String(nextY);
        modalEl.style.transform = `translate3d(calc(-50% + ${nextX}px), calc(-50% + ${nextY}px), 0)`;
      };

      const handleMouseMove = (moveEvent: MouseEvent) => {
        updatePosition(moveEvent.clientX, moveEvent.clientY);
      };

      const handleTouchMove = (touchEvent: TouchEvent) => {
        if (touchEvent.touches.length > 0) {
          updatePosition(touchEvent.touches[0].clientX, touchEvent.touches[0].clientY);
        }
      };

      const cleanup = () => {
        modalEl.classList.remove('uth-modal-dragging');
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', cleanup);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', cleanup);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', cleanup);
      window.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('touchend', cleanup);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      startModalDrag(e.clientX, e.clientY, e.target as HTMLElement | null, () => e.preventDefault());
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startModalDrag(e.touches[0].clientX, e.touches[0].clientY, e.target as HTMLElement | null, () => {});
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('touchstart', handleTouchStart);
    };
  }, []);

  const loadUsers = async (): Promise<User[]> => {
    if (usersFetchPromiseRef.current) {
      return usersFetchPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const userList = await authApi.getUsers();
        setUsers(userList);

        const activeCurrent = currentUserRef.current;
        if (activeCurrent) {
          const updatedCurrentUser = userList.find((u) => u.id === activeCurrent.id);
          if (updatedCurrentUser) {
            setCurrentUser(updatedCurrentUser);
            localStorage.setItem('uth_current_user', JSON.stringify(updatedCurrentUser));
          }
        }
        return userList;
      } catch {
        toast.error('Không thể kết nối đến máy chủ API!');
        return [];
      } finally {
        usersFetchPromiseRef.current = null;
      }
    })();

    usersFetchPromiseRef.current = promise;
    return promise;
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('uth_current_user', JSON.stringify(user));

    const allowedTabs = getVisibleNavItems(user.role).map((i) => i.key);
    setActiveTab(user.role === 'EMPLOYEE' ? 'portal' : allowedTabs.includes(activeTab) ? activeTab : 'jobs');
  };

  useEffect(() => {
    if (!currentUser?.role) return;
    const allowedTabs = getVisibleNavItems(currentUser.role).map((i) => i.key);
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(currentUser.role === 'EMPLOYEE' ? 'portal' : 'jobs');
    }
  }, [currentUser?.role, activeTab]);

  const handleLogout = async () => {
    if (sessionCheckRef.current) {
      clearInterval(sessionCheckRef.current);
      sessionCheckRef.current = null;
    }

    const sessionToken = getStoredSessionToken() || localStorage.getItem('uth_access_token');
    try {
      if (sessionToken) {
        await authApi.deleteSession(sessionToken);
      } else {
        setStoredSessionToken(null);
        await supabase.auth.signOut().catch(() => {});
      }
    } catch {
      setStoredSessionToken(null);
      await supabase.auth.signOut().catch(() => {});
    }

    setUsers([]);
    setMatrixData(null);
    setMonthlyHonors(null);
    setTopHonorsModalOpen(false);
    setActiveTab('jobs');
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('uth_current_user');
    localStorage.removeItem('uth_access_token');
    localStorage.removeItem('uth_remember_me');
    toast.info('Đã đăng xuất!');
  };

  const startSessionCheck = () => {
    if (sessionCheckRef.current) {
      clearInterval(sessionCheckRef.current);
    }

    sessionCheckRef.current = window.setInterval(async () => {
      try {
        const sessionToken = getStoredSessionToken() || localStorage.getItem('uth_access_token');
        let user = currentUserRef.current;
        if (!user) {
          const rawUser = localStorage.getItem('uth_current_user');
          user = rawUser ? JSON.parse(rawUser) : null;
        }

        if (sessionToken && user) {
          const check = await authApi.checkSessionStatus(user.id, sessionToken);

          if (check.status === 'SUPERSEDED') {
            if (sessionCheckRef.current) {
              clearInterval(sessionCheckRef.current);
              sessionCheckRef.current = null;
            }
            setSupersededSessionInfo({
              open: true,
              deviceInfo: check.deviceInfo || 'Thiết bị khác',
              loginTime:
                new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
                ' ' +
                new Date().toLocaleDateString('vi-VN'),
            });
            setStoredSessionToken(null);
            localStorage.removeItem('uth_current_user');
            localStorage.removeItem('uth_access_token');
            localStorage.removeItem('uth_remember_me');
            await supabase.auth.signOut().catch(() => {});
          } else if (check.status === 'LOCKED') {
            if (sessionCheckRef.current) {
              clearInterval(sessionCheckRef.current);
              sessionCheckRef.current = null;
            }
            setStoredSessionToken(null);
            localStorage.removeItem('uth_current_user');
            localStorage.removeItem('uth_access_token');
            localStorage.removeItem('uth_remember_me');
            await supabase.auth.signOut().catch(() => {});
            setUsers([]);
            setMatrixData(null);
            setIsAuthenticated(false);
            setCurrentUser(null);
            toast.error('Tài khoản của bạn đã bị khóa bởi Ban Quản Lý!');
          } else if (check.status === 'ACTIVE') {
            await authApi.updateSessionActivity(sessionToken);
          }
        }
      } catch (error) {
        console.error('Session check error:', error);
      }
    }, 30000);
  };

  useEffect(() => {
    if (isAuthenticated && currentUser) {
      startSessionCheck();
    }

    return () => {
      if (sessionCheckRef.current) {
        clearInterval(sessionCheckRef.current);
        sessionCheckRef.current = null;
      }
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;

    const channelName = `uth_session_${currentUser.id}`;

    const existing = supabase.getChannels().find(
      (ch) => ch.topic === `realtime:${channelName}` || ch.topic === channelName
    );
    if (existing) {
      supabase.removeChannel(existing);
    }

    const channel = supabase.channel(channelName);

    const handleKick = (deviceInfo: string, loginTime: string) => {
      if (sessionCheckRef.current) {
        clearInterval(sessionCheckRef.current);
        sessionCheckRef.current = null;
      }

      setSupersededSessionInfo({
        open: true,
        deviceInfo: deviceInfo || 'Thiết bị khác',
        loginTime:
          loginTime ||
          new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
            ' ' +
            new Date().toLocaleDateString('vi-VN'),
      });

      setStoredSessionToken(null);
      localStorage.removeItem('uth_current_user');
      localStorage.removeItem('uth_access_token');
      localStorage.removeItem('uth_remember_me');
      supabase.auth.signOut().catch(() => {});
    };

    channel.on('broadcast', { event: 'CONCURRENT_LOGIN_KICK' }, async (msg) => {
      const data = msg?.payload;
      const liveToken = getStoredSessionToken() || localStorage.getItem('uth_access_token');
      if (data?.newSessionToken && liveToken && data.newSessionToken !== liveToken) {
        // Xác minh lại trực tiếp với DB trước khi kick để chống giả mạo broadcast / kick nhầm tab cùng máy
        const check = await authApi.checkSessionStatus(currentUser.id, liveToken);
        if (check.status === 'SUPERSEDED') {
          handleKick(data.deviceInfo || check.deviceInfo || 'Thiết bị khác', data.loginTime);
        } else if (check.status === 'LOCKED') {
          setStoredSessionToken(null);
          localStorage.removeItem('uth_current_user');
          localStorage.removeItem('uth_access_token');
          localStorage.removeItem('uth_remember_me');
          await supabase.auth.signOut().catch(() => {});
          setUsers([]);
          setMatrixData(null);
          setIsAuthenticated(false);
          setCurrentUser(null);
          toast.error('Tài khoản của bạn đã bị khóa bởi Ban Quản Lý!');
        }
      }
    });

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, currentUser?.id]);

  const loadMatrix = async (m: number = selectedMonth, y: number = selectedYear) => {
    const reqId = ++matrixRequestIdRef.current;
    setLoadingMatrix(true);
    try {
      const data = await payrollApi.getMatrix(m, y);
      if (reqId === matrixRequestIdRef.current) {
        setMatrixData(data);
      }
    } catch {
      if (reqId !== matrixRequestIdRef.current) return;
      toast.error('Không thể tải bảng tổng hợp ma trận kỳ lương!');
      const lastDay = new Date(y, m, 0).getDate();
      const days = Array.from({ length: lastDay }, (_, i) => i + 1);
      setMatrixData({
        period: {
          id: `${y}-${String(m).padStart(2, '0')}`,
          month: m,
          year: y,
          title: `Kỳ Lương Tháng ${String(m).padStart(2, '0')}/${y}`,
          status: 'DRAFT',
          isLocked: false,
          isActive: true,
        },
        month: m,
        year: y,
        daysInMonth: lastDay,
        days,
        rows: [],
        payoutRoutings: [],
        jobs: [],
        summary: {
          totalFixedSalary: 0,
          totalVariableSalary: 0,
          totalDirectSalary: 0,
          grandTotal: 0,
          totalMembers: 0,
          totalActiveJobs: 0,
        },
      });
    } finally {
      if (reqId === matrixRequestIdRef.current) {
        setLoadingMatrix(false);
      }
    }
  };

  useEffect(() => {
    if (
      isAuthenticated &&
      currentUser?.role !== 'EMPLOYEE' &&
      (activeTab === 'matrix' || activeTab === 'payout')
    ) {
      loadMatrix(selectedMonth, selectedYear);
    }
  }, [isAuthenticated, currentUser?.role, activeTab, selectedMonth, selectedYear]);

  useEffect(() => {
    if (isAuthenticated) {
      loadUsers();
    }
  }, [isAuthenticated]);

  // Tự động tải và bật bảng chúc mừng Top 1 tháng trước (chỉ hiển thị duy nhất 1 lần cho mỗi tài khoản / kỳ)
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.id) return;

    const { month: prevMonth, year: prevYear } = getPreviousMonthPeriod();
    if (hasSeenTopHonors(currentUser.id, prevMonth, prevYear)) {
      return;
    }

    let cancelled = false;
    const loadTopHonors = async () => {
      try {
        // Tái sử dụng chung 1 lượt tải danh sách nhân sự (tránh gọi trùng GET /users khi vừa đăng nhập)
        const fetchedUsers = users.length > 0 ? users : await loadUsers().catch(() => []);
        const payload = await honorQuotesApi.getPreviousMonthTopHonors(fetchedUsers);
        if (
          !cancelled &&
          payload.honors.length > 0 &&
          !hasSeenTopHonors(currentUser.id, payload.month, payload.year)
        ) {
          setMonthlyHonors(payload);
          setTopHonorsModalOpen(true);
        }
      } catch (err) {
        console.warn('Không thể tải bảng vinh danh Top 1 tháng trước:', err);
      }
    };

    void loadTopHonors();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, currentUser?.id]);

  const handleTopHonorsOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && currentUser?.id && monthlyHonors) {
      markTopHonorsSeen(currentUser.id, monthlyHonors.month, monthlyHonors.year);
    }
    setTopHonorsModalOpen(nextOpen);
  };

  const handleHonorQuoteSaved = (
    specCode: HonorSpecCode,
    quote: string,
    createdAt: string
  ) => {
    setMonthlyHonors((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        honors: prev.honors.map((item) =>
          item.specCode === specCode
            ? { ...item, quote, quoteSubmittedAt: createdAt }
            : item
        ),
      };
    });
  };

  const handlePeriodChange = (m: number, y: number) => {
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const {
    popupAnnouncements,
    hasLoaded: announcementsLoaded,
    markAsRead: markAnnouncementAsRead,
  } = useAnnouncements(isAuthenticated ? currentUser : null);

  useEffect(() => {
    dismissedAnnouncementIdsRef.current.clear();
    setAutoAnnouncementQueue([]);
    setAutoAnnouncementOpen(false);
  }, [currentUser?.id]);

  // 1. Hiệu ứng chào mừng lần đầu đăng nhập (kiểm tra đồng bộ ngay frame đầu, tránh lóe bảng khác trước)
  const showFirstLoginWelcome = Boolean(
    isAuthenticated &&
      currentUser?.id &&
      !supersededSessionInfo?.open &&
      welcomeDismissedUserId !== currentUser.id &&
      !hasSeenFirstLoginWelcome(currentUser.id)
  );

  const pendingPopupAnnouncements = popupAnnouncements.filter(
    (item) => !dismissedAnnouncementIdsRef.current.has(item.id)
  );

  // 2. Tự động bật popup thông báo mới / cập nhật ứng dụng 1 lần duy nhất sau khi hiệu ứng chào mừng xong
  useEffect(() => {
    if (
      !isAuthenticated ||
      !currentUser?.id ||
      showFirstLoginWelcome ||
      supersededSessionInfo?.open ||
      autoAnnouncementOpen
    ) {
      return;
    }

    if (pendingPopupAnnouncements.length > 0) {
      setAutoAnnouncementQueue(pendingPopupAnnouncements);
      setAutoAnnouncementOpen(true);
    }
  }, [
    isAuthenticated,
    currentUser?.id,
    showFirstLoginWelcome,
    supersededSessionInfo?.open,
    autoAnnouncementOpen,
    popupAnnouncements,
  ]);

  // 3. Bảng vinh danh Top 1 tháng trước (nếu có) hiện sau hiệu ứng chào mừng & thông báo
  const isTopHonorsDialogVisible = Boolean(
    isAuthenticated &&
      currentUser?.id &&
      monthlyHonors &&
      monthlyHonors.honors.length > 0 &&
      topHonorsModalOpen &&
      !showFirstLoginWelcome &&
      !autoAnnouncementOpen &&
      pendingPopupAnnouncements.length === 0
  );

  // 4. Bảng bắt buộc nhập thông tin lần đầu hiện ra SAU CÙNG (sau hiệu ứng, thông báo và vinh danh)
  const mustShowOnboarding = Boolean(
    isAuthenticated &&
      currentUser?.role === 'EMPLOYEE' &&
      currentUser?.mustCompleteOnboarding &&
      !supersededSessionInfo?.open &&
      !showFirstLoginWelcome &&
      announcementsLoaded &&
      !autoAnnouncementOpen &&
      pendingPopupAnnouncements.length === 0 &&
      !isTopHonorsDialogVisible
  );

  // Ghi nhận ngay khi bảng vinh danh thực sự xuất hiện để đảm bảo chỉ hiển thị 1 lần duy nhất
  useEffect(() => {
    if (isTopHonorsDialogVisible && currentUser?.id && monthlyHonors) {
      markTopHonorsSeen(currentUser.id, monthlyHonors.month, monthlyHonors.year);
    }
  }, [isTopHonorsDialogVisible, currentUser?.id, monthlyHonors]);

  const activeDepartmentTheme = resolveUserDepartmentTheme(
    currentUser?.role,
    currentUser?.department
  );

  return (
    <ThemeProvider
      active={isAuthenticated && !error}
      departmentTheme={activeDepartmentTheme}
    >
      <Toaster />

      {error ? (
        <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] p-4">
          <div className="atrium-card p-8 max-w-md w-full">
            <h1 className="font-editorial-title text-2xl text-[#eb4d38] mb-3">Lỗi Kết Nối</h1>
            <p className="text-zinc-700 mb-4 text-sm">{error}</p>
            <p className="text-xs text-zinc-500 mb-3">
              Cấu hình 2 biến môi trường trên Vercel (hoặc file <code className="bg-zinc-100 px-2 py-1 rounded">client/.env.local</code>):
            </p>
            <pre className="bg-zinc-100 p-3 rounded-xl text-xs overflow-auto border border-zinc-200">
              VITE_SUPABASE_URL=https://your-project.supabase.co{'\n'}
              VITE_SUPABASE_ANON_KEY=your-anon-key-here
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full bg-[#007a73] text-white font-semibold py-2.5 rounded-xl hover:bg-[#005f5a] transition-colors cursor-pointer border-0"
            >
              Thử Lại
            </button>
          </div>
        </div>
      ) : !isAuthenticated ? (
        isLoadingAuth ? (
          <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f1f5f9]">
            <Spinner className="size-9 text-[#007a73]" />
            <span className="text-xs font-semibold text-[#475569]">Đang tải hệ thống...</span>
          </div>
        ) : (
          <Login onLoginSuccess={handleLoginSuccess} availableUsers={users} />
        )
      ) : (
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          currentUser={currentUser}
          onLogout={handleLogout}
        >
          <Suspense fallback={<TabLoadingFallback />}>
            {activeTab === 'matrix' && currentUser?.role !== 'EMPLOYEE' && (
              <MatrixPayroll
                data={matrixData}
                loading={loadingMatrix}
                currentUser={currentUser}
                onRefresh={() => loadMatrix(selectedMonth, selectedYear)}
                onSelectPeriod={handlePeriodChange}
              />
            )}

            {activeTab === 'personnel' && (
              <PersonnelDirectory
                users={users}
                matrixData={matrixData}
                onRefresh={() => {
                  if (matrixData) {
                    setMatrixData(null);
                  }
                  loadUsers();
                }}
                currentUser={currentUser}
              />
            )}

            {activeTab === 'jobs' && (
              <DailyJobs
                currentUser={currentUser}
                users={users}
                onDataChanged={() => {
                  if (matrixData) {
                    setMatrixData(null);
                  }
                }}
              />
            )}

            {activeTab === 'leaderboard' && (
              <SpecializationLeaderboardView
                currentUser={currentUser}
                users={users}
              />
            )}

            {activeTab === 'devices' && (
              <EquipmentManagement
                currentUser={currentUser}
                users={users}
              />
            )}

            {activeTab === 'payout' && currentUser?.role !== 'EMPLOYEE' && (
              <PayoutRoutingView
                data={matrixData}
                loading={loadingMatrix}
                users={users}
                currentUser={currentUser}
                onRefresh={() => loadMatrix(selectedMonth, selectedYear)}
              />
            )}

            {activeTab === 'job-rates' && currentUser?.role !== 'EMPLOYEE' && (
              <JobLevelRatesView currentUser={currentUser} />
            )}

            {activeTab === 'portal' && (
              <EmployeePortal
                currentUser={currentUser}
                matrixData={matrixData}
                onRefresh={() => {
                  if (matrixData) {
                    setMatrixData(null);
                  }
                  loadUsers();
                }}
              />
            )}

            {activeTab === 'guide' && (
              <UserGuideView
                currentUser={currentUser}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'audit' && currentUser?.role === 'SUPER_ADMIN' && (
              <AuditLogView />
            )}

            {activeTab === 'system-audit' && canViewSystemAudit(currentUser?.role) && (
              <SystemAuditView />
            )}

            {activeTab === 'announcements' && canManageAnnouncements(currentUser?.role) && (
              <AnnouncementManagementView currentUser={currentUser} />
            )}

            {activeTab === 'feedback-manage' && canViewFeedbacks(currentUser?.role) && (
              <FeedbackManagementView currentUser={currentUser} />
            )}
          </Suspense>
        </Navbar>
      )}

      {showFirstLoginWelcome && currentUser && (
        <FirstLoginWelcomeCelebration
          open={showFirstLoginWelcome}
          currentUser={currentUser}
          onContinue={() => {
            markFirstLoginWelcomeSeen(currentUser.id);
            setWelcomeDismissedUserId(currentUser.id);
          }}
        />
      )}

      {isAuthenticated && currentUser && mustShowOnboarding && (
        <Suspense fallback={null}>
          <FirstLoginOnboardingDialog
            open={mustShowOnboarding}
            currentUser={currentUser}
            onCompleted={(updatedUser) => {
              setCurrentUser(updatedUser);
              localStorage.setItem('uth_current_user', JSON.stringify(updatedUser));
              setUsers((prev) =>
                prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
              );
              void loadUsers();
            }}
            onLogout={handleLogout}
          />
        </Suspense>
      )}

      {isAuthenticated && currentUser && autoAnnouncementOpen && autoAnnouncementQueue.length > 0 && (
        <Suspense fallback={null}>
          <AnnouncementPopupDialog
            open={autoAnnouncementOpen}
            announcements={autoAnnouncementQueue}
            mode="auto"
            onMarkRead={(announcementId) => {
              dismissedAnnouncementIdsRef.current.add(announcementId);
              void markAnnouncementAsRead(announcementId);
            }}
            onClose={() => {
              for (const item of autoAnnouncementQueue) {
                dismissedAnnouncementIdsRef.current.add(item.id);
              }
              setAutoAnnouncementOpen(false);
              setAutoAnnouncementQueue([]);
            }}
          />
        </Suspense>
      )}

      {isAuthenticated && monthlyHonors && monthlyHonors.honors.length > 0 && isTopHonorsDialogVisible && (
        <Suspense fallback={null}>
          <MonthlyTopHonorsDialog
            open={isTopHonorsDialogVisible}
            onOpenChange={handleTopHonorsOpenChange}
            month={monthlyHonors.month}
            year={monthlyHonors.year}
            honors={monthlyHonors.honors}
            currentUser={currentUser}
            onQuoteSaved={handleHonorQuoteSaved}
          />
        </Suspense>
      )}

      <Dialog
        open={Boolean(supersededSessionInfo?.open)}
        disablePointerDismissal
        onOpenChange={(_open, eventDetails) => {
          if (
            eventDetails.reason === 'escape-key' ||
            eventDetails.reason === 'outside-press'
          ) {
            eventDetails.cancel();
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[480px] rounded-xl border border-[#cbd5e1] bg-white p-6 text-[#0f172a]"
        >
          <div className="text-center">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 border border-solid border-amber-200 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
              <ShieldAlert className="size-8 text-amber-600" />
            </div>

            <DialogTitle className="text-lg font-bold text-slate-900 mb-2 text-center">
              Phiên Đăng Nhập Đã Bị Thay Thế
            </DialogTitle>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-900 text-xs font-semibold rounded-full mb-3">
              <span>Single Session / Concurrent Restriction (SRS 2.4)</span>
            </div>

            <div className="text-slate-600 text-xs leading-relaxed mb-4 text-left bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
              <p className="text-slate-700">
                Tài khoản của bạn vừa được đăng nhập thành công từ một thiết bị khác:
              </p>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                <div><strong>Thiết bị mới:</strong> {supersededSessionInfo?.deviceInfo || 'Thiết bị khác'}</div>
                <div><strong>Thời gian:</strong> {supersededSessionInfo?.loginTime || 'Vừa xong'}</div>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                * Theo tiêu chuẩn bảo mật hệ thống UTH-TV Media, mỗi tài khoản chỉ được duy trì <strong>1 phiên làm việc duy nhất</strong> tại một thời điểm để chống gian lận chấm công và bảo vệ tài sản media. Phiên trên thiết bị này đã được thu hồi an toàn.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSupersededSessionInfo(null);
                setIsAuthenticated(false);
                setCurrentUser(null);
                setUsers([]);
                setMatrixData(null);
              }}
              className="w-full bg-[#007a73] hover:bg-[#005f5a] text-white font-bold py-2.5 px-4 rounded-xl transition-colors cursor-pointer border-0 shadow-sm"
            >
              Tôi Đã Hiểu - Đăng Nhập Lại
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {isResetPasswordModalOpen && (
        <Suspense fallback={null}>
          <ResetPasswordDialog
            open={isResetPasswordModalOpen}
            onOpenChange={(nextOpen) => {
              setIsResetPasswordModalOpen(nextOpen);
              if (!nextOpen) {
                clearRecoveryUrlParams();
                if (!isAuthenticated) {
                  supabase.auth.signOut().catch(() => {});
                  setStoredSessionToken(null);
                }
              }
            }}
            onSuccess={() => {
              setIsResetPasswordModalOpen(false);
              clearRecoveryUrlParams();
              if (sessionCheckRef.current) {
                clearInterval(sessionCheckRef.current);
                sessionCheckRef.current = null;
              }
              setUsers([]);
              setMatrixData(null);
              setIsAuthenticated(false);
              setCurrentUser(null);
              localStorage.removeItem('uth_current_user');
              localStorage.removeItem('uth_access_token');
            }}
          />
        </Suspense>
      )}
    </ThemeProvider>
  );
};

export default App;
