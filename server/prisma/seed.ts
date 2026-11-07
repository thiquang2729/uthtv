import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Xóa toàn bộ dữ liệu cũ ---');
  await prisma.auditLog.deleteMany();
  await prisma.deviceAssignment.deleteMany();
  await prisma.device.deleteMany();
  await prisma.jobAssignment.deleteMany();
  await prisma.job.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.directPayout.deleteMany();
  await prisma.payoutRouting.deleteMany();
  await prisma.userPeriodSalary.deleteMany();
  await prisma.salaryPeriod.deleteMany();
  await prisma.user.deleteMany();

  // Mật khẩu: admin123
  const hashedPassword = await bcrypt.hash('admin123', 10);

  console.log('--- Tạo tài khoản Admin duy nhất ---');
  const admin = await prisma.user.create({
    data: {
      email: 'admin@uth.edu.vn',
      password: hashedPassword,
      name: 'Administrator',
      role: 'ADMIN',
      department: 'MANAGEMENT',
      phone: '0901234567',
      bankNumber: '1029384756',
      bankName: 'Vietcombank',
      bankHolder: 'ADMINISTRATOR',
      baseSalary: 0,
    },
  });

  console.log('✅ Tạo thành công tài khoản Admin:');
  console.log('   Email: admin@uth.edu.vn');
  console.log('   Password: admin123');
  console.log('   Tên: Administrator');
  
  console.log('=== HOÀN TẤT ===');
}

main()
  .catch((e) => {
    console.error('Lỗi seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
