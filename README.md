# 🎬 UTH-TV Media System v2.0

> Hệ Thống Chấm Công Theo Job & Quản Lý Thiết Bị - **Supabase Edition**

## 🏗️ Tech Stack

- **Frontend**: React + TypeScript + Vite + Ant Design
- **Backend**: Supabase (PostgreSQL + Auth + APIs)
- **Deployment**: Vercel (Frontend)

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Supabase account
- Vercel account (for deployment)

### Local Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

Open http://localhost:5173

### Login Credentials

- **Admin**: `admin@uth.edu.vn` / `admin123`
- **Team Lead**: `phuocanh@uth.edu.vn` / `admin123`

## 📦 Project Structure

```
UTH_MEDIA/
├── client/                # React frontend
│   ├── src/
│   │   ├── components/   # UI components
│   │   ├── services/     # API services
│   │   ├── lib/          # Supabase config
│   │   └── types/        # TypeScript types
│   ├── .env.local        # Local config
│   └── .env.production   # Production config
│
├── supabase-schema.sql   # Database schema
└── SUPABASE_DEPLOYMENT.md # Deployment guide
```

## 🔧 Configuration

1. **Create Supabase Project**: https://supabase.com

2. **Run SQL Schema**: Copy `supabase-schema.sql` và chạy trong SQL Editor

3. **Get Credentials**: Settings → API → Copy URL & anon key

4. **Update .env files**:
```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## 🌐 Deploy to Vercel

1. Push code to GitHub
2. Import project to Vercel
3. Set environment variables
4. Deploy!

Chi tiết: Xem `SUPABASE_DEPLOYMENT.md`

## ✨ Features

- ✅ Chấm công theo Job (variable pay)
- ✅ Quản lý thiết bị (mượn/trả)
- ✅ Tính lương tự động (fixed + variable + bonus)
- ✅ Phân quyền người dùng
- ✅ Upload avatar & QR code ngân hàng
- ✅ Xuất Excel báo cáo
- ✅ Audit logs
- ✅ Authentication với Supabase

## 💰 Cost

**$0/month** - Hoàn toàn miễn phí với:
- Supabase Free Tier
- Vercel Free Tier

## 📝 License

MIT

## 🆘 Support

Docs: `SUPABASE_DEPLOYMENT.md`
Issues: GitHub Issues
