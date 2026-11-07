import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService) {}

  async getCampaigns() {
    return this.prisma.campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { jobs: true } },
      },
    });
  }

  async createCampaign(data: { name: string; code?: string; description?: string; startDate?: string; endDate?: string }) {
    return this.prisma.campaign.create({ data });
  }

  async getJobs(params: { month?: number; year?: number; date?: string; campaignId?: string; userId?: string }, requestUser?: any) {
    const where: any = {};
    if (params.date) {
      where.date = params.date;
    } else if (params.month && params.year) {
      const monthStr = params.month < 10 ? `0${params.month}` : `${params.month}`;
      where.date = { startsWith: `${params.year}-${monthStr}` };
    }
    if (params.campaignId) {
      where.campaignId = params.campaignId;
    }
    if (params.userId) {
      where.assignments = {
        some: {
          userId: params.userId,
        },
      };
    }

    const jobs = await this.prisma.job.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: {
        campaign: true,
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                department: true,
                role: true,
              },
            },
          },
        },
        deviceAssignments: {
          include: {
            device: true,
            operator: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });
    
    // Filter assignments based on user role
    if (requestUser && requestUser.role !== 'ADMIN') {
      // Non-admin users only see their own assignments
      return jobs.map(job => ({
        ...job,
        assignments: job.assignments.filter(a => a.userId === requestUser.id),
      }));
    }
    
    return jobs;
  }

  async getJobById(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        campaign: true,
        assignments: {
          include: {
            user: true,
          },
        },
        deviceAssignments: {
          include: {
            device: true,
            operator: true,
          },
        },
      },
    });
    if (!job) throw new NotFoundException('Không tìm thấy Job!');
    return job;
  }

  async createJob(data: {
    title: string;
    date: string;
    campaignId?: string;
    location?: string;
    shiftTime?: string;
    description?: string;
    status?: string;
    createdById?: string;
    assignments?: Array<{
      userId: string;
      role: string;
      roleTitle?: string;
      dailyPay: number;
    }>;
  }) {
    const { assignments, ...jobData } = data;
    const job = await this.prisma.job.create({
      data: {
        ...jobData,
        status: data.status || 'COMPLETED',
      },
    });

    if (assignments && assignments.length > 0) {
      for (const a of assignments) {
        await this.prisma.jobAssignment.create({
          data: {
            jobId: job.id,
            userId: a.userId,
            role: a.role,
            roleTitle: a.roleTitle || a.role,
            dailyPay: Number(a.dailyPay) || 0,
            status: 'APPROVED',
          },
        });
      }
    }

    return this.getJobById(job.id);
  }

  async updateJob(id: string, data: any) {
    const { assignments, ...jobData } = data;
    await this.prisma.job.update({
      where: { id },
      data: jobData,
    });
    return this.getJobById(id);
  }

  async deleteJob(id: string) {
    return this.prisma.job.delete({ where: { id } });
  }

  async assignUser(jobId: string, data: { userId: string; role: string; roleTitle?: string; dailyPay: number; notes?: string }) {
    return this.prisma.jobAssignment.create({
      data: {
        jobId,
        userId: data.userId,
        role: data.role,
        roleTitle: data.roleTitle || data.role,
        dailyPay: Number(data.dailyPay) || 0,
        notes: data.notes,
        status: 'APPROVED',
      },
      include: {
        user: true,
      },
    });
  }

  async updateAssignment(id: string, data: { role?: string; roleTitle?: string; dailyPay?: number; status?: string; notes?: string }) {
    return this.prisma.jobAssignment.update({
      where: { id },
      data: {
        role: data.role,
        roleTitle: data.roleTitle,
        dailyPay: data.dailyPay !== undefined ? Number(data.dailyPay) : undefined,
        status: data.status,
        notes: data.notes,
      },
      include: {
        user: true,
      },
    });
  }

  async removeAssignment(id: string) {
    return this.prisma.jobAssignment.delete({ where: { id } });
  }
}
