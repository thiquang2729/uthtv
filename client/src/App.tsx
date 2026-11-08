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

  // Check for stored session on mount and load users list
  useEffect(() => {
    const initAuth = async () => {
      try {
        console.log('🔵 [APP] Initializing auth...');
        
        // Load users list first
        console.log('🔵 [APP] Fetching users list...');
        const userList = await authApi.getUsers();
        console.log('✅ [APP] Users loaded:', userList.length, 'users');
        setUsers(userList);

        // DON'T auto-login - always show login page first
        // Clear any old session
        localStorage.removeItem('uth_current_user');
        localStorage.removeItem('uth_access_token');
        console.log('🔵 [APP] Ready for login');
      } catch (error: any) {
        console.error('❌ [APP] Failed to initialize:', error);
        setError(error?.message || 'Không thể kết nối Supabase');
        message.error('Không thể kết nối Supabase! Kiểm tra .env.local');
      } finally {
        setIsLoadingAuth(false);
        console.log('✅ [APP] Auth initialization complete');
      }
    };

    initAuth();
  }, []);

  const loadUsers = async () => {
    try {
      console.log('🔵 [APP] Reloading users...');
      const userList = await authApi.getUsers();
      setUsers(userList);
      console.log('✅ [APP] Users reloaded:', userList.length);
      
      // Update currentUser if it exists and needs refresh
      if (currentUser) {
        const updatedCurrentUser = userList.find((u) => u.id === currentUser.id);
        if (updatedCurrentUser) {
          setCurrentUser(updatedCurrentUser);
          localStorage.setItem('uth_current_user', JSON.stringify(updatedCurrentUser));
          console.log('✅ [APP] Current user refreshed');
        }
      }
    } catch (error) {
      console.error('❌ [APP] Failed to reload users:', error);
      message.error('Không thể kết nối đến máy chủ API!');
    }
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('uth_current_user', JSON.stringify(user));
    message.success(`Chào mừng ${user.name}!`);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('uth_current_user');
    localStorage.removeItem('uth_access_token');
    message.info('Đã đăng xuất!');
  };

  const loadMatrix = async (m: number = selectedMonth, y: number = selectedYear) => {
    setLoadingMatrix(true);
    try {
      console.log('🔵 [APP] Loading matrix for:', { month: m, year: y });
      const data = await payrollApi.getMatrix(m, y);
      console.log('✅ [APP] Matrix loaded:', data);
      setMatrixData(data);
    } catch (error) {
      console.error('❌ [APP] Failed to load matrix:', error);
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
