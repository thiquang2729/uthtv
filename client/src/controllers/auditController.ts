import { auditRepository } from '../models/repositories/auditRepository';
import type { AuditLog } from '../models/entities';

export const auditController = {
  getLogs: async (limit: number = 50): Promise<AuditLog[]> => {
    return auditRepository.findLogs(limit);
  },
};
