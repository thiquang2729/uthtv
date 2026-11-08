import React, { useState, useEffect } from 'react';
import { ConfigProvider, message, Spin } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { Navbar } from './components/Navbar';
import { MatrixPayroll } from './components/MatrixPayroll';
import { PersonnelDirectory } from './components/PersonnelDirectory';
import { DailyJobs } from './components/DailyJobs';
import { EquipmentManagement } from './components/EquipmentManagement';
import { PayoutRoutingView } from './components/PayoutRoutingView';
import { EmployeePortal } from './components/EmployeePortal';
import { AuditLogView } from './components/AuditLogView';
import { Login } from './components/Login';
import { User, MatrixResponse } from './types';
import { authApi, payrollApi } from './services/supabaseApi';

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
  const [sessionCheckInterval, setSessionCheckInterval] = useState<number | null>(null);

  // Check for stored session on mount and load users list
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Load users list first
        const userList = await authApi.getUsers();
        setUsers(userList);

        // Check for stored session (auto-login if exists)
        const storedUser = localStorage.getItem('uth_current_user');
        const rememberMe = localStorage.getItem('uth_remember_me');
        
        if (storedUser && rememberMe === 'true') {
          try {
            const user = JSON.parse(storedUser);
            setCurrentUser(user);
            setIsAuthenticated(true);
          } catch (error) {
            // Invalid stored data, clear it
            localStorage.removeItem('uth_current_user');
            localStorage.removeItem('uth_access_token');
            localStorage.removeItem('uth_remember_me');
          }
        }
      } catch (error: any) {
        setError(error?.message || 'Không thể kết nối Supabase');
        message.error('Không thể kết nối Supabase! Kiểm tra .env.local');
      } finally {
        setIsLoadingAuth(false);
      }
    };

    initAuth();
  }, []);

  const loadUsers = async () => {
    try {
      const userList = await authApi.getUsers();
      setUsers(userList);
      
      // Update currentUser if it exists and needs refresh
      if (currentUser) {
        const updatedCurrentUser = userList.find((u) => u.id === currentUser.id);
        if (updatedCurrentUser) {
          setCurrentUser(updatedCurrentUser);
          localStorage.setItem('uth_current_user', JSON.stringify(updatedCurrentUser));
        }
      }
    } catch (error) {
      message.error('Không thể kết nối đến máy chủ API!');
    }
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('uth_current_user', JSON.stringify(user));
    message.success(`Chào mừng ${user.name}!`);
    
    // Start session checking
    startSessionCheck();
  };

  const handleLogout = () => {
    // Clear session check interval
    if (sessionCheckInterval) {
      clearInterval(sessionCheckInterval);
      setSessionCheckInterval(null);
    }
    
    // Delete session from database
    const sessionToken = localStorage.getItem('uth_access_token');
    if (sessionToken) {
      authApi.deleteSession(sessionToken).catch(console.error);
    }
    
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('uth_current_user');
    localStorage.removeItem('uth_access_token');
    localStorage.removeItem('uth_remember_me');
    message.info('Đã đăng xuất!');
  };

  // Check if session is still valid every 30 seconds
  const startSessionCheck = () => {
    if (sessionCheckInterval) {
      clearInterval(sessionCheckInterval);
    }
    
    const interval = setInterval(async () => {
      const sessionToken = localStorage.getItem('uth_access_token');
      const user = currentUser || JSON.parse(localStorage.getItem('uth_current_user') || 'null');
      
      if (sessionToken && user) {
        try {
          // Check if there's another active session
          const hasOtherSession = await authApi.checkActiveSession(user.id, sessionToken);
          
          if (hasOtherSession) {
            // Another device logged in, force logout
            message.error('Tài khoản của bạn đang được đăng nhập ở thiết bị khác! Bạn đã bị đăng xuất.');
            handleLogout();
          } else {
            // Update last activity
            await authApi.updateSessionActivity(sessionToken);
          }
        } catch (error) {
          console.error('Session check error:', error);
        }
      }
    }, 30000); // Check every 30 seconds
    
    setSessionCheckInterval(interval);
  };

  // Start session check when authenticated
  useEffect(() => {
    if (isAuthenticated && currentUser) {
      startSessionCheck();
    }
    
    return () => {
      if (sessionCheckInterval) {
        clearInterval(sessionCheckInterval);
      }
    };
  }, [isAuthenticated]); // Remove currentUser dependency to prevent re-creation

  const loadMatrix = async (m: number = selectedMonth, y: number = selectedYear) => {
    setLoadingMatrix(true);
    try {
      const data = await payrollApi.getMatrix(m, y);
      setMatrixData(data);
    } catch (error) {
      message.error('Không thể tải bảng tổng hợp ma trận kỳ lương!');
    } finally {
      setLoadingMatrix(false);
    }
  };

  // Only load matrix when user is authenticated AND tab is matrix
  useEffect(() => {
    if (isAuthenticated && activeTab === 'matrix') {
      loadMatrix(selectedMonth, selectedYear);
    }
  }, [isAuthenticated, activeTab, selectedMonth, selectedYear]);

  // Reload users when authenticated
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
          colorPrimary: '#00529b',
          colorInfo: '#00529b',
          colorSuccess: '#10b981',
          colorWarning: '#f59e0b',
          colorError: '#ef4444',
          borderRadius: 8,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        },
      }}
    >
      {/* Show error if initialization failed */}
      {error ? (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="bg-white p-8 rounded-lg shadow-lg max-w-md">
            <h1 className="text-2xl font-bold text-red-600 mb-4">⚠️ Lỗi Kết Nối</h1>
            <p className="text-slate-700 mb-4">{error}</p>
            <p className="text-sm text-slate-500 mb-4">
              Kiểm tra file <code className="bg-slate-100 px-2 py-1 rounded">client/.env.local</code> có đúng:
            </p>
            <pre className="bg-slate-100 p-3 rounded text-xs overflow-auto">
              VITE_SUPABASE_URL=your-url{'\n'}
              VITE_SUPABASE_ANON_KEY=your-key
            </pre>
            <button 
              onClick={() => window.location.reload()} 
              className="mt-4 w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
            >
              Thử Lại
            </button>
          </div>
        </div>
      ) : !isAuthenticated ? (
        isLoadingAuth ? (
          <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <Spin size="large" tip="Đang tải..." />
          </div>
        ) : (
          <Login onLoginSuccess={handleLoginSuccess} availableUsers={users} />
        )
      ) : (
        <div className="min-h-screen bg-slate-50 flex flex-col">
          {/* Navigation Bar - Full Width */}
          <Navbar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            currentUser={currentUser}
            onLogout={handleLogout}
          />

          {/* Main Content Area */}
          <main className="flex-1 w-full mx-auto px-4 sm:px-6 py-4" style={{ maxWidth: '1400px' }}>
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
                  loadUsers(); // Reload users to update currentUser
                }}
              />
            )}

            {activeTab === 'audit' && (
              <AuditLogView />
            )}
          </main>

          {/* Footer */}
          <footer className="bg-white border-t border-slate-200 py-3 text-center text-xs text-slate-500">
            <div className="w-full px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2" style={{ maxWidth: '1400px', margin: '0 auto' }}>
              <div>
                <span className="font-semibold text-slate-700">UTH-TV Media System v2.1</span> — Hệ Thống Chấm Công Theo Job & Quản Lý Thiết Bị
              </div>
              <div className="text-slate-400">
                Trường Đại Học Giao Thông Vận Tải TP.HCM • UTH Media Hub
              </div>
            </div>
          </footer>
        </div>
      )}
    </ConfigProvider>
  );
};

export default App;
