import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { PayrollModule } from './payroll/payroll.module';
import { JobsModule } from './jobs/jobs.module';
import { DevicesModule } from './devices/devices.module';
import { AuditModule } from './audit/audit.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PayrollModule,
    JobsModule,
    DevicesModule,
    AuditModule,
  ],
})
export class AppModule {}
