import { Controller, Post, Body, Get, Put, Param, UseGuards, Request, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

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

  @Post('users')
  async createUser(@Body() data: any) {
    return this.authService.createUser(data);
  }

  @Put('users/:id')
  async updateUser(@Param('id') id: string, @Body() data: any) {
    return this.authService.updateUser(id, data);
  }
}
