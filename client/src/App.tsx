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
import { User, MatrixResponse } from './types';
import { authApi, payrollApi } from './services/api';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('matrix');
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [matrixData, setMatrixData] = useState<MatrixResponse | null>(null);
  const [loadingMatrix, setLoadingMatrix] = useState<boolean>(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(9);
  const [selectedYear, setSelectedYear] = useState<number>(2026);

  const loadUsers = async () => {
    try {
      const userList = await authApi.getUsers();
      setUsers(userList);
      if (userList.length > 0 && !currentUser) {
        // Default to Admin Đặng Minh Tâm or first user
        const adminUser = userList.find((u) => u.role === 'ADMIN') || userList[0];
        setCurrentUser(adminUser);
      }
    } catch {
      message.error('Không thể kết nối đến máy chủ API!');
    }
  };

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
    loadUsers();
    loadMatrix(selectedMonth, selectedYear);
  }, []);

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
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {/* Navigation Bar */}
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          currentUser={currentUser}
          users={users}
          onSwitchUser={(user) => {
            setCurrentUser(user);
            message.info(`Đã chuyển sang vai trò: ${user.name} (${user.role})`);
          }}
        />

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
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
              onRefresh={() => loadMatrix(selectedMonth, selectedYear)}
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
              onRefresh={() => loadMatrix(selectedMonth, selectedYear)}
            />
          )}

          {activeTab === 'audit' && (
            <AuditLogView />
          )}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-700">UTH-TV Media System v2.1</span> — Hệ Thống Chấm Công Theo Job & Quản Lý Thiết Bị
            </div>
            <div className="text-slate-400">
              Trường Đại Học Giao Thông Vận Tải TP.HCM • UTH Media Hub
            </div>
          </div>
        </footer>
      </div>
    </ConfigProvider>
  );
};

export default App;
