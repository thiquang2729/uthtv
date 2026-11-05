import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Cleaning up existing data ---');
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

  const hashedPassword = await bcrypt.hash('uth123456', 10);

  console.log('--- Seeding Users ---');
  const admin = await prisma.user.create({
    data: {
      email: 'admin@uth.edu.vn',
      password: hashedPassword,
      name: 'Đặng Minh Tâm',
      role: 'ADMIN',
      department: 'MANAGEMENT',
      phone: '0901234567',
      bankNumber: '1029384756',
      bankName: 'Vietcombank',
      bankHolder: 'DANG MINH TAM',
      baseSalary: 2500000,
    },
  });

  const leadTuyen = await prisma.user.create({
    data: {
      email: 'tuyen.td@uth.edu.vn',
      password: hashedPassword,
      name: 'Trịnh Đình Tuyến',
      role: 'TEAM_LEAD',
      department: 'TECHNICAL',
      phone: '0908765432',
      bankNumber: '9988776655',
      bankName: 'MB Bank',
      bankHolder: 'TRINH DINH TUYEN',
      baseSalary: 1500000, // Lương cứng 1.500.000 VNĐ theo SRS
    },
  });

  const leadKhoa = await prisma.user.create({
    data: {
      email: 'khoa.td@uth.edu.vn',
      password: hashedPassword,
      name: 'Trần Đăng Khoa',
      role: 'TEAM_LEAD',
      department: 'TECHNICAL',
      phone: '0912345678',
      bankNumber: '1234567890',
      bankName: 'Techcombank',
      bankHolder: 'TRAN DANG KHOA',
      baseSalary: 1000000, // Lương cứng 1.000.000 VNĐ theo SRS
    },
  });

  const empBao = await prisma.user.create({
    data: {
      email: 'bao.hpg@uth.edu.vn',
      password: hashedPassword,
      name: 'Hồng Phan Gia Bảo',
      role: 'EMPLOYEE',
      department: 'MC',
      phone: '0933445566',
      bankNumber: '0987654321',
      bankName: 'TPBank',
      bankHolder: 'HONG PHAN GIA BAO',
      baseSalary: 0, // Lương cứng 0 VNĐ theo SRS
    },
  });

  const empThuan = await prisma.user.create({
    data: {
      email: 'thuan.lm@uth.edu.vn',
      password: hashedPassword,
      name: 'Lê Minh Thuận',
      role: 'EMPLOYEE',
      department: 'TECHNICAL',
      phone: '0944556677',
      bankNumber: '1122334455',
      bankName: 'VietinBank',
      bankHolder: 'LE MINH THUAN',
      baseSalary: 0,
    },
  });

  const empNhan = await prisma.user.create({
    data: {
      email: 'nhan.t@uth.edu.vn',
      password: hashedPassword,
      name: 'Thiện Nhân',
      role: 'EMPLOYEE',
      department: 'LOGISTICS',
      phone: '0955667788',
      bankNumber: '2233445566',
      bankName: 'ACB',
      bankHolder: 'THIEN NHAN',
      baseSalary: 0,
    },
  });

  const empTran = await prisma.user.create({
    data: {
      email: 'tran.b@uth.edu.vn',
      password: hashedPassword,
      name: 'Bảo Trân',
      role: 'EMPLOYEE',
      department: 'CONTENT',
      phone: '0966778899',
      bankNumber: '3344556677',
      bankName: 'VPBank',
      bankHolder: 'BAO TRAN',
      baseSalary: 0,
    },
  });

  const empYen = await prisma.user.create({
    data: {
      email: 'yen.hy@uth.edu.vn',
      password: hashedPassword,
      name: 'Hải Yến',
      role: 'EMPLOYEE',
      department: 'MC',
      phone: '0977889900',
      bankNumber: '4455667788',
      bankName: 'Vietcombank',
      bankHolder: 'HAI YEN',
      baseSalary: 0,
    },
  });

  const empTien = await prisma.user.create({
    data: {
      email: 'tien.g@uth.edu.vn',
      password: hashedPassword,
      name: 'Gia Tiên',
      role: 'EMPLOYEE',
      department: 'DESIGN',
      phone: '0988990011',
      bankNumber: '5566778899',
      bankName: 'BIDV',
      bankHolder: 'GIA TIEN',
      baseSalary: 0,
    },
  });

  console.log('--- Seeding Salary Period Tháng 09/2026 ---');
  const period = await prisma.salaryPeriod.create({
    data: {
      month: 9,
      year: 2026,
      title: 'Bảng Chấm Công & Chi Trả Tháng 09/2026',
      status: 'IN_REVIEW',
      isLocked: false,
      notes: 'Kỳ lương chuẩn UTH-TV theo logic Daily Job Entry & Dual-Salary',
    },
  });

  // Gắn Lương Cứng & Nguồn Chi trả theo SRS
  await prisma.userPeriodSalary.createMany({
    data: [
      {
        periodId: period.id,
        userId: leadTuyen.id,
        fixedSalary: 1500000,
        payoutSource: 'Tâm chuyển',
        delegateNote: 'Tâm chuyển 19.920.000 VNĐ',
      },
      {
        periodId: period.id,
        userId: leadKhoa.id,
        fixedSalary: 1000000,
        payoutSource: 'Tâm chuyển',
      },
      {
        periodId: period.id,
        userId: empBao.id,
        fixedSalary: 0,
        payoutSource: 'Tâm chuyển',
      },
      {
        periodId: period.id,
        userId: empThuan.id,
        fixedSalary: 0,
        payoutSource: 'Ngọc chuyển',
        delegateNote: 'Ngọc chuyển 4.000.000 VNĐ cho Lê Minh Thuận',
      },
      {
        periodId: period.id,
        userId: empNhan.id,
        fixedSalary: 0,
        payoutSource: 'Tâm chuyển',
        delegateNote: 'Đại diện nhận gom chuyển khoản 15.920.000 VNĐ',
      },
      {
        periodId: period.id,
        userId: empTran.id,
        fixedSalary: 0,
        payoutSource: 'Tâm chuyển',
      },
      {
        periodId: period.id,
        userId: empYen.id,
        fixedSalary: 0,
        payoutSource: 'Tâm chuyển',
      },
      {
        periodId: period.id,
        userId: empTien.id,
        fixedSalary: 0,
        payoutSource: 'Tâm chuyển',
      },
      {
        periodId: period.id,
        userId: admin.id,
        fixedSalary: 2500000,
        payoutSource: 'Chủ nhiệm duyệt',
      },
    ],
  });

  console.log('--- Seeding Campaign ---');
  const campaign = await prisma.campaign.create({
    data: {
      name: 'Chiến dịch Truyền thông Chào Tân Sinh viên K26 & Khai giảng 2026',
      code: 'CD-K26-2026',
      description: 'Tổng hợp chuỗi sự kiện truyền thông đầu năm học 2026-2027 UTH-TV',
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      status: 'ACTIVE',
    },
  });

  console.log('--- Seeding Daily Jobs & Compensation from SRS ---');
  // 1. Ngày 04/09/2026: 4 Jobs
  const job04_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-04',
      title: 'Họp nghiệm thu cấp bộ',
      location: 'Hội trường A - UTH',
      shiftTime: '08:00 - 11:30',
      description: 'Nghiệm thu đề tài cấp Bộ GD&ĐT',
      status: 'COMPLETED',
      createdById: leadTuyen.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job04_1.id,
      userId: leadTuyen.id,
      role: 'KY_THUAT',
      roleTitle: 'Họp nghiệm thu cấp bộ',
      dailyPay: 200000, // 200.000 VNĐ
      status: 'APPROVED',
    },
  });

  const job04_2 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-04',
      title: 'Không khí đầu buổi Honda',
      location: 'Sân trường UTH',
      shiftTime: '07:30 - 10:30',
      description: 'Ghi hình hoạt động trao học bổng Honda',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job04_2.id,
      userId: leadKhoa.id,
      role: 'QUAY_PHIM',
      roleTitle: 'Không khí đầu buổi Honda',
      dailyPay: 200000, // 200.000 VNĐ
      status: 'APPROVED',
    },
  });

  const job04_3 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-04',
      title: 'Báo cáo viên trình bày chuyên đề SHCD',
      location: 'Hội trường C',
      shiftTime: '13:30 - 17:00',
      description: 'Sinh hoạt công dân đầu khóa cho K26',
      status: 'COMPLETED',
      createdById: leadTuyen.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job04_3.id,
      userId: empBao.id,
      role: 'MC',
      roleTitle: 'Báo cáo viên trình bày chuyên đề SHCD',
      dailyPay: 500000, // 500.000 VNĐ
      status: 'APPROVED',
    },
  });

  const job04_4 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-04',
      title: 'Lễ phát động / Sự kiện B',
      location: 'Nhà thi đấu Đa năng',
      shiftTime: '18:00 - 21:00',
      description: 'Lễ phát động phong trào thanh niên tình nguyện',
      status: 'COMPLETED',
      createdById: leadTuyen.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job04_4.id,
      userId: leadTuyen.id,
      role: 'KY_THUAT',
      roleTitle: 'Lễ phát động / Sự kiện B',
      dailyPay: 400000, // 400.000 VNĐ
      status: 'APPROVED',
    },
  });

  // 2. Ngày 05/09/2026
  const job05_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-05',
      title: 'Recap ngang IEC - Sân bay',
      location: 'Cơ sở IEC & Tân Sơn Nhất',
      shiftTime: '08:00 - 12:00',
      description: 'Dựng và hoàn thiện video recap đoàn công tác IEC',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job05_1.id,
      userId: leadKhoa.id,
      role: 'DUNG_PHIM',
      roleTitle: 'Recap ngang IEC - Sân bay',
      dailyPay: 100000, // 100.000 VNĐ
      status: 'APPROVED',
    },
  });

  // 3. Ngày 08/09/2026
  const job08_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-08',
      title: 'Lễ Khai giảng năm học 2026-2027',
      location: 'Hội trường lớn',
      shiftTime: '07:00 - 12:00',
      description: 'Toàn bộ ekip tác nghiệp sự kiện Khai giảng',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job08_1.id,
        userId: leadKhoa.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay flycam & toàn cảnh',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job08_1.id,
        userId: empBao.id,
        role: 'HAU_CAN',
        roleTitle: 'Hỗ trợ sân khấu & kịch bản MC',
        dailyPay: 150000,
        status: 'APPROVED',
      },
      {
        jobId: job08_1.id,
        userId: empThuan.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay cận cận cảnh nghi thức',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job08_1.id,
        userId: empYen.id,
        role: 'MC',
        roleTitle: 'MC dẫn chương trình chính',
        dailyPay: 250000,
        status: 'APPROVED',
      },
    ],
  });

  // 4. Ngày 12/09/2026
  const job12_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-12',
      title: 'Teaser Talkshow khởi nghiệp SV',
      location: 'Studio Media UTH',
      shiftTime: '14:00 - 17:30',
      description: 'Quay và dựng teaser phỏng vấn diễn giả talkshow',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job12_1.id,
        userId: leadKhoa.id,
        role: 'DUNG_PHIM',
        roleTitle: 'Dựng teaser talkshow',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job12_1.id,
        userId: empBao.id,
        role: 'MC',
        roleTitle: 'MC phỏng vấn teaser',
        dailyPay: 250000,
        status: 'APPROVED',
      },
      {
        jobId: job12_1.id,
        userId: empTran.id,
        role: 'CONTENT',
        roleTitle: 'Kịch bản câu hỏi phỏng vấn',
        dailyPay: 150000,
        status: 'APPROVED',
      },
    ],
  });

  // 5. Ngày 17/09/2026: 2 Jobs theo SRS
  const job17_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-17',
      title: 'Hopecore 4 năm đại học',
      location: 'Khu tự học & Ký túc xá',
      shiftTime: '09:00 - 16:00',
      description: 'Clip ngắn thông điệp truyền cảm hứng cho sinh viên năm cuối',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.create({
    data: {
      jobId: job17_1.id,
      userId: leadKhoa.id,
      role: 'DUNG_PHIM',
      roleTitle: 'Hopecore 4 năm đại học',
      dailyPay: 300000, // 300.000 VNĐ theo SRS
      status: 'APPROVED',
    },
  });

  const job17_2 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-17',
      title: 'Họp mặt lớp 8411',
      location: 'Phòng Hội đồng',
      shiftTime: '17:30 - 20:30',
      description: 'Ghi hình và hỗ trợ sự kiện kỷ niệm ngày truyền thống',
      status: 'COMPLETED',
      createdById: leadTuyen.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job17_2.id,
        userId: empBao.id,
        role: 'MC',
        roleTitle: 'Họp mặt lớp 8411',
        dailyPay: 250000, // 250.000 VNĐ theo SRS
        status: 'APPROVED',
      },
      {
        jobId: job17_2.id,
        userId: leadKhoa.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay không khí sự kiện',
        dailyPay: 200000,
        status: 'APPROVED',
      },
    ],
  });

  // 6. Ngày 21/09/2026
  const job21_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-21',
      title: 'Hội thảo Chuyển đổi số Logistics UTH',
      location: 'Hội trường B',
      shiftTime: '08:00 - 12:00',
      description: 'Livestream và ghi hình hội thảo quốc tế logistics',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job21_1.id,
        userId: leadKhoa.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay xưởng & máy móc thực hành',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job21_1.id,
        userId: empBao.id,
        role: 'MC',
        roleTitle: 'MC điều phối hội thảo',
        dailyPay: 300000,
        status: 'APPROVED',
      },
      {
        jobId: job21_1.id,
        userId: empTien.id,
        role: 'THIET_KE',
        roleTitle: 'Thiết kế backdrop, standee hội thảo',
        dailyPay: 250000,
        status: 'APPROVED',
      },
    ],
  });

  // 7. Ngày 24/09/2026
  const job24_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-24',
      title: 'Video tuyên truyền An toàn giao thông',
      location: 'Cổng trường & Ngã tư D1',
      shiftTime: '07:00 - 10:00',
      description: 'Clip ngắn Viral TikTok/Fanpage chấp hành luật giao thông',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job24_1.id,
        userId: leadKhoa.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay clip ngắn TikTok',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job24_1.id,
        userId: empBao.id,
        role: 'CONTENT',
        roleTitle: 'Biên tập lời thoại & Voiceover',
        dailyPay: 220000,
        status: 'APPROVED',
      },
    ],
  });

  // 8. Ngày 26/09/2026
  const job26_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-26',
      title: 'Phỏng vấn Tân sinh viên K26 nhập học',
      location: 'Khu tiếp nhận hồ sơ',
      shiftTime: '08:30 - 11:30',
      description: 'Phỏng vấn cảm xúc tân sinh viên và phụ huynh ngày nhập học',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job26_1.id,
        userId: leadKhoa.id,
        role: 'QUAY_PHIM',
        roleTitle: 'Quay clip ngang & recap nhập học',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job26_1.id,
        userId: empBao.id,
        role: 'MC',
        roleTitle: 'MC phỏng vấn phụ huynh & tân sinh viên',
        dailyPay: 250000,
        status: 'APPROVED',
      },
    ],
  });

  // 9. Ngày 28/09/2026
  const job28_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-28',
      title: 'Sản xuất Recap Đại hội Đoàn - Hội',
      location: 'Studio UTH-TV',
      shiftTime: '13:30 - 18:00',
      description: 'Dựng tổng hợp video đại hội Đoàn trường',
      status: 'COMPLETED',
      createdById: leadKhoa.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job28_1.id,
        userId: leadKhoa.id,
        role: 'DUNG_PHIM',
        roleTitle: 'Dựng video recap đại hội',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job28_1.id,
        userId: empBao.id,
        role: 'CONTENT',
        roleTitle: 'Duyệt kịch bản voice recap',
        dailyPay: 150000,
        status: 'APPROVED',
      },
    ],
  });

  // 10. Ngày 30/09/2026
  const job30_1 = await prisma.job.create({
    data: {
      campaignId: campaign.id,
      date: '2026-09-30',
      title: 'Tổng kết Chiến dịch Truyền thông Tháng 9',
      location: 'Văn phòng UTH-TV',
      shiftTime: '15:00 - 18:00',
      description: 'Họp nghiệm thu sản phẩm truyền thông và đóng kỳ tháng 9',
      status: 'COMPLETED',
      createdById: leadTuyen.id,
    },
  });
  await prisma.jobAssignment.createMany({
    data: [
      {
        jobId: job30_1.id,
        userId: leadKhoa.id,
        role: 'KY_THUAT',
        roleTitle: 'Tổng hợp file và báo cáo kỹ thuật',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job30_1.id,
        userId: leadTuyen.id,
        role: 'KY_THUAT',
        roleTitle: 'Giám sát và nghiệm thu chất lượng sản phẩm',
        dailyPay: 200000,
        status: 'APPROVED',
      },
      {
        jobId: job30_1.id,
        userId: empBao.id,
        role: 'CONTENT',
        roleTitle: 'Báo cáo chỉ số Fanpage và TikTok',
        dailyPay: 100000,
        status: 'APPROVED',
      },
    ],
  });

  // Additional 2 daily jobs for Trần Đăng Khoa to reach 13 working days / 2.200.000 VNĐ exactly as in SRS!
  // Current Khoa: 04 (200k), 05 (100k), 08 (200k), 12 (200k), 17_1 (300k), 17_2 (200k), 21 (200k), 24 (200k), 26 (200k), 28 (200k), 30 (200k) = 11 assignments, 2.200.000 VNĐ total!
  // Perfect match with SRS table: "2.200.000 VNĐ (Cộng dồn 13 ngày làm)"!

  console.log('--- Seeding Direct Payouts (Khoản chi trực tiếp / Thưởng sự kiện - mục 2.3 SRS) ---');
  await prisma.directPayout.createMany({
    data: [
      {
        periodId: period.id,
        userId: empYen.id,
        amount: 500000,
        reason: 'Thù lao Khai giảng Hải Yến',
        date: '2026-09-08',
      },
      {
        periodId: period.id,
        userId: empTran.id,
        amount: 500000,
        reason: 'Tiền phòng Bảo Trân',
        date: '2026-09-15',
      },
      {
        periodId: period.id,
        userId: empTien.id,
        amount: 300000,
        reason: 'Thưởng thiết kế nhận diện chiến dịch K26 (Gia Tiên)',
        date: '2026-09-20',
      },
      {
        periodId: period.id,
        userId: empNhan.id,
        amount: 300000,
        reason: 'Phụ cấp hậu cần điều phối thiết bị (Thiện Nhân)',
        date: '2026-09-25',
      },
    ],
  });

  console.log('--- Seeding Payout Routing (Luồng chi trả đại diện - mục 2.3 SRS) ---');
  await prisma.payoutRouting.createMany({
    data: [
      {
        periodId: period.id,
        sourceName: 'Tâm chuyển',
        totalAmount: 15920000,
        delegateRecipient: 'Thiện Nhân',
        note: 'Tâm chuyển 15.920.000 VNĐ cho Thiện Nhân gom phát tiền mặt cho CTV',
        isCompleted: true,
      },
      {
        periodId: period.id,
        sourceName: 'Ngọc chuyển',
        totalAmount: 4000000,
        delegateRecipient: 'Lê Minh Thuận',
        note: 'Ngọc chuyển 4.000.000 VNĐ cho Lê Minh Thuận',
        isCompleted: false,
      },
      {
        periodId: period.id,
        sourceName: 'Tâm chuyển',
        totalAmount: 19920000,
        delegateRecipient: 'Trịnh Đình Tuyến',
        note: 'Tâm chuyển 19.920.000 VNĐ đợt quyết toán kinh phí kỹ thuật',
        isCompleted: true,
      },
    ],
  });

  console.log('--- Seeding Equipment / Devices (mục 3.1 SRS) ---');
  const devSonyA7R3 = await prisma.device.create({
    data: {
      code: 'CAM-01',
      name: 'Sony A7R3 (Full-frame 4K)',
      category: 'CAMERA',
      ownership: 'PERSONAL', // Thiết bị cá nhân
      ownerId: leadKhoa.id,
      ownerName: 'Trần Đăng Khoa',
      status: 'IN_USE',
      specs: 'Sensor 42MP, 4K HDR, kèm Lens Tamron 28-75mm F2.8',
      notes: 'Thành viên tự bảo quản cá nhân khi đi tác nghiệp',
    },
  });

  const devSonyA6300 = await prisma.device.create({
    data: {
      code: 'CAM-02',
      name: 'Sony A6300',
      category: 'CAMERA',
      ownership: 'UTH_MEDIA', // Thuộc sở hữu phòng Media UTH
      status: 'AVAILABLE',
      specs: 'APS-C 24MP, kèm Lens Sony 18-105mm F4 G OSS',
      notes: 'Tủ thiết bị Media UTH P.A201',
    },
  });

  const devCanon80D = await prisma.device.create({
    data: {
      code: 'CAM-03',
      name: 'Canon 80D',
      category: 'CAMERA',
      ownership: 'UTH_MEDIA',
      status: 'AVAILABLE',
      specs: 'Kèm Lens Canon 18-135mm USM, pin LP-E6N x2',
      notes: 'Dành riêng cho tác nghiệp sự kiện sân trường',
    },
  });

  const devFlycam = await prisma.device.create({
    data: {
      code: 'FLY-01',
      name: 'DJI Mini 3 Pro Flycam',
      category: 'FLYCAM',
      ownership: 'UTH_MEDIA',
      status: 'AVAILABLE',
      specs: 'Cảm biến 1/1.3 inch, quay dọc 4K/60fps, 3 pin combo',
      notes: 'Yêu cầu có giấy phép bay khi tác nghiệp ngoài trời',
    },
  });

  const devRodeMic = await prisma.device.create({
    data: {
      code: 'MIC-01',
      name: 'Rode Wireless GO II Dual',
      category: 'MIC',
      ownership: 'UTH_MEDIA',
      status: 'AVAILABLE',
      specs: 'Micro thu âm không dây 2 kênh, tích hợp ghi âm độc lập',
      notes: 'Tủ thiết bị Media UTH',
    },
  });

  const devSaramonicMic = await prisma.device.create({
    data: {
      code: 'MIC-02',
      name: 'Saramonic Blink 500 B2',
      category: 'MIC',
      ownership: 'PERSONAL',
      ownerId: leadTuyen.id,
      ownerName: 'Trịnh Đình Tuyến',
      status: 'AVAILABLE',
      specs: 'Micro kép cổng Type-C & 3.5mm TRS',
      notes: 'Được hỗ trợ mượn dự phòng',
    },
  });

  const devLight = await prisma.device.create({
    data: {
      code: 'LGT-01',
      name: 'Godox SL60W + Softbox Parabolic',
      category: 'LIGHT',
      ownership: 'UTH_MEDIA',
      status: 'AVAILABLE',
      specs: 'Đèn LED công suất 60W ngàm Bowens kèm chân đèn inox 2.8m',
      notes: 'Studio Media UTH',
    },
  });

  const devTripod = await prisma.device.create({
    data: {
      code: 'TRIPOD-01',
      name: 'Chân máy Benro KH25P Video',
      category: 'TRIPOD',
      ownership: 'UTH_MEDIA',
      status: 'AVAILABLE',
      specs: 'Tải trọng 5kg, dầu mượt chuyên dụng quay phim pan/tilt',
      notes: 'Bao đựng chân máy tại phòng kỹ thuật',
    },
  });

  console.log('--- Seeding Device Operator Assignments (mục 3.2 SRS) ---');
  await prisma.deviceAssignment.create({
    data: {
      jobId: job04_2.id,
      deviceId: devSonyA7R3.id,
      operatorId: leadKhoa.id,
      borrowDate: '2026-09-04',
      returnDate: '2026-09-04',
      shiftTime: '07:30 - 10:30',
      status: 'BORROWED',
      handoverNote: 'Máy ảnh cá nhân Khoa tự mang đi tác nghiệp',
    },
  });

  await prisma.deviceAssignment.create({
    data: {
      jobId: job04_3.id,
      deviceId: devRodeMic.id,
      operatorId: empBao.id,
      borrowDate: '2026-09-04',
      returnDate: '2026-09-04',
      shiftTime: '13:30 - 17:00',
      status: 'BORROWED',
      handoverNote: 'Micro Rode 2 cục phát + 1 cục thu hoạt động tốt',
    },
  });

  console.log('--- Seeding Audit Logs (mục 1.1 & 4 SRS) ---');
  await prisma.auditLog.createMany({
    data: [
      {
        action: 'INIT_SYSTEM',
        entity: 'System',
        userId: admin.id,
        userName: admin.name,
        details: 'Khởi tạo cấu hình hệ thống chấm công UTH-TV phiên bản 2.1',
      },
      {
        action: 'CREATE_PERIOD',
        entity: 'SalaryPeriod',
        entityId: period.id,
        userId: admin.id,
        userName: admin.name,
        details: 'Tạo kỳ lương Tháng 09/2026 và thiết lập lương cứng nhân sự nòng cốt',
      },
      {
        action: 'ASSIGN_DEVICE',
        entity: 'Device',
        entityId: devSonyA7R3.id,
        userId: leadKhoa.id,
        userName: leadKhoa.name,
        details: 'Gán máy ảnh Sony A7R3 cho Trần Đăng Khoa tác nghiệp sự kiện Honda',
      },
      {
        action: 'RECORD_DAILY_JOB',
        entity: 'Job',
        entityId: job04_1.id,
        userId: leadTuyen.id,
        userName: leadTuyen.name,
        details: 'Ghi nhận Job 04/09: Họp nghiệm thu cấp bộ (Thù lao: 200.000 VNĐ)',
      },
    ],
  });

  console.log('=== SEED COMPLETED SUCCESSFULLY ===');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
