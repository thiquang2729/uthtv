import React, { useState, useEffect, useRef } from 'react';
import { ConfigProvider, message, Spin } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { Navbar } from './views/components/Navbar';
import { MatrixPayroll } from './views/pages/MatrixPayroll';
import { PersonnelDirectory } from './views/pages/PersonnelDirectory';
import { DailyJobs } from './views/pages/DailyJobs';
import { EquipmentManagement } from './views/pages/EquipmentManagement';
import { PayoutRoutingView } from './views/pages/PayoutRoutingView';
import { EmployeePortal } from './views/pages/EmployeePortal';
import { AuditLogView } from './views/pages/AuditLogView';
import { UserGuideView } from './views/pages/UserGuideView';
import { Login } from './views/pages/Login';
import { User, MatrixResponse } from './models/entities';
import { authApi, payrollApi } from './controllers';
import { getStoredSessionToken, isSupabaseConfigured } from './core/supabaseClient';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('matrix');
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [matrixData, setMatrixData] = useState<MatrixResponse | null>(null);
  const [loadingMatrix, setLoadingMatrix] = useState<boolean>(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [error, setError] = useState<string | null>(null);
  const sessionCheckRef = useRef<number | null>(null);

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (!isSupabaseConfigured) {
          setError('Hệ thống chưa nhận được biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY. Hãy cấu hình trong Vercel Settings -> Environment Variables.');
          return;
        }

        localStorage.removeItem('uth_saved_password');
        const restoredUser = await authApi.restoreSession();

        if (restoredUser) {
          setCurrentUser(restoredUser);
          setIsAuthenticated(true);
          localStorage.setItem('uth_current_user', JSON.stringify(restoredUser));
        } else {
          localStorage.removeItem('uth_current_user');
          localStorage.removeItem('uth_access_token');
        }
      } catch (error: any) {
        setError(error?.message || 'Không thể kết nối Supabase');
        message.error('Không thể kết nối Supabase! Kiểm tra cấu hình môi trường');
      } finally {
        setIsLoadingAuth(false);
      }
    };

    initAuth();
  }, []);

  useEffect(() => {
    const startModalDrag = (clientX: number, clientY: number, target: HTMLElement | null, preventDefault: () => void) => {
      if (!target) return;
      if (target.closest('.ant-modal-close, button, input, textarea, a, .ant-select')) {
        return;
      }

      const headerEl = target.closest('.ant-modal-header, .ant-modal-confirm-title') as HTMLElement | null;
      if (!headerEl) return;

      const modalEl = headerEl.closest('.ant-modal') as HTMLElement | null;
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
        modalEl.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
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

  const loadUsers = async () => {
    try {
      const userList = await authApi.getUsers();
      setUsers(userList);

      if (currentUser) {
        const updatedCurrentUser = userList.find((u) => u.id === currentUser.id);
        if (updatedCurrentUser) {
          setCurrentUser(updatedCurrentUser);
          localStorage.setItem('uth_current_user', JSON.stringify(updatedCurrentUser));
        }
      }
    } catch {
      message.error('Không thể kết nối đến máy chủ API!');
    }
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('uth_current_user', JSON.stringify(user));
    message.success(`Chào mừng ${user.name}!`);

    startSessionCheck();
  };

  const handleLogout = () => {
    if (sessionCheckRef.current) {
      clearInterval(sessionCheckRef.current);
      sessionCheckRef.current = null;
    }

    const sessionToken = getStoredSessionToken() || localStorage.getItem('uth_access_token');
    if (sessionToken) {
      authApi.deleteSession(sessionToken).catch(console.error);
    }

    setUsers([]);
    setMatrixData(null);
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('uth_current_user');
    localStorage.removeItem('uth_access_token');
    localStorage.removeItem('uth_remember_me');
    message.info('Đã đăng xuất!');
  };

  const startSessionCheck = () => {
    if (sessionCheckRef.current) {
      clearInterval(sessionCheckRef.current);
    }

    sessionCheckRef.current = window.setInterval(async () => {
      const sessionToken = getStoredSessionToken() || localStorage.getItem('uth_access_token');
      const user = currentUser || JSON.parse(localStorage.getItem('uth_current_user') || 'null');

      if (sessionToken && user) {
        try {
          const hasOtherSession = await authApi.checkActiveSession(user.id, sessionToken);

          if (hasOtherSession) {
            message.error('Tài khoản của bạn đang được đăng nhập ở thiết bị khác! Bạn đã bị đăng xuất.');
            handleLogout();
          } else {
            await authApi.updateSessionActivity(sessionToken);
          }
        } catch (error) {
          console.error('Session check error:', error);
        }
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

  const loadMatrix = async (m: number = selectedMonth, y: number = selectedYear) => {
    setLoadingMatrix(true);
    try {
      const data = await payrollApi.getMatrix(m, y);
      setMatrixData(data);
    } catch {
      message.error('Không thể tải bảng tổng hợp ma trận kỳ lương!');
    } finally {
      setLoadingMatrix(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === 'matrix') {
      loadMatrix(selectedMonth, selectedYear);
    }
  }, [isAuthenticated, activeTab, selectedMonth, selectedYear]);

  useEffect(() => {
    if (isAuthenticated) {
      loadUsers();
    }
  }, [isAuthenticated]);

  const handlePeriodChange = (m: number, y: number) => {
    setSelectedMonth(m);
    setSelectedYear(y);
    loadMatrix(m, y);
  };

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#00a299',
          colorInfo: '#00a299',
          colorSuccess: '#10b981',
          colorWarning: '#f59e0b',
          colorError: '#eb4d38',
          borderRadius: 10,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        },
      }}
    >
      {error ? (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f6f7] p-4">
          <div className="atrium-card p-8 max-w-md w-full">
            <h1 className="font-editorial-title text-2xl text-[#eb4d38] mb-3">⚠️ Lỗi Kết Nối</h1>
            <p className="text-zinc-700 mb-4 text-sm">{error}</p>
            <p className="text-xs text-zinc-500 mb-3">
              Cấu hình 2 biến môi trường trên Vercel (hoặc file <code className="bg-zinc-100 px-2 py-1 rounded">client/.env.local</code>):
            </p>
            <pre className="bg-zinc-100 p-3 rounded-xl text-xs overflow-auto border border-zinc-200">
              VITE_SUPABASE_URL=https://gyttsftsqxapggejnnel.supabase.co{'\n'}
              VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1Ni...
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
          <div className="min-h-screen flex items-center justify-center bg-[#f6f6f7]">
            <Spin size="large" tip="Đang tải..." />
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
          {activeTab === 'matrix' && (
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
                loadMatrix(selectedMonth, selectedYear);
                loadUsers();
              }}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'jobs' && (
            <DailyJobs
              currentUser={currentUser}
              users={users}
              onDataChanged={() => loadMatrix(selectedMonth, selectedYear)}
            />
          )}

          {activeTab === 'devices' && (
            <EquipmentManagement
              currentUser={currentUser}
              users={users}
            />
          )}

          {activeTab === 'payout' && (
            <PayoutRoutingView
              data={matrixData}
              currentUser={currentUser}
              onRefresh={() => loadMatrix(selectedMonth, selectedYear)}
            />
          )}

          {activeTab === 'portal' && (
            <EmployeePortal
              currentUser={currentUser}
              matrixData={matrixData}
              onRefresh={() => {
                loadMatrix(selectedMonth, selectedYear);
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
        </Navbar>
      )}
    </ConfigProvider>
  );
};

export default App;
