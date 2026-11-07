import { Controller, Get, Post, Put, Delete, Body, Param, Query, Res, HttpStatus, UseGuards, Request, Req } from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';

@Controller('payroll')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class PayrollController {
  constructor(
    private payrollService: PayrollService,
    private auditService: AuditService,
  ) {}

  @Get('periods')
  async getPeriods() {
    return this.payrollService.getPeriods();
  }

  @Post('periods')
  async createPeriod(@Body() body: { month: number; year: number; title?: string }) {
    return this.payrollService.createPeriod(body.month, body.year, body.title);
  }

  @Roles('ADMIN', 'EMPLOYEE', 'TEAM_LEAD')
  @Get('matrix')
  async getMatrix(
    @Query('month') monthStr?: string,
    @Query('year') yearStr?: string,
    @Query('userId') userId?: string,
    @Request() req?: any,
  ) {
    const month = monthStr ? parseInt(monthStr, 10) : 9;
    const year = yearStr ? parseInt(yearStr, 10) : 2026;
    const requestUser = req.user;
    
    // Non-admin users can only see their own salary
    let effectiveUserId = userId;
    if (requestUser.role !== 'ADMIN') {
      effectiveUserId = requestUser.id;
    }
    
    const result = await this.payrollService.getMatrix(month, year, requestUser, effectiveUserId);
    
    // Audit log
    await this.auditService.log(
      'VIEW_PAYROLL',
      'SalaryPeriod',
      result.period?.id,
      requestUser.id,
      requestUser.name,
      requestUser.role,
      `Viewed payroll matrix for ${month}/${year}`,
    );
    
    return result;
  }

  @Put('periods/:id/approve')
  async approvePeriod(@Param('id') id: string, @Body() body: { approvedBy?: string }) {
    return this.payrollService.updatePeriodStatus(id, 'APPROVED', body.approvedBy || 'Admin Tâm');
  }

  @Put('periods/:id/lock')
  async lockPeriod(@Param('id') id: string, @Body() body: { isLocked: boolean }) {
    return this.payrollService.toggleLockPeriod(id, body.isLocked);
  }

  @Put('periods/:id/fixed-salary')
  async updateFixedSalary(
    @Param('id') periodId: string,
    @Body() body: { userId: string; fixedSalary: number; payoutSource?: string; delegateNote?: string },
  ) {
    return this.payrollService.updateFixedSalary(periodId, body.userId, body.fixedSalary, body.payoutSource, body.delegateNote);
  }

  @Post('direct-payout')
  async addDirectPayout(@Body() body: { periodId: string; userId: string; amount: number; reason: string; date?: string }) {
    return this.payrollService.addDirectPayout(body.periodId, body.userId, body.amount, body.reason, body.date);
  }

  @Delete('direct-payout/:id')
  async deleteDirectPayout(@Param('id') id: string) {
    return this.payrollService.deleteDirectPayout(id);
  }

  @Post('payout-routing')
  async createPayoutRouting(@Body() body: { periodId: string; sourceName: string; totalAmount: number; delegateRecipient: string; note?: string }) {
    return this.payrollService.createPayoutRouting(body.periodId, body.sourceName, body.totalAmount, body.delegateRecipient, body.note);
  }

  @Put('payout-routing/:id')
  async updatePayoutRouting(@Param('id') id: string, @Body() body: any) {
    return this.payrollService.updatePayoutRouting(id, body);
  }

  @Delete('payout-routing/:id')
  async deletePayoutRouting(@Param('id') id: string) {
    return this.payrollService.deletePayoutRouting(id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('export-excel')
  async exportExcel(
    @Query('month') monthStr: string,
    @Query('year') yearStr: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const month = monthStr ? parseInt(monthStr, 10) : new Date().getMonth() + 1;
    const year = yearStr ? parseInt(yearStr, 10) : new Date().getFullYear();
    const currentUser = req.user;

    // If EMPLOYEE role, only export their own data
    const filterUserId = currentUser.role === 'EMPLOYEE' ? currentUser.userId : undefined;
    
    const buffer = await this.payrollService.exportExcel(month, year, filterUserId);

    const fileName = filterUserId 
      ? `BangLuong_${currentUser.name}_${month}_${year}.xlsx`
      : `BangLuong_UTH_TV_${month}_${year}.xlsx`;

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename=${encodeURIComponent(fileName)}`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
