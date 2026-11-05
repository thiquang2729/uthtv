import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DevicesService {
  constructor(private prisma: PrismaService) {}

  async getAllDevices() {
    return this.prisma.device.findMany({
      orderBy: [{ ownership: 'asc' }, { code: 'asc' }],
      include: {
        owner: {
          select: { id: true, name: true, phone: true },
        },
        assignments: {
          where: { status: 'BORROWED' },
          include: {
            job: true,
            operator: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  async getDeviceById(id: string) {
    const device = await this.prisma.device.findUnique({
      where: { id },
      include: {
        owner: true,
        assignments: {
          include: { job: true, operator: true },
          orderBy: { borrowDate: 'desc' },
        },
      },
    });
    if (!device) throw new NotFoundException('Không tìm thấy thiết bị!');
    return device;
  }

  async createDevice(data: {
    code: string;
    name: string;
    category: string;
    ownership: string;
    ownerId?: string;
    ownerName?: string;
    specs?: string;
    notes?: string;
    status?: string;
  }) {
    const existing = await this.prisma.device.findUnique({ where: { code: data.code } });
    if (existing) {
      throw new BadRequestException(`Mã thiết bị '${data.code}' đã tồn tại!`);
    }

    return this.prisma.device.create({
      data: {
        ...data,
        status: data.status || 'AVAILABLE',
      },
    });
  }

  async updateDevice(id: string, data: any) {
    return this.prisma.device.update({
      where: { id },
      data,
    });
  }

  async deleteDevice(id: string) {
    return this.prisma.device.delete({ where: { id } });
  }

  // Device assignment with overlap conflict detection (SRS 3.2)
  async assignDevice(data: {
    jobId: string;
    deviceId: string;
    operatorId: string;
    borrowDate: string;
    returnDate?: string;
    shiftTime?: string;
    handoverNote?: string;
  }) {
    // Check if the device is already assigned on the same date with active BORROWED status
    const existingAssignments = await this.prisma.deviceAssignment.findMany({
      where: {
        deviceId: data.deviceId,
        borrowDate: data.borrowDate,
        status: 'BORROWED',
      },
      include: {
        job: true,
        operator: true,
        device: true,
      },
    });

    // Check for conflict
    if (existingAssignments.length > 0) {
      const conflict = existingAssignments[0];
      // If time overlaps or same day
      const conflictWarning = `CẢNH BÁO TRÙNG LỊCH: Thiết bị '${conflict.device.name}' (${conflict.device.code}) đã được xếp cho Job '${conflict.job.title}' vào ngày ${data.borrowDate} (Phụ trách: ${conflict.operator.name}, Khung giờ: ${conflict.shiftTime || 'Cả ngày'})!`;
      
      // We can allow assignment with conflict flag or reject depending on parameter
      // But to be helpful, let's create it and update device status, but return the conflict warning in response!
      const assignment = await this.prisma.deviceAssignment.create({
        data: {
          jobId: data.jobId,
          deviceId: data.deviceId,
          operatorId: data.operatorId,
          borrowDate: data.borrowDate,
          returnDate: data.returnDate || data.borrowDate,
          shiftTime: data.shiftTime,
          handoverNote: data.handoverNote ? `${data.handoverNote} [CẢNH BÁO TRÙNG LỊCH]` : `[CẢNH BÁO TRÙNG LỊCH]`,
          status: 'BORROWED',
        },
        include: {
          job: true,
          operator: true,
          device: true,
        },
      });

      await this.prisma.device.update({
        where: { id: data.deviceId },
        data: { status: 'IN_USE' },
      });

      return {
        ...assignment,
        hasConflict: true,
        conflictWarning,
      };
    }

    const assignment = await this.prisma.deviceAssignment.create({
      data: {
        jobId: data.jobId,
        deviceId: data.deviceId,
        operatorId: data.operatorId,
        borrowDate: data.borrowDate,
        returnDate: data.returnDate || data.borrowDate,
        shiftTime: data.shiftTime,
        handoverNote: data.handoverNote,
        status: 'BORROWED',
      },
      include: {
        job: true,
        operator: true,
        device: true,
      },
    });

    await this.prisma.device.update({
      where: { id: data.deviceId },
      data: { status: 'IN_USE' },
    });

    return {
      ...assignment,
      hasConflict: false,
    };
  }

  async returnDevice(assignmentId: string, data: { returnNote?: string; deviceCondition?: string }) {
    const assignment = await this.prisma.deviceAssignment.update({
      where: { id: assignmentId },
      data: {
        status: 'RETURNED',
        returnDate: new Date().toISOString().split('T')[0],
        returnNote: data.returnNote,
      },
      include: {
        device: true,
      },
    });

    // Check if device has any other active borrowings
    const otherActive = await this.prisma.deviceAssignment.findFirst({
      where: {
        deviceId: assignment.deviceId,
        status: 'BORROWED',
      },
    });

    await this.prisma.device.update({
      where: { id: assignment.deviceId },
      data: {
        status: otherActive ? 'IN_USE' : data.deviceCondition === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE',
      },
    });

    return assignment;
  }

  async getRecentAssignments() {
    return this.prisma.deviceAssignment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        device: true,
        job: true,
        operator: {
          select: { id: true, name: true, phone: true },
        },
      },
    });
  }
}
