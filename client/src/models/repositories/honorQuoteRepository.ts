import { supabase, isSupabaseConfigured } from '../../core/supabaseClient';
import { AppError } from '../../core/errors';

export type HonorSpecCode = 'TECHNICAL' | 'CONTENT' | 'LOGISTICS';

export interface MonthlyTopQuote {
  id: string;
  year: number;
  month: number;
  specCode: HonorSpecCode;
  userId: string;
  quote: string;
  createdAt: string;
}

function mapQuoteRow(row: any): MonthlyTopQuote {
  return {
    id: row.id,
    year: Number(row.year),
    month: Number(row.month),
    specCode: row.spec_code as HonorSpecCode,
    userId: row.user_id,
    quote: row.quote,
    createdAt: row.created_at,
  };
}

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('monthly_top_quotes') && (msg.includes('does not exist') || msg.includes('could not find'))
  );
}

export const honorQuoteRepository = {
  findByPeriod: async (month: number, year: number): Promise<MonthlyTopQuote[]> => {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from('monthly_top_quotes')
      .select('*')
      .eq('year', year)
      .eq('month', month);

    if (error) {
      if (isMissingTableError(error)) {
        return [];
      }
      throw error;
    }

    return (data || []).map(mapQuoteRow);
  },

  insertOnce: async (payload: {
    month: number;
    year: number;
    specCode: HonorSpecCode;
    userId: string;
    quote: string;
  }): Promise<MonthlyTopQuote> => {
    const { data, error } = await supabase
      .from('monthly_top_quotes')
      .insert({
        year: payload.year,
        month: payload.month,
        spec_code: payload.specCode,
        user_id: payload.userId,
        quote: payload.quote.trim(),
      })
      .select()
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new AppError(
          'Chưa tạo bảng monthly_top_quotes trên Supabase! Vui lòng chạy file migration 001_initial_complete_schema.sql (hoặc database_complete.sql).',
          'MISSING_TABLE',
          500
        );
      }
      if (
        String((error as any).code || '') === '23505' ||
        String(error.message || '').toLowerCase().includes('duplicate key')
      ) {
        throw new AppError(
          'Câu nói cho kỳ vinh danh này đã được lưu trước đó (chỉ được nhập 1 lần duy nhất)!',
          'QUOTE_ALREADY_SUBMITTED',
          409
        );
      }
      throw error;
    }

    return mapQuoteRow(data);
  },
};
