import { supabase } from '../lib/supabase';
import type { User, MatrixResponse, Job, Device, SalaryPeriod, AuditLog, PayoutRouting } from '../types';

// ============================================
// AUTH API
// ============================================

export const authApi = {
  // Helper to get device info
  getDeviceInfo: () => {
    const ua = navigator.userAgent;
    let device = 'Unknown Device';
    
    if (/Mobile|Android|iPhone|iPad/i.test(ua)) {
      if (/iPhone/i.test(ua)) device = 'iPhone';
      else if (/iPad/i.test(ua)) device = 'iPad';
      else if (/Android/i.test(ua)) device = 'Android';
      else device = 'Mobile';
    } else {
      if (/Windows/i.test(ua)) device = 'Windows PC';
      else if (/Mac/i.test(ua)) device = 'Mac';
      else if (/Linux/i.test(ua)) device = 'Linux';
      else device = 'Desktop';
    }
    
    return device;
  },

  // Check if user has active session elsewhere
  checkActiveSession: async (userId: string, currentSessionToken: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', userId)
        .gt('expires_at', new Date().toISOString())
        .neq('session_token', currentSessionToken);
      
      if (error) throw error;
      
      // If there are other active sessions, return true
      return (data && data.length > 0);
    } catch (error) {
      console.error('Error checking active session:', error);
      return false;
    }
  },

  // Create session record
  createSession: async (userId: string, sessionToken: string) => {
    try {
      const deviceInfo = authApi.getDeviceInfo();
      const userAgent = navigator.userAgent;
      
      // Clean up expired sessions for this user
      await supabase
        .from('user_sessions')
        .delete()
        .eq('user_id', userId)
        .lt('expires_at', new Date().toISOString());
      
      // Create new session
      const { data, error } = await supabase
        .from('user_sessions')
        .insert({
          user_id: userId,
          session_token: sessionToken,
          device_info: deviceInfo,
          user_agent: userAgent,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  },

  // Update session activity
  updateSessionActivity: async (sessionToken: string) => {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ last_activity: new Date().toISOString() })
        .eq('session_token', sessionToken);
      
      if (error) throw error;
    } catch (error) {
      console.error('Error updating session activity:', error);
    }
  },

  // Delete session
  deleteSession: async (sessionToken: string) => {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .delete()
        .eq('session_token', sessionToken);
      
      if (error) throw error;
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  },

  // Delete all sessions for user
  deleteAllUserSessions: async (userId: string) => {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .delete()
        .eq('user_id', userId);
      
      if (error) throw error;
    } catch (error) {
      console.error('Error deleting user sessions:', error);
    }
  },

  // Login with Supabase Auth
  login: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    // Get user details from users table
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (userError) throw userError;

    // Create session token
    const sessionToken = data.session?.access_token || crypto.randomUUID();
    
    // Check if user already has an active session
    const hasActiveSession = await authApi.checkActiveSession(userData.id, sessionToken);
    
    if (hasActiveSession) {
      // Force logout previous session
      await authApi.deleteAllUserSessions(userData.id);
    }
    
    // Create new session record
    await authApi.createSession(userData.id, sessionToken);

    return {
      access_token: sessionToken,
      user: {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        role: userData.role,
        department: userData.department,
        baseSalary: userData.base_salary,
        bankNumber: userData.bank_number,
        bankName: userData.bank_name,
        bankHolder: userData.bank_holder,
        phone: userData.phone,
        avatarUrl: userData.avatar_url,
        bankQRCode: userData.bank_qr_code,
        active: userData.active ?? true,
      },
    };
  },

  // Change password with old password verification
  changePassword: async (currentPassword: string, newPassword: string) => {
    // Get current user email
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) throw new Error('User not authenticated');

    // Verify current password by attempting to sign in
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (signInError) {
      throw new Error('Mật khẩu hiện tại không đúng');
    }

    // Update password
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    
    if (error) throw error;
    return data;
  },
  // Get all users
  getUsers: async (): Promise<User[]> => {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('active', true)
      .order('role', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;

    return data.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
      phone: u.phone,
      avatarUrl: u.avatar_url,
      baseSalary: u.base_salary,
      bankNumber: u.bank_number,
      bankName: u.bank_name,
      bankHolder: u.bank_holder,
      bankQRCode: u.bank_qr_code,
      active: u.active,
    }));
  },

  // Create user
  createUser: async (userData: any) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    
    // Call Supabase Edge Function to create user
    const response = await fetch(`${supabaseUrl}/functions/v1/create-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({
        email: userData.email,
        password: userData.password || 'uth123456',
        userData: {
          name: userData.name,
          role: userData.role,
          department: userData.department,
          phone: userData.phone,
          baseSalary: userData.baseSalary || 0,
          bankNumber: userData.bankNumber,
          bankName: userData.bankName,
          bankHolder: userData.bankHolder,
        }
      })
    });

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || 'Failed to create user');
    }
    
    return result.data;
  },

  // Update user
  updateUser: async (userId: string, updateData: Partial<User>) => {
    const { data, error } = await supabase
      .from('users')
      .update({
        name: updateData.name,
        phone: updateData.phone,
        avatar_url: updateData.avatarUrl,
        base_salary: updateData.baseSalary,
        bank_number: updateData.bankNumber,
        bank_name: updateData.bankName,
        bank_holder: updateData.bankHolder,
        bank_qr_code: updateData.bankQRCode,
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};

// ============================================
// JOBS API
// ============================================

export const jobsApi = {
  // Get jobs with filters
  getJobs: async (params?: {
    month?: number;
    year?: number;
    date?: string;
    campaignId?: string;
    userId?: string;
  }): Promise<Job[]> => {
    let query = supabase.from('jobs').select(`
      *,
      campaign:campaigns(*),
      assignments:job_assignments(
        *,
        user:users(*)
      )
    `);

    // Filter by date range
    if (params?.month && params?.year) {
      // Calculate last day of month correctly
      const lastDay = new Date(params.year, params.month, 0).getDate();
      const startDate = `${params.year}-${String(params.month).padStart(2, '0')}-01`;
      const endDate = `${params.year}-${String(params.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      query = query.gte('date', startDate).lte('date', endDate);
    }

    // Filter by specific date
    if (params?.date) {
      query = query.eq('date', params.date);
    }

    // Filter by campaign
    if (params?.campaignId) {
      query = query.eq('campaign_id', params.campaignId);
    }

    query = query.order('date', { ascending: false });

    const { data, error } = await query;
    if (error) {
      return []; // Return empty array instead of throwing
    }

    // Filter by userId if provided (filter assignments)
    let jobs = data || [];
    if (params?.userId) {
      jobs = jobs.filter((job: any) =>
        job.assignments?.some((a: any) => a.user_id === params.userId)
      );
    }

    return jobs.map((job: any) => ({
      id: job.id,
      date: job.date,
      title: job.title,
      location: job.location,
      shiftTime: job.shift_time,
      campaignId: job.campaign_id,
      campaign: job.campaign,
      status: 'ACTIVE',
      deviceAssignments: [],
      assignments: job.assignments?.map((a: any) => ({
        id: a.id,
        jobId: a.job_id,
        userId: a.user_id,
        role: a.role,
        roleTitle: a.role_title,
        dailyPay: a.daily_pay,
        status: a.status,
        user: a.user,
      })) || [],
    }));
  },

  // Get campaigns
  getCampaigns: async () => {
    const { data, error } = await supabase
      .from('campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  // Create job
  createJob: async (jobData: any): Promise<Job> => {
    const { data, error } = await supabase
      .from('jobs')
      .insert({
        date: jobData.date,
        title: jobData.title,
        location: jobData.location,
        shift_time: jobData.shiftTime,
        campaign_id: jobData.campaignId,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Update job
  updateJob: async (id: string, jobData: any): Promise<Job> => {
    const { data, error } = await supabase
      .from('jobs')
      .update({
        title: jobData.title,
        location: jobData.location,
        shift_time: jobData.shiftTime,
        campaign_id: jobData.campaignId,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Delete job
  deleteJob: async (id: string) => {
    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) throw error;
  },

  // Assign user to job
  assignUser: async (jobId: string, assignmentData: any) => {
    const { data, error } = await supabase
      .from('job_assignments')
      .insert({
        job_id: jobId,
        user_id: assignmentData.userId,
        role: assignmentData.role,
        role_title: assignmentData.roleTitle,
        daily_pay: assignmentData.dailyPay,
        status: assignmentData.status || 'APPROVED',
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Update assignment
  updateAssignment: async (id: string, assignmentData: any) => {
    const { data, error } = await supabase
      .from('job_assignments')
      .update({
        role: assignmentData.role,
        role_title: assignmentData.roleTitle,
        daily_pay: assignmentData.dailyPay,
        status: assignmentData.status,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Remove assignment
  removeAssignment: async (id: string) => {
    const { error } = await supabase.from('job_assignments').delete().eq('id', id);
    if (error) throw error;
  },
};

// ============================================
// DEVICES API
// ============================================

export const devicesApi = {
  // Get all devices
  getAll: async (): Promise<Device[]> => {
    const { data, error } = await supabase
      .from('devices')
      .select('*')
      .order('code', { ascending: true });

    if (error) throw error;

    return data.map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      type: d.type,
      category: d.type,
      ownership: d.ownership,
      condition: d.condition,
      status: d.condition,
      notes: d.notes,
    }));
  },

  // Create device
  create: async (deviceData: any): Promise<Device> => {
    const { data, error } = await supabase
      .from('devices')
      .insert({
        code: deviceData.code,
        name: deviceData.name,
        type: deviceData.type,
        ownership: deviceData.ownership,
        condition: deviceData.condition,
        notes: deviceData.notes,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Update device
  update: async (id: string, deviceData: any): Promise<Device> => {
    const { data, error } = await supabase
      .from('devices')
      .update({
        name: deviceData.name,
        type: deviceData.type,
        ownership: deviceData.ownership,
        condition: deviceData.condition,
        notes: deviceData.notes,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Delete device
  delete: async (id: string) => {
    const { error } = await supabase.from('devices').delete().eq('id', id);
    if (error) throw error;
  },

  // Get device assignments
  getAssignments: async (): Promise<any[]> => {
    const { data, error } = await supabase
      .from('device_assignments')
      .select(`
        *,
        device:devices(*),
        operator:users(*),
        job:jobs(*)
      `)
      .order('borrow_date', { ascending: false });

    if (error) throw error;
    return data;
  },

  // Assign device
  assignDevice: async (assignmentData: any) => {
    const { data, error } = await supabase
      .from('device_assignments')
      .insert({
        device_id: assignmentData.deviceId,
        operator_id: assignmentData.operatorId,
        job_id: assignmentData.jobId,
        borrow_date: assignmentData.borrowDate,
        shift_time: assignmentData.shiftTime,
        status: 'BORROWED',
      })
      .select()
      .single();

    if (error) throw error;

    // Update device condition
    await supabase
      .from('devices')
      .update({ condition: 'BORROWED' })
      .eq('id', assignmentData.deviceId);

    return data;
  },

  // Return device
  returnDevice: async (
    assignmentId: string,
    returnData: { returnNote?: string; deviceCondition?: string }
  ) => {
    const { data, error } = await supabase
      .from('device_assignments')
      .update({
        status: 'RETURNED',
        return_date: new Date().toISOString().split('T')[0],
        return_note: returnData.returnNote,
        device_condition: returnData.deviceCondition,
      })
      .eq('id', assignmentId)
      .select()
      .single();

    if (error) throw error;

    // Update device condition
    if (data.device_id) {
      await supabase
        .from('devices')
        .update({ condition: returnData.deviceCondition || 'AVAILABLE' })
        .eq('id', data.device_id);
    }

    return data;
  },
};

// ============================================
// PAYROLL API
// ============================================

export const payrollApi = {
  // Get matrix (calculate from jobs)
  getMatrix: async (month: number, year: number): Promise<MatrixResponse> => {
    // Get all users
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .eq('active', true);

    if (usersError) {
      // Silent error handling
    }

    // Get jobs for the month
    const lastDay = new Date(year, month, 0).getDate();
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const { data: jobs, error: jobsError } = await supabase
      .from('jobs')
      .select(`
        *,
        assignments:job_assignments(
          *,
          user:users(*)
        )
      `)
      .gte('date', startDate)
      .lte('date', endDate);

    if (jobsError) {
      // Silent error handling
    }

    // Get salary period
    const { data: periods, error: periodError } = await supabase
      .from('salary_periods')
      .select('*')
      .eq('month', month)
      .eq('year', year)
      .maybeSingle(); // Use maybeSingle instead of single to avoid 406 error

    if (periodError) {
      // Silent error handling
    }

    const period = periods;

    // Get period user salaries (fixed salaries) - only if period exists
    let periodSalaries: any[] = [];
    if (period?.id) {
      const { data, error } = await supabase
        .from('period_user_salaries')
        .select('*')
        .eq('period_id', period.id);

      if (!error && data) {
        periodSalaries = data;
      }
    }

    // Get direct payouts - only if period exists
    let directPayouts: any[] = [];
    if (period?.id) {
      const { data, error } = await supabase
        .from('direct_payouts')
        .select('*')
        .eq('period_id', period.id);

      if (!error && data) {
        directPayouts = data;
      }
    }

    // Calculate matrix
    const rows = users?.map((user) => {
      // Calculate variable pay from jobs
      const userAssignments = jobs
        ?.flatMap((j) => j.assignments || [])
        .filter((a: any) => a.user_id === user.id) || [];

      const totalVariablePay = userAssignments.reduce(
        (sum: number, a: any) => sum + (a.daily_pay || 0),
        0
      );

      // Get fixed salary for this period
      const periodSalary = periodSalaries?.find((ps) => ps.user_id === user.id);
      const fixedSalary = periodSalary?.fixed_salary || user.base_salary || 0;

      // Get direct payouts
      const userDirectPayouts = directPayouts?.filter((dp) => dp.user_id === user.id) || [];
      const totalDirectPayout = userDirectPayouts.reduce(
        (sum, dp) => sum + (dp.amount || 0),
        0
      );

      // Build dailyData map
      const dailyData: Record<number, { amount: number; jobs: any[] }> = {};
      userAssignments.forEach((assignment: any) => {
        const job = jobs?.find((j) => j.id === assignment.job_id);
        if (job) {
          const date = new Date(job.date);
          const day = date.getDate();
          
          if (!dailyData[day]) {
            dailyData[day] = { amount: 0, jobs: [] };
          }
          
          dailyData[day].amount += assignment.daily_pay || 0;
          dailyData[day].jobs.push({
            jobId: job.id,
            jobTitle: job.title,
            dailyPay: assignment.daily_pay,
            role: assignment.role,
            roleTitle: assignment.role_title,
            status: assignment.status,
          });
        }
      });

      return {
        userId: user.id,
        userName: user.name,
        name: user.name,
        userRole: user.role,
        role: user.role,
        department: user.department,
        bankNumber: user.bank_number,
        bankName: user.bank_name,
        bankHolder: user.bank_holder,
        fixedSalary,
        dailyData,
        totalWorkDays: Object.keys(dailyData).length,
        totalVariablePay,
        directPayouts: userDirectPayouts.map((dp) => ({
          id: dp.id,
          amount: dp.amount,
          reason: dp.reason,
          date: dp.date,
        })),
        totalDirectPayout,
        totalSalary: fixedSalary + totalVariablePay + totalDirectPayout,
        totalIncome: fixedSalary + totalVariablePay + totalDirectPayout,
        payoutSource: periodSalary?.payout_source || 'Tâm chuyển',
        delegateNote: periodSalary?.delegate_note,
        jobsCount: userAssignments.length,
      };
    }) || [];

    // Calculate summary
    const summary = {
      totalFixedSalary: rows.reduce((sum, r) => sum + r.fixedSalary, 0),
      totalVariableSalary: rows.reduce((sum, r) => sum + r.totalVariablePay, 0),
      totalDirectSalary: rows.reduce((sum, r) => sum + r.totalDirectPayout, 0),
      grandTotal: rows.reduce((sum, r) => sum + r.totalSalary, 0),
      totalMembers: rows.length,
      totalActiveJobs: jobs?.length || 0,
    };

    // Generate days array
    const daysInMonth = lastDay;
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    return {
      month,
      year,
      period: period || null,
      daysInMonth,
      days,
      rows,
      summary,
      payoutRoutings: [], // TODO: fetch payout routings if needed
      jobs: jobs?.map((j) => ({
        id: j.id,
        title: j.title,
        date: j.date,
        shiftTime: j.shift_time,
        location: j.location,
        assignments: (j.assignments || []).map((a: any) => ({
          userId: a.user_id,
          dailyPay: a.daily_pay,
          roleTitle: a.role_title,
          role: a.role,
          status: a.status,
        })),
      })),
    };
  },

  // Get periods
  getPeriods: async (): Promise<SalaryPeriod[]> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .select('*')
      .order('year', { ascending: false })
      .order('month', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  // Create period
  createPeriod: async (month: number, year: number, title?: string) => {
    const { data, error } = await supabase
      .from('salary_periods')
      .insert({ month, year, title })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Approve period
  approvePeriod: async (id: string, approvedBy?: string) => {
    const { data, error } = await supabase
      .from('salary_periods')
      .update({
        is_approved: true,
        approved_by: approvedBy,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Lock period
  lockPeriod: async (id: string, isLocked: boolean) => {
    const { data, error } = await supabase
      .from('salary_periods')
      .update({ is_locked: isLocked })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Update fixed salary
  updateFixedSalary: async (
    periodId: string,
    userId: string,
    fixedSalary: number,
    payoutSource?: string,
    delegateNote?: string
  ) => {
    const { data, error } = await supabase
      .from('period_user_salaries')
      .upsert({
        period_id: periodId,
        user_id: userId,
        fixed_salary: fixedSalary,
        payout_source: payoutSource,
        delegate_note: delegateNote,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Add direct payout
  addDirectPayout: async (
    periodId: string,
    userId: string,
    amount: number,
    reason: string,
    date?: string
  ) => {
    const { data, error } = await supabase
      .from('direct_payouts')
      .insert({
        period_id: periodId,
        user_id: userId,
        amount,
        reason,
        date: date || new Date().toISOString().split('T')[0],
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Delete direct payout
  deleteDirectPayout: async (id: string) => {
    const { error } = await supabase.from('direct_payouts').delete().eq('id', id);
    if (error) throw error;
  },

  // Payout routing
  createPayoutRouting: async (
    periodId: string,
    sourceName: string,
    totalAmount: number,
    delegateRecipient: string,
    note?: string
  ) => {
    const { data, error } = await supabase
      .from('payout_routings')
      .insert({
        period_id: periodId,
        source_name: sourceName,
        total_amount: totalAmount,
        delegate_recipient: delegateRecipient,
        note,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  updatePayoutRouting: async (id: string, updateData: Partial<PayoutRouting>) => {
    const { data, error } = await supabase
      .from('payout_routings')
      .update({
        source_name: updateData.sourceName,
        total_amount: updateData.totalAmount,
        delegate_recipient: updateData.delegateRecipient,
        note: updateData.note,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  deletePayoutRouting: async (id: string) => {
    const { error } = await supabase.from('payout_routings').delete().eq('id', id);
    if (error) throw error;
  },

  // Excel export URL (client-side generation)
  exportExcelUrl: (month: number, year: number) => {
    // Will handle in client-side with ExcelJS
    return null;
  },
};

// ============================================
// AUDIT API
// ============================================

export const auditApi = {
  getLogs: async (limit: number = 50): Promise<AuditLog[]> => {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return data.map((log) => ({
      id: log.id,
      action: log.action,
      entity: log.resource,
      entityId: log.resource_id,
      resource: log.resource,
      resourceId: log.resource_id,
      userId: log.user_id,
      userName: log.user_name,
      details: log.details,
      createdAt: log.created_at,
    }));
  },
};
