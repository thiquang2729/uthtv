import { supabase, fetchAllSupabasePages } from '../../core/supabaseClient';
import { mapSalaryPeriod, mapPayoutRouting } from '../mappers';
import type { SalaryPeriod, PayoutRouting } from '../entities';

export const payrollRepository = {
  findPeriods: async (): Promise<SalaryPeriod[]> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .select('*')
      .eq('is_active', true)
      .order('year', { ascending: false })
      .order('month', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapSalaryPeriod);
  },

  findPeriodByMonthYear: async (month: number, year: number): Promise<SalaryPeriod | null> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .select('*')
      .eq('month', month)
      .eq('year', year)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    return data ? mapSalaryPeriod(data) : null;
  },

  findPeriodById: async (id: string): Promise<SalaryPeriod | null> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data ? mapSalaryPeriod(data) : null;
  },

  isPeriodLockedRpc: async (month: number, year: number): Promise<boolean> => {
    const { data, error } = await supabase.rpc('is_salary_period_locked', {
      p_month: month,
      p_year: year,
    });
    if (!error && typeof data === 'boolean') {
      return data;
    }
    try {
      const period = await payrollRepository.findPeriodByMonthYear(month, year);
      return Boolean(
        period &&
          (period.isLocked || period.status === 'APPROVED' || period.status === 'PAID')
      );
    } catch {
      return false;
    }
  },

  insertPeriod: async (month: number, year: number, title: string): Promise<SalaryPeriod> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .insert({
        month,
        year,
        title,
        status: 'DRAFT',
        is_locked: false,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw error;
    return mapSalaryPeriod(data);
  },

  updatePeriodStatus: async (
    id: string,
    payload: {
      status?: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PAID';
      approved_by?: string | null;
      approved_at?: string | null;
      is_locked?: boolean;
    }
  ): Promise<SalaryPeriod> => {
    const { data, error } = await supabase
      .from('salary_periods')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapSalaryPeriod(data);
  },

  findPeriodUserSalaries: async (periodId: string) => {
    return fetchAllSupabasePages((from, to) =>
      supabase
        .from('period_user_salaries')
        .select('*')
        .eq('period_id', periodId)
        .eq('is_active', true)
        .range(from, to)
    );
  },

  findPeriodUserSalaryForUser: async (periodId: string, userId: string) => {
    const { data, error } = await supabase
      .from('period_user_salaries')
      .select('*')
      .eq('period_id', periodId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  upsertPeriodUserSalary: async (payload: {
    period_id: string;
    user_id: string;
    fixed_salary: number;
    payout_source?: string;
    delegate_note?: string;
  }) => {
    const { data, error } = await supabase
      .from('period_user_salaries')
      .upsert(
        {
          ...payload,
          is_active: true,
        },
        { onConflict: 'period_id,user_id' }
      )
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  findDirectPayouts: async (periodId: string) => {
    return fetchAllSupabasePages((from, to) =>
      supabase
        .from('direct_payouts')
        .select('*')
        .eq('period_id', periodId)
        .eq('is_active', true)
        .range(from, to)
    );
  },

  findDirectPayoutsForUser: async (periodId: string, userId: string) => {
    const { data, error } = await supabase
      .from('direct_payouts')
      .select('*')
      .eq('period_id', periodId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  insertDirectPayout: async (payload: {
    period_id: string;
    user_id: string;
    amount: number;
    reason: string;
    date: string;
  }) => {
    const { data, error } = await supabase
      .from('direct_payouts')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  deleteDirectPayoutById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('direct_payouts').delete().eq('id', id);
    if (error) throw error;
  },

  findPayoutRoutings: async (periodId: string): Promise<PayoutRouting[]> => {
    const data = await fetchAllSupabasePages((from, to) =>
      supabase
        .from('payout_routings')
        .select('*')
        .eq('period_id', periodId)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .range(from, to)
    );

    return (data || []).map(mapPayoutRouting);
  },

  insertPayoutRouting: async (payload: {
    period_id: string;
    source_name: string;
    total_amount: number;
    delegate_recipient: string;
    note?: string;
  }): Promise<PayoutRouting> => {
    const { data, error } = await supabase
      .from('payout_routings')
      .insert({ ...payload, is_completed: false, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapPayoutRouting(data);
  },

  updatePayoutRoutingById: async (id: string, payload: Record<string, any>): Promise<PayoutRouting> => {
    const { data, error } = await supabase
      .from('payout_routings')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapPayoutRouting(data);
  },

  deletePayoutRoutingById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('payout_routings').delete().eq('id', id);
    if (error) throw error;
  },
};
