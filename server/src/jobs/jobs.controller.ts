import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { JobsService } from './jobs.service';

@Controller('jobs')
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

  @Get()
  async getJobs(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('date') date?: string,
    @Query('campaignId') campaignId?: string,
    @Query('userId') userId?: string,
  ) {
    return this.jobsService.getJobs({
      month: month ? parseInt(month, 10) : undefined,
      year: year ? parseInt(year, 10) : undefined,
      date,
      campaignId,
      userId,
    });
  }

  @Get(':id')
  async getJobById(@Param('id') id: string) {
    return this.jobsService.getJobById(id);
  }

  @Post()
  async createJob(@Body() body: any) {
    return this.jobsService.createJob(body);
  }

  @Put(':id')
  async updateJob(@Param('id') id: string, @Body() body: any) {
    return this.jobsService.updateJob(id, body);
  }

  @Delete(':id')
  async deleteJob(@Param('id') id: string) {
    return this.jobsService.deleteJob(id);
  }

  @Post(':id/assignments')
  async assignUser(@Param('id') jobId: string, @Body() body: any) {
    return this.jobsService.assignUser(jobId, body);
  }

  @Put('assignments/:id')
  async updateAssignment(@Param('id') id: string, @Body() body: any) {
    return this.jobsService.updateAssignment(id, body);
  }

  @Delete('assignments/:id')
  async removeAssignment(@Param('id') id: string) {
    return this.jobsService.removeAssignment(id);
  }
}
