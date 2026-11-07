import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && (await bcrypt.compare(pass, user.password))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any) {
    const payload = { email: user.email, sub: user.id, role: user.role, name: user.name };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        baseSalary: user.baseSalary,
        bankNumber: user.bankNumber,
        bankName: user.bankName,
        bankHolder: user.bankHolder,
      },
    };
  }

  async getAllUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        phone: true,
        avatarUrl: true,
        baseSalary: true,
        bankNumber: true,
        bankName: true,
        bankHolder: true,
        bankQRCode: true,
        active: true,
      },
      orderBy: [
        { role: 'asc' },
        { name: 'asc' },
      ],
    });
  }

  async updateUser(id: string, data: any) {
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        phone: true,
        avatarUrl: true,
        baseSalary: true,
        bankNumber: true,
        bankName: true,
        bankHolder: true,
        bankQRCode: true,
        active: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return updated;
  }

  async createUser(data: any) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new BadRequestException('Email đã tồn tại trong hệ thống!');
    }
    const hashedPassword = await bcrypt.hash(data.password || 'uth123456', 10);
    
    // Convert baseSalary to number
    const baseSalary = data.baseSalary ? parseFloat(data.baseSalary) : 0;
    
    return this.prisma.user.create({
      data: {
        ...data,
        password: hashedPassword,
        baseSalary,
      },
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    
    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng');
    }
    
    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }
    
    // Hash new password with bcrypt (min 10 rounds)
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
    
    return { message: 'Đổi mật khẩu thành công' };
  }
}
