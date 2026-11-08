import axios from 'axios';
import { MatrixResponse, Job, Device, SalaryPeriod, User, AuditLog, PayoutRouting } from '../types';

// Tự động chuẩn hóa URL: Đảm bảo luôn kết thúc bằng '/api' và không dính double slash '//'
const getBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
  console.log('🔵 [API] Environment VITE_API_BASE_URL:', import.meta.env.VITE_API_BASE_URL);
  console.log('🔵 [API] Raw envUrl:', envUrl);
  const cleanUrl = envUrl.replace(/\/+$/, ''); // Xóa dấu / ở cuối nếu có
  const finalUrl = cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
  console.log('🔵 [API] Final base URL:', finalUrl);
  return finalUrl;
};

const api = axios.create({
  baseURL: getBaseUrl(),
});

// Request interceptor for logging and adding auth token
api.interceptors.request.use(
  (config) => {
    // Add JWT token to all requests if available
    const token = localStorage.getItem('uth_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    console.log('🔵 [API REQUEST]:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`,
      params: config.params,
      hasToken: !!token,
    });
    return config;
  },
  (error) => {
    console.error('❌ [API REQUEST ERROR]:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for logging
api.interceptors.response.use(
  (response) => {
    console.log('✅ [API RESPONSE]:', {
      status: response.status,
      url: response.config.url,
      dataSize: JSON.stringify(response.data).length,
    });
    return response;
  },
  (error) => {
    console.error('❌ [API RESPONSE ERROR]:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: error.config?.url,
      baseURL: error.config?.baseURL,
      fullURL: error.config ? `${error.config.baseURL}${error.config.url}` : 'unknown',
      responseData: error.response?.data,
    });
    return Promise.reject(error);
  }
);

export const payrollApi = {
  getMatrix: async (month: number = 9, year: number = 2026): Promise<MatrixResponse> => {
    const res = await api.get(`/payroll/matrix?month=${month}&year=${year}`);
    return res.data;
  },

  getPeriods: async (): Promise<SalaryPeriod[]> => {
    const res = await api.get('/payroll/periods');
    return res.data;
  },

  createPeriod: async (month: number, year: number, title?: string) => {
    const res = await api.post('/payroll/periods', { month, year, title });
    return res.data;
  },

  approvePeriod: async (id: string, approvedBy?: string) => {
    const res = await api.put(`/payroll/periods/${id}/approve`, { approvedBy });
    return res.data;
  },

  lockPeriod: async (id: string, isLocked: boolean) => {
    const res = await api.put(`/payroll/periods/${id}/lock`, { isLocked });
    return res.data;
  },

  updateFixedSalary: async (periodId: string, userId: string, fixedSalary: number, payoutSource?: string, delegateNote?: string) => {
    const res = await api.put(`/payroll/periods/${periodId}/fixed-salary`, {
      userId,
      fixedSalary,
      payoutSource,
      delegateNote,
    });
    return res.data;
  },

  addDirectPayout: async (periodId: string, userId: string, amount: number, reason: string, date?: string) => {
    const res = await api.post('/payroll/direct-payout', { periodId, userId, amount, reason, date });
    return res.data;
  },

  deleteDirectPayout: async (id: string) => {
    const res = await api.delete(`/payroll/direct-payout/${id}`);
    return res.data;
  },

  createPayoutRouting: async (periodId: string, sourceName: string, totalAmount: number, delegateRecipient: string, note?: string) => {
    const res = await api.post('/payroll/payout-routing', { periodId, sourceName, totalAmount, delegateRecipient, note });
    return res.data;
  },

  updatePayoutRouting: async (id: string, data: Partial<PayoutRouting>) => {
    const res = await api.put(`/payroll/payout-routing/${id}`, data);
    return res.data;
  },

  deletePayoutRouting: async (id: string) => {
    const res = await api.delete(`/payroll/payout-routing/${id}`);
    return res.data;
  },

  exportExcelUrl: (month: number = 9, year: number = 2026) => {
    const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
    return `${baseURL}/payroll/export-excel?month=${month}&year=${year}`;
  },
};

export const jobsApi = {
  getJobs: async (params?: { month?: number; year?: number; date?: string; campaignId?: string; userId?: string }): Promise<Job[]> => {
    const res = await api.get('/jobs', { params });
    return res.data;
  },

  getCampaigns: async () => {
    const res = await api.get('/jobs/campaigns');
    return res.data;
  },

  createJob: async (data: any): Promise<Job> => {
    const res = await api.post('/jobs', data);
    return res.data;
  },

  updateJob: async (id: string, data: any): Promise<Job> => {
    const res = await api.put(`/jobs/${id}`, data);
    return res.data;
  },

  deleteJob: async (id: string) => {
    const res = await api.delete(`/jobs/${id}`);
    return res.data;
  },

  assignUser: async (jobId: string, data: any) => {
    const res = await api.post(`/jobs/${jobId}/assignments`, data);
    return res.data;
  },

  updateAssignment: async (id: string, data: any) => {
    const res = await api.put(`/jobs/assignments/${id}`, data);
    return res.data;
  },

  removeAssignment: async (id: string) => {
    const res = await api.delete(`/jobs/assignments/${id}`);
    return res.data;
  },
};

export const devicesApi = {
  getAll: async (): Promise<Device[]> => {
    const res = await api.get('/devices');
    return res.data;
  },

  create: async (data: any): Promise<Device> => {
    const res = await api.post('/devices', data);
    return res.data;
  },

  update: async (id: string, data: any): Promise<Device> => {
    const res = await api.put(`/devices/${id}`, data);
    return res.data;
  },

  delete: async (id: string) => {
    const res = await api.delete(`/devices/${id}`);
    return res.data;
  },

  getAssignments: async (): Promise<any[]> => {
    const res = await api.get('/devices/assignments');
    return res.data;
  },

  assignDevice: async (data: any) => {
    const res = await api.post('/devices/assign', data);
    return res.data;
  },

  returnDevice: async (assignmentId: string, data: { returnNote?: string; deviceCondition?: string }) => {
    const res = await api.put(`/devices/assignments/${assignmentId}/return`, data);
    return res.data;
  },
};

export const authApi = {
  getUsers: async (): Promise<User[]> => {
    const res = await api.get('/auth/users');
    return res.data;
  },

  login: async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    // Save token to localStorage
    if (res.data.access_token) {
      localStorage.setItem('uth_access_token', res.data.access_token);
    }
    return res.data;
  },

  loginDemo: async (email: string) => {
    const res = await api.post('/auth/login', { email });
    return res.data;
  },

  createUser: async (userData: any) => {
    const res = await api.post('/auth/users', userData);
    return res.data;
  },

  updateUser: async (userId: string, data: Partial<User>) => {
    const res = await api.put(`/auth/users/${userId}`, data);
    return res.data;
  },
};

export const auditApi = {
  getLogs: async (limit: number = 50): Promise<AuditLog[]> => {
    const res = await api.get('/audit', { params: { limit } });
    return res.data;
  },
};

export default api;