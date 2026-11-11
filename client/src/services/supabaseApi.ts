import { supabase } from '../lib/supabase';
import type { User, MatrixResponse, Job, Device, SalaryPeriod, AuditLog, PayoutRouting } from '../types';


export const authApi = {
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

  checkActiveSession: async (userId: string, currentSessionToken: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', userId)
        .gt('expires_at', new Date().toISOString())
        .neq('session_token', currentSessionToken);

      if (error) throw error;

      return (data && data.length > 0);
    } catch (error) {
      console.error('Error checking active session:', error);
      return false;
    }
  },

  createSession: async (userId: string, sessionToken: string) => {
    try {
      const deviceInfo = authApi.getDeviceInfo();
      const userAgent = navigator.userAgent;

      await supabase
        .from('user_sessions')
        .delete()
        .eq('user_id', userId)
        .lt('expires_at', new Date().toISOString());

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

  login: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (userError) throw userError;

    const sessionToken = data.session?.access_token || crypto.randomUUID();

    const hasActiveSession = await authApi.checkActiveSession(userData.id, sessionToken);

    if (hasActiveSession) {
      await authApi.deleteAllUserSessions(userData.id);
    }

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

  changePassword: async (currentPassword: string, newPassword: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) throw new Error('User not authenticated');

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (signInError) {
      throw new Error('Mật khẩu hiện tại không đúng');
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) throw error;
    return data;
  },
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

  createUser: async (userData: any) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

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


export const jobsApi = {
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
      ),
      device_assignments(
        *,
        device:devices(*),
        operator:users(*)
      )
    `);

    if (params?.month && params?.year) {
      const lastDay = new Date(params.year, params.month, 0).getDate();
      const startDate = `${params.year}-${String(params.month).padStart(2, '0')}-01`;
      const endDate = `${params.year}-${String(params.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      query = query.gte('date', startDate).lte('date', endDate);
    }

    if (params?.date) {
      query = query.eq('date', params.date);
    }

    if (params?.campaignId) {
      query = query.eq('campaign_id', params.campaignId);
    }

    query = query.order('date', { ascending: false });

    const { data, error } = await query;
    if (error) {
      return [];
    }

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
      deviceAssignments: job.device_assignments?.map((da: any) => ({
        id: da.id,
        deviceId: da.device_id,
        operatorId: da.operator_id,
        jobId: da.job_id,
        borrowDate: da.borrow_date,
        shiftTime: da.shift_time,
        status: da.status,
        device: da.device ? {
          ...da.device,
          category: da.device.category || da.device.type,
          type: da.device.category || da.device.type,
          condition: da.device.status || da.device.condition,
          status: da.device.status || da.device.condition,
          ownerName: da.device.owner_name,
        } : null,
        operator: da.operator,
      })) || [],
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

  getCampaigns: async () => {
    const { data, error } = await supabase
      .from('campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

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

  deleteJob: async (id: string) => {
    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) throw error;
  },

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

  removeAssignment: async (id: string) => {
    const { error } = await supabase.from('job_assignments').delete().eq('id', id);
    if (error) throw error;
  },
};


export const devicesApi = {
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
      type: d.category || '',
      category: d.category || '',
      ownership: d.ownership || 'UTH_MEDIA',
      ownerName: d.owner_name,
      condition: d.status || 'AVAILABLE',
      status: d.status || 'AVAILABLE',
      specs: d.specs,
      notes: d.notes,
    }));
  },

  create: async (deviceData: any): Promise<Device> => {
    const payload: any = {
      code: deviceData.code,
      name: deviceData.name,
      category: deviceData.category || deviceData.type || 'CAMERA',
      ownership: deviceData.ownership || 'UTH_MEDIA',
      owner_name: deviceData.ownerName || null,
      status: deviceData.status || deviceData.condition || 'AVAILABLE',
      specs: deviceData.specs || null,
      notes: deviceData.notes || null,
    };

    const { data, error } = await supabase
      .from('devices')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return {
      ...data,
      category: data.category,
      type: data.category,
      condition: data.status,
      ownerName: data.owner_name,
    };
  },

  update: async (id: string, deviceData: any): Promise<Device> => {
    const payload: any = {
      name: deviceData.name,
      category: deviceData.category || deviceData.type,
      ownership: deviceData.ownership,
      owner_name: deviceData.ownerName,
      status: deviceData.status || deviceData.condition,
      specs: deviceData.specs,
      notes: deviceData.notes,
    };

    const { data, error } = await supabase
      .from('devices')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return {
      ...data,
      category: data.category,
      type: data.category,
      condition: data.status,
      ownerName: data.owner_name,
    };
  },

  delete: async (id: string) => {
    const { error } = await supabase.from('devices').delete().eq('id', id);
    if (error) throw error;
  },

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

  assignDevice: async (assignmentData: any) => {
    const { data: existingActive, error: checkError } = await supabase
      .from('device_assignments')
      .select('id, operator_id, operator:users(name), job:jobs(title)')
      .eq('device_id', assignmentData.deviceId)
      .eq('status', 'BORROWED')
      .maybeSingle();

    if (existingActive) {
      const holderName = (existingActive.operator as any)?.name || 'thành viên khác';
      const jobTitle = (existingActive.job as any)?.title || 'Job khác';
      throw new Error(`Thiết bị này đã được bàn giao cho ${holderName} (${jobTitle}). Một thiết bị chỉ có thể phân công cho 1 người phụ trách tại một thời điểm!`);
    }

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

    await supabase
      .from('devices')
      .update({ status: 'BORROWED' })
      .eq('id', assignmentData.deviceId);

    return data;
  },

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
      })
      .eq('id', assignmentId)
      .select()
      .single();

    if (error) throw error;

    if (data.device_id) {
      await supabase
        .from('devices')
        .update({ status: returnData.deviceCondition || 'AVAILABLE' })
        .eq('id', data.device_id);
    }

    return data;
  },
};

export const payrollApi = {
  getMatrix: async (month: number, year: number): Promise<MatrixResponse> => {
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .eq('active', true);

    if (usersError) {
      // Silent error handling
    }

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

    const { data: periods, error: periodError } = await supabase
      .from('salary_periods')
      .select('*')
      .eq('month', month)
      .eq('year', year)
      .maybeSingle();

    if (periodError) {
      // Silent error handling
    }

    const period = periods;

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

    const rows = users?.map((user) => {
      const userAssignments = jobs
        ?.flatMap((j) => j.assignments || [])
        .filter((a: any) => a.user_id === user.id) || [];

      const totalVariablePay = userAssignments.reduce(
        (sum: number, a: any) => sum + (a.daily_pay || 0),
        0
      );

      const periodSalary = periodSalaries?.find((ps) => ps.user_id === user.id);
      const fixedSalary = periodSalary?.fixed_salary || user.base_salary || 0;

      const userDirectPayouts = directPayouts?.filter((dp) => dp.user_id === user.id) || [];
      const totalDirectPayout = userDirectPayouts.reduce(
        (sum, dp) => sum + (dp.amount || 0),
        0
      );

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

    const summary = {
      totalFixedSalary: rows.reduce((sum, r) => sum + r.fixedSalary, 0),
      totalVariableSalary: rows.reduce((sum, r) => sum + r.totalVariablePay, 0),
      totalDirectSalary: rows.reduce((sum, r) => sum + r.totalDirectPayout, 0),
      grandTotal: rows.reduce((sum, r) => sum + r.totalSalary, 0),
      totalMembers: rows.length,
      totalActiveJobs: jobs?.length || 0,
    };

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

  getPeriods: async (): Promise<SalaryPeriod[]> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .select('*')
      .order('year', { ascending: false })
      .order('month', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  createPeriod: async (month: number, year: number, title?: string) => {
    const { data, error } = await supabase
      .from('salary_periods')
      .insert({ month, year, title })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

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

  deleteDirectPayout: async (id: string) => {
    const { error } = await supabase.from('direct_payouts').delete().eq('id', id);
    if (error) throw error;
  },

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

  exportExcelUrl: (month: number, year: number) => {
    return null;
  },
};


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
