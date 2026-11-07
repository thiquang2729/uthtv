import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as ExcelJS from 'exceljs';

@Injectable()
export class PayrollService {
  constructor(private prisma: PrismaService) {}

  async getPeriods() {
    return this.prisma.salaryPeriod.findMany({
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: {
        _count: {
          select: {
            userPeriodSalaries: true,
            directPayouts: true,
            payoutRoutings: true,
          },
        },
      },
    });
  }

  async getPeriodById(id: string) {
    const period = await this.prisma.salaryPeriod.findUnique({
      where: { id },
      include: {
        userPeriodSalaries: {
          include: { user: true },
        },
        directPayouts: {
          include: { user: true },
        },
        payoutRoutings: true,
      },
    });
    if (!period) throw new NotFoundException('Không tìm thấy kỳ lương!');
    return period;
  }

  async createPeriod(month: number, year: number, title?: string) {
    const existing = await this.prisma.salaryPeriod.findUnique({
      where: { month_year: { month, year } },
    });
    if (existing) {
      throw new BadRequestException(`Kỳ lương tháng ${month}/${year} đã tồn tại!`);
    }

    const defaultTitle = title || `Bảng Chấm Công & Chi Trả Tháng ${month < 10 ? '0' + month : month}/${year}`;
    const period = await this.prisma.salaryPeriod.create({
      data: {
        month,
        year,
        title: defaultTitle,
        status: 'DRAFT',
      },
    });

    // Tự động gán cấu hình lương cứng mặc định của tất cả nhân sự
    const users = await this.prisma.user.findMany({ where: { active: true } });
    const userSalaries = users.map(u => ({
      periodId: period.id,
      userId: u.id,
      fixedSalary: u.baseSalary,
      payoutSource: 'Tâm chuyển',
    }));

    await this.prisma.userPeriodSalary.createMany({
      data: userSalaries,
    });

    return period;
  }

  async updatePeriodStatus(id: string, status: string, approvedBy?: string) {
    return this.prisma.salaryPeriod.update({
      where: { id },
      data: {
        status,
        approvedAt: status === 'APPROVED' ? new Date() : undefined,
        approvedBy: approvedBy || undefined,
      },
    });
  }

  async toggleLockPeriod(id: string, isLocked: boolean) {
    return this.prisma.salaryPeriod.update({
      where: { id },
      data: { isLocked },
    });
  }

  async getMatrix(month: number, year: number, requestUser?: any, filterUserId?: string) {
    // 1. Get or create period
    let period = await this.prisma.salaryPeriod.findUnique({
      where: { month_year: { month, year } },
      include: {
        userPeriodSalaries: { include: { user: true } },
        directPayouts: { include: { user: true } },
        payoutRoutings: true,
      },
    });

    if (!period) {
      const newPeriod = await this.createPeriod(month, year);
      period = await this.prisma.salaryPeriod.findUnique({
        where: { id: newPeriod.id },
        include: {
          userPeriodSalaries: { include: { user: true } },
          directPayouts: { include: { user: true } },
          payoutRoutings: true,
        },
      });
    }

    // 2. Determine number of days in month
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthStr = month < 10 ? `0${month}` : `${month}`;
    const datePrefix = `${year}-${monthStr}`;

    // 3. Get all active users (filter by role if needed)
    let allUsers = await this.prisma.user.findMany({
      where: { active: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    
    // Apply role-based filtering
    if (requestUser && requestUser.role !== 'ADMIN') {
      // Non-admin users only see their own data
      allUsers = allUsers.filter(u => u.id === requestUser.id);
    } else if (filterUserId) {
      // Admin can filter by specific userId
      allUsers = allUsers.filter(u => u.id === filterUserId);
    }

    // 4. Get all jobs in this month
    const jobs = await this.prisma.job.findMany({
      where: {
        date: {
          startsWith: datePrefix,
        },
      },
      include: {
        assignments: {
          include: {
            user: true,
          },
        },
      },
    });

    // 5. Structure Matrix
    // Create day columns 1..daysInMonth
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    // Map user rows
    const matrixRows = allUsers.map(user => {
      // Find period salary override
      const periodSalary = period.userPeriodSalaries.find(ps => ps.userId === user.id);
      const fixedSalary = periodSalary ? periodSalary.fixedSalary : user.baseSalary;
      const payoutSource = periodSalary ? periodSalary.payoutSource : 'Tâm chuyển';
      const delegateNote = periodSalary ? periodSalary.delegateNote : '';

      // Direct payouts / bonus for this user in this period
      const userDirectPayouts = period.directPayouts.filter(dp => dp.userId === user.id);
      const totalDirectPayout = userDirectPayouts.reduce((sum, dp) => sum + dp.amount, 0);

      // Daily details: map each day
      let totalVariablePay = 0;
      let totalWorkDays = 0;
      const dailyData: Record<number, { amount: number; jobs: any[] }> = {};

      for (const d of days) {
        const dayStr = d < 10 ? `0${d}` : `${d}`;
        const fullDate = `${datePrefix}-${dayStr}`;

        // Find assignments for this user on this day
        const dayAssignments: any[] = [];
        let dayAmount = 0;

        for (const job of jobs) {
          if (job.date === fullDate) {
            const userJobAssignments = job.assignments.filter(a => a.userId === user.id);
            for (const assign of userJobAssignments) {
              dayAssignments.push({
                assignmentId: assign.id,
                jobId: job.id,
                jobTitle: job.title,
                role: assign.role,
                roleTitle: assign.roleTitle,
                dailyPay: assign.dailyPay,
                status: assign.status,
              });
              if (assign.status === 'APPROVED') {
                dayAmount += assign.dailyPay;
              }
            }
          }
        }

        dailyData[d] = {
          amount: dayAmount,
          jobs: dayAssignments,
        };

        if (dayAmount > 0) {
          totalVariablePay += dayAmount;
          totalWorkDays += 1;
        }
      }

      const totalSalary = fixedSalary + totalVariablePay + totalDirectPayout;

      return {
        userId: user.id,
        name: user.name,
        role: user.role,
        department: user.department,
        bankNumber: user.bankNumber,
        bankName: user.bankName,
        bankHolder: user.bankHolder,
        fixedSalary,
        dailyData,
        totalWorkDays,
        totalVariablePay,
        directPayouts: userDirectPayouts,
        totalDirectPayout,
        totalSalary,
        payoutSource,
        delegateNote,
      };
    });

    // Summary calculations
    const totalFixedSalary = matrixRows.reduce((sum, r) => sum + r.fixedSalary, 0);
    const totalVariableSalary = matrixRows.reduce((sum, r) => sum + r.totalVariablePay, 0);
    const totalDirectSalary = matrixRows.reduce((sum, r) => sum + r.totalDirectPayout, 0);
    const grandTotal = totalFixedSalary + totalVariableSalary + totalDirectSalary;

    return {
      period,
      month,
      year,
      daysInMonth,
      days,
      rows: matrixRows,
      summary: {
        totalFixedSalary,
        totalVariableSalary,
        totalDirectSalary,
        grandTotal,
        totalMembers: matrixRows.length,
        totalActiveJobs: jobs.length,
      },
      payoutRoutings: period.payoutRoutings,
      jobs: jobs.map((j) => ({
        id: j.id,
        title: j.title,
        date: j.date,
        shiftTime: j.shiftTime,
        location: j.location,
        assignments: j.assignments.map((a) => ({
          userId: a.userId,
          dailyPay: a.dailyPay,
          roleTitle: a.roleTitle,
          role: a.role,
          status: a.status,
        })),
      })),
    };
  }

  async updateFixedSalary(periodId: string, userId: string, fixedSalary: number, payoutSource?: string, delegateNote?: string) {
    return this.prisma.userPeriodSalary.upsert({
      where: {
        periodId_userId: { periodId, userId },
      },
      update: {
        fixedSalary,
        payoutSource: payoutSource || undefined,
        delegateNote: delegateNote || undefined,
      },
      create: {
        periodId,
        userId,
        fixedSalary,
        payoutSource: payoutSource || 'Tâm chuyển',
        delegateNote: delegateNote || '',
      },
    });
  }

  async addDirectPayout(periodId: string, userId: string, amount: number, reason: string, date?: string) {
    return this.prisma.directPayout.create({
      data: {
        periodId,
        userId,
        amount,
        reason,
        date: date || new Date().toISOString().split('T')[0],
      },
    });
  }

  async deleteDirectPayout(id: string) {
    return this.prisma.directPayout.delete({ where: { id } });
  }

  async createPayoutRouting(periodId: string, sourceName: string, totalAmount: number, delegateRecipient: string, note?: string) {
    return this.prisma.payoutRouting.create({
      data: {
        periodId,
        sourceName,
        totalAmount,
        delegateRecipient,
        note,
      },
    });
  }

  async updatePayoutRouting(id: string, data: any) {
    return this.prisma.payoutRouting.update({
      where: { id },
      data,
    });
  }

  async deletePayoutRouting(id: string) {
    return this.prisma.payoutRouting.delete({ where: { id } });
  }

  async exportExcel(month: number, year: number, filterUserId?: string): Promise<Buffer> {
    const matrixData = await this.getMatrix(month, year, undefined, filterUserId);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hệ Thống Chấm Công UTH-TV';
    workbook.created = new Date();

    // 1. Sheet Bảng Lương Ma Trận
    const sheet = workbook.addWorksheet(`Bảng Lương T${month}-${year}`);

    // Title rows
    sheet.mergeCells('A1:AJ1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = filterUserId 
      ? `TRƯỜNG ĐẠI HỌC GIAO THÔNG VẬN TẢI TP.HCM - KÊNH TRUYỀN THÔNG UTH-TV`
      : `TRƯỜNG ĐẠI HỌC GIAO THÔNG VẬN TẢI TP.HCM - KÊNH TRUYỀN THÔNG UTH-TV`;
    titleCell.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF002B49' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 25;

    sheet.mergeCells('A2:AJ2');
    const subCell = sheet.getCell('A2');
    subCell.value = filterUserId
      ? `BẢNG LƯƠNG CÁ NHÂN THÁNG ${month < 10 ? '0' + month : month}/${year}`
      : `BẢNG TỔNG HỢP CHẤM CÔNG THEO JOB VÀ DUAL-SALARY THÁNG ${month < 10 ? '0' + month : month}/${year}`;
    subCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00529B' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 30;

    // Table Header
    const headerRowValues = [
      'STT',
      'Họ và Tên Nhân Sự',
      'Khối Chuyên Môn',
      'Lương Cứng (Fixed)',
      ...matrixData.days.map(d => `Ngày ${d}`),
      'Tổng Ngày',
      'Tổng Phát Sinh (Variable)',
      'Thưởng / Chi Khác',
      'TỔNG LƯƠNG THÁNG',
      'Nguồn Chi / Ghi Chú Chi Trả',
      'Số Tài Khoản',
      'Ngân Hàng',
    ];

    const headerRow = sheet.addRow(headerRowValues);
    headerRow.height = 28;
    headerRow.eachCell(cell => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00529B' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    // Populate Data Rows
    matrixData.rows.forEach((r, idx) => {
      const rowValues = [
        idx + 1,
        r.name,
        r.department,
        r.fixedSalary,
        ...matrixData.days.map(d => r.dailyData[d]?.amount || 0),
        r.totalWorkDays,
        r.totalVariablePay,
        r.totalDirectPayout,
        r.totalSalary,
        r.delegateNote ? `${r.payoutSource} (${r.delegateNote})` : r.payoutSource,
        r.bankNumber || '',
        r.bankName || '',
      ];

      const dataRow = sheet.addRow(rowValues);
      dataRow.height = 22;

      dataRow.eachCell((cell, colNumber) => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        // Alignments & Formats
        if (colNumber === 1 || colNumber === 3) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colNumber === 2) {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
          cell.font = { bold: true };
        } else if (
          colNumber === 4 || // Fixed salary
          (colNumber >= 5 && colNumber <= 4 + matrixData.days.length) || // Days
          colNumber === 5 + matrixData.days.length + 1 || // Variable pay
          colNumber === 5 + matrixData.days.length + 2 || // Direct payout
          colNumber === 5 + matrixData.days.length + 3 // Total salary
        ) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0 "VNĐ"';
          if (colNumber === 5 + matrixData.days.length + 3) {
            cell.font = { bold: true, color: { argb: 'FF00529B' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F7FF' } };
          }
        } else {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      });
    });

    // Summary Row
    const summaryRowValues = [
      '',
      'TỔNG CỘNG TOÀN BỘ KỲ LƯƠNG',
      '',
      matrixData.summary.totalFixedSalary,
      ...matrixData.days.map(d => {
        return matrixData.rows.reduce((sum, r) => sum + (r.dailyData[d]?.amount || 0), 0);
      }),
      '',
      matrixData.summary.totalVariableSalary,
      matrixData.summary.totalDirectSalary,
      matrixData.summary.grandTotal,
      '',
      '',
      '',
    ];

    const sumRow = sheet.addRow(summaryRowValues);
    sumRow.height = 26;
    sumRow.eachCell((cell, colNumber) => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF002B49' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3C4' } }; // Light gold
      cell.border = {
        top: { style: 'medium' },
        left: { style: 'thin' },
        bottom: { style: 'medium' },
        right: { style: 'thin' },
      };
      if (
        colNumber === 4 ||
        (colNumber >= 5 && colNumber <= 4 + matrixData.days.length) ||
        colNumber === 5 + matrixData.days.length + 1 ||
        colNumber === 5 + matrixData.days.length + 2 ||
        colNumber === 5 + matrixData.days.length + 3
      ) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0 "VNĐ"';
      }
    });

    // Column widths
    sheet.getColumn(1).width = 6;
    sheet.getColumn(2).width = 24;
    sheet.getColumn(3).width = 16;
    sheet.getColumn(4).width = 16;
    for (let i = 0; i < matrixData.days.length; i++) {
      sheet.getColumn(5 + i).width = 14;
    }
    const offset = 5 + matrixData.days.length;
    sheet.getColumn(offset).width = 12;
    sheet.getColumn(offset + 1).width = 22;
    sheet.getColumn(offset + 2).width = 18;
    sheet.getColumn(offset + 3).width = 24;
    sheet.getColumn(offset + 4).width = 32;
    sheet.getColumn(offset + 5).width = 18;
    sheet.getColumn(offset + 6).width = 18;

    // 2. Sheet Luồng Chuyển Tiền Ủy Quyền (Payout Routing)
    const routingSheet = workbook.addWorksheet('Luồng Chi Trả Ủy Quyền');
    routingSheet.mergeCells('A1:E1');
    const rTitle = routingSheet.getCell('A1');
    rTitle.value = `BẢNG THEO DÕI GOM CHUYỂN TIỀN ỦY QUYỀN (PAYOUT ROUTING)`;
    rTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    rTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00529B' } };
    rTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    routingSheet.getRow(1).height = 28;

    const rHeader = routingSheet.addRow(['STT', 'Nguồn Chi Trả', 'Tổng Tiền Chuyển', 'Đại Diện Nhận Gom', 'Ghi Chú Chi Tiết']);
    rHeader.height = 24;
    rHeader.eachCell(cell => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF002B49' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });

    matrixData.payoutRoutings.forEach((pr, idx) => {
      const row = routingSheet.addRow([
        idx + 1,
        pr.sourceName,
        pr.totalAmount,
        pr.delegateRecipient,
        pr.note || '',
      ]);
      row.height = 22;
      row.eachCell((cell, colNum) => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
        if (colNum === 3) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0 "VNĐ"';
          cell.font = { bold: true };
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
        }
      });
    });

    routingSheet.getColumn(1).width = 8;
    routingSheet.getColumn(2).width = 20;
    routingSheet.getColumn(3).width = 22;
    routingSheet.getColumn(4).width = 25;
    routingSheet.getColumn(5).width = 45;

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
