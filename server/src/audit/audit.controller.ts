import { Controller, Get, Query } from '@nestjs/common';
import { AuditService } from './audit.service';

@Controller('audit')
export class AuditController {
  constructor(private auditService: AuditService) {}

  @Get()
  async getLogs(@Query('limit') limit?: string) {
    return this.auditService.getRecentLogs(limit ? parseInt(limit, 10) : 50);
  }
}
