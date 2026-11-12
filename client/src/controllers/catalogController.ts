import { catalogRepository } from '../models/repositories/catalogRepository';
import type { Bank, Specialization, DeviceCategory } from '../models/entities';

export const catalogController = {
  getBanks: async (): Promise<Bank[]> => {
    return catalogRepository.findActiveBanks();
  },

  getSpecializations: async (): Promise<Specialization[]> => {
    return catalogRepository.findActiveSpecializations();
  },

  getDeviceCategories: async (): Promise<DeviceCategory[]> => {
    return catalogRepository.findActiveDeviceCategories();
  },
};
