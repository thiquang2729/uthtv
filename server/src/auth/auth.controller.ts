import { Controller, Post, Body, Get, Put, Param, UseGuards, Request, UnauthorizedException, Patch, ForbiddenException, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  @Post('login')
  async login(@Body() req: { email: string; password?: string }) {
    // If password provided, validate with bcrypt, otherwise support fast demo switch login
    let user;
    if (req.password) {
      user = await this.authService.validateUser(req.email, req.password);
      if (!user) {
        throw new UnauthorizedException('Email hoặc mật khẩu không chính xác!');
      }
    } else {
      // Demo login switch support
      const all = await this.authService.getAllUsers();
      user = all.find(u => u.email === req.email);
      if (!user) {
        throw new UnauthorizedException('Không tìm thấy tài khoản demo!');
      }
    }
    return this.authService.login(user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Request() req: any) {
    return req.user;
  }

  @Get('users')
  async getUsers() {
    return this.authService.getAllUsers();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN', 'EMPLOYEE', 'TEAM_LEAD')
  @Get('users/:userId')
  async getUser(@Param('userId') userId: string, @Request() req: any) {
    const requestUser = req.user;
    
    // Non-admin users can only access their own profile
    if (requestUser.role !== 'ADMIN' && userId !== requestUser.id) {
      throw new ForbiddenException('Bạn không có quyền truy cập thông tin này');
    }
    
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        phone: true,
        baseSalary: true,
        bankNumber: true,
        bankName: true,
        bankHolder: true,
        avatarUrl: true,
        bankQRCode: true,
        active: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    
    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng');
    }
    
    // Audit log
    await this.auditService.log(
      'VIEW_PROFILE',
      'User',
      userId,
      requestUser.id,
      requestUser.name,
      requestUser.role,
      `Viewed profile of ${user.name}`,
    );
    
    return user;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN', 'EMPLOYEE', 'TEAM_LEAD')
  @Patch('users/:userId')
  async updateUserProfile(@Param('userId') userId: string, @Body() data: any, @Request() req: any) {
    const requestUser = req.user;
    
    // Non-admin users can only update their own profile
    if (requestUser.role !== 'ADMIN' && userId !== requestUser.id) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa thông tin này');
    }
    
    // Validate phone format if provided
    if (data.phone && !/^[0-9]{10,11}$/.test(data.phone)) {
      throw new BadRequestException('Số điện thoại phải có 10-11 chữ số');
    }
    
    // Validate bank info if updating
    if (data.bankName || data.bankNumber || data.bankHolder) {
      if (!data.bankName || !data.bankNumber || !data.bankHolder) {
        throw new BadRequestException('Vui lòng điền đầy đủ thông tin ngân hàng');
      }
    }
    
    const result = await this.authService.updateUser(userId, data);
    
    // Audit log
    await this.auditService.log(
      'UPDATE_PROFILE',
      'User',
      userId,
      requestUser.id,
      requestUser.name,
      requestUser.role,
      `Updated profile fields: ${Object.keys(data).join(', ')}`,
    );
    
    return result;
  }

  @Post('users')
  async createUser(@Body() data: any) {
    return this.authService.createUser(data);
  }

  @Put('users/:id')
  async updateUser(@Param('id') id: string, @Body() data: any) {
    return this.authService.updateUser(id, data);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('change-password')
  async changePassword(@Body() body: { currentPassword: string; newPassword: string; passwordConfirmation: string }, @Request() req: any) {
    const { currentPassword, newPassword, passwordConfirmation } = body;
    
    // Validate all fields required
    if (!currentPassword || !newPassword || !passwordConfirmation) {
      throw new BadRequestException('Vui lòng điền đầy đủ thông tin');
    }
    
    // Validate new password length
    if (newPassword.length < 8) {
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 8 ký tự');
    }
    
    // Validate password confirmation matches
    if (newPassword !== passwordConfirmation) {
      throw new BadRequestException('Xác nhận mật khẩu không khớp');
    }
    
    const result = await this.authService.changePassword(req.user.id, currentPassword, newPassword);
    
    // Audit log
    await this.auditService.log(
      'CHANGE_PASSWORD',
      'User',
      req.user.id,
      req.user.id,
      req.user.name,
      req.user.role,
      'Changed password successfully',
    );
    
    return result;
  }
}

