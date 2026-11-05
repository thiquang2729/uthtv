import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { DevicesService } from './devices.service';

@Controller('devices')
export class DevicesController {
  constructor(private devicesService: DevicesService) {}

  @Get()
  async getAllDevices() {
    return this.devicesService.getAllDevices();
  }

  @Get('assignments')
  async getAssignments() {
    return this.devicesService.getRecentAssignments();
  }

  @Get(':id')
  async getDeviceById(@Param('id') id: string) {
    return this.devicesService.getDeviceById(id);
  }

  @Post()
  async createDevice(@Body() body: any) {
    return this.devicesService.createDevice(body);
  }

  @Put(':id')
  async updateDevice(@Param('id') id: string, @Body() body: any) {
    return this.devicesService.updateDevice(id, body);
  }

  @Delete(':id')
  async deleteDevice(@Param('id') id: string) {
    return this.devicesService.deleteDevice(id);
  }

  @Post('assign')
  async assignDevice(@Body() body: any) {
    return this.devicesService.assignDevice(body);
  }

  @Put('assignments/:id/return')
  async returnDevice(@Param('id') id: string, @Body() body: any) {
    return this.devicesService.returnDevice(id, body);
  }
}
