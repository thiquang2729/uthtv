import { supabase } from '../../core/supabaseClient';
import { mapBank, mapSpecialization, mapDeviceCategory } from '../mappers';
import type { Bank, Specialization, DeviceCategory } from '../entities';

export const catalogRepository = {
  findActiveBanks: async (): Promise<Bank[]> => {
    const { data, error } = await supabase
      .from('banks')
      .select('*')
      .eq('is_active', true)
      .order('code', { ascending: true });

    if (error) throw error;
    return (data || []).map(mapBank);
  },

  findActiveSpecializations: async (): Promise<Specialization[]> => {
    const { data, error } = await supabase
      .from('specializations')
      .select('*')
      .eq('is_active', true)
      .order('code', { ascending: true });

    if (error) throw error;
    return (data || []).map(mapSpecialization);
  },

  findActiveDeviceCategories: async (): Promise<DeviceCategory[]> => {
    const { data, error } = await supabase
      .from('device_categories')
      .select('*')
      .eq('is_active', true)
      .order('code', { ascending: true });

    if (error) throw error;
    return (data || []).map(mapDeviceCategory);
  },
};
