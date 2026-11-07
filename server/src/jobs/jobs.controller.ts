import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('jobs')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class JobsController {
  constructor(private jobsService: JobsService) {}

  @Get('campaigns')
  async getCampaigns() {
    return this.jobsService.getCampaigns();
  }

  @Post('campaigns')
  async createCampaign(@Body() body: any) {
    return this.jobsService.createCampaign(body);
  }

  @Roles('ADMIN', 'EMPLOYEE', 'TEAM_LEAD')
  @Get()
  async getJobs(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('date') date?: string,
    @Query('campaignId') campaignId?: string,
    @Query('userId') userId?: string,
    @Request() req?: any,
  ) {
    const requestUser = req.user;
    
    // Non-admin users can only see their own jobs
    let effectiveUserId = userId;
    if (requestUser.role !== 'ADMIN') {
      effectiveUserId = requestUser.id;
    }
    
    return this.jobsService.getJobs({
      month: month ? parseInt(month, 10) : undefined,
      year: year ? parseInt(year, 10) : undefined,
      date,
      campaignId,
      userId: effectiveUserId,
    }, requestUser);
  }

  @Get(':id')
  async getJobById(@Param('id') id: string) {
    return this.jobsService.getJobById(id);
  }

  @Roles('ADMIN', 'TEAM_LEAD')
  @Post()
  async createJob(@Body() body: any) {
    return this.jobsService.createJob(body);
  }

  @Roles('ADMIN', 'TEAM_LEAD')
  @Put(':id')
  async updateJob(@Param('id') id: string, @Body() body: any) {
    return this.jobsService.updateJob(id, body);
  }

  @Roles('ADMIN')
  @Delete(':id')
  async deleteJob(@Param('id') id: string) {
    return this.jobsService.deleteJob(id);
  }

  @Roles('ADMIN', 'TEAM_LEAD')
  @Post(':id/assignments')
  async assignUser(@Param('id') jobId: string, @Body() body: any) {
    return this.jobsService.assignUser(jobId, body);
  }

  @Roles('ADMIN', 'TEAM_LEAD')
  @Put('assignments/:id')
  async updateAssignment(@Param('id') id: string, @Body() body: any) {
    return this.jobsService.updateAssignment(id, body);
  }

  @Roles('ADMIN', 'TEAM_LEAD')
  @Delete('assignments/:id')
  async removeAssignment(@Param('id') id: string) {
    return this.jobsService.removeAssignment(id);
  }
}
