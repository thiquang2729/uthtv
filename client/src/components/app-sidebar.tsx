import * as React from "react";
import {
  BookOpen,
  CalendarDays,
  CircleDollarSign,
  Coins,
  History,
  MessageSquarePlus,
  MessageSquareText,
  Table2,
  Trophy,
  UserCircle,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";

import { NavMain, type NavGroupData } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { User } from "@/models/entities";

export interface NavItemConfig {
  key: string;
  section: "OPERATIONS" | "FINANCE" | "MANAGEMENT" | "SECONDARY";
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: {
  key: "OPERATIONS" | "FINANCE" | "MANAGEMENT";
  title: string;
}[] = [
  { key: "OPERATIONS", title: "Tác Nghiệp & Sản Xuất" },
  { key: "FINANCE", title: "Tài Chính & Thù Lao" },
  { key: "MANAGEMENT", title: "Quản Trị & Hệ Thống" },
];

export const NAV_ITEMS: NavItemConfig[] = [
  {
    key: "jobs",
    section: "OPERATIONS",
    label: "Quản Lý Job Theo Ngày",
    shortLabel: "Lịch Quay & Job",
    subtitle: "Phân công ekip sản xuất, chấm công ca quay & bàn giao thiết bị",
    icon: CalendarDays,
  },
  {
    key: "devices",
    section: "OPERATIONS",
    label: "Quản Lý Thiết Bị",
    shortLabel: "Kho Thiết Bị",
    subtitle: "Theo dõi tình trạng máy quay, ống kính, đèn & phiếu mượn trả",
    icon: Video,
  },
  {
    key: "leaderboard",
    section: "OPERATIONS",
    label: "Bảng Xếp Hạng Chuyên Môn",
    shortLabel: "Bảng Xếp Hạng",
    subtitle:
      "Vinh danh thành viên tác nghiệp xuất sắc & dẫn đầu số lượng Job theo chuyên môn",
    icon: Trophy,
  },
  {
    key: "portal",
    section: "OPERATIONS",
    label: "Cổng Cá Nhân (CTV)",
    shortLabel: "Cổng Cá Nhân",
    subtitle:
      "Xem lịch quay cá nhân, phiếu lương, thiết bị đang giữ & thông tin ngân hàng",
    icon: UserCircle,
  },
  {
    key: "matrix",
    section: "FINANCE",
    label: "Bảng Chấm Công Ma Trận",
    shortLabel: "Bảng Lương Ma Trận",
    subtitle: "Tổng hợp lương cứng, thù lao theo Job & thưởng kỳ lương",
    icon: Table2,
  },
  {
    key: "payout",
    section: "FINANCE",
    label: "Luồng Chi Trả",
    shortLabel: "Luồng Chi Trả",
    subtitle: "Điều phối nguồn tiền và đại diện nhận gom chuyển khoản",
    icon: CircleDollarSign,
  },
  {
    key: "job-rates",
    section: "FINANCE",
    label: "Cấu Hình Đơn Giá Job Level",
    shortLabel: "Định Mức Job",
    subtitle: "Thiết lập định mức thù lao tự động cho từng cấp độ Job",
    icon: Coins,
  },
  {
    key: "personnel",
    section: "MANAGEMENT",
    label: "Hồ Sơ Nhân Sự & Job",
    shortLabel: "Nhân Sự & Hồ Sơ",
    subtitle: "Quản lý danh bạ thành viên, chuyên môn & lịch sử tham gia Job",
    icon: Users,
  },
  {
    key: "audit",
    section: "MANAGEMENT",
    label: "Nhật Ký Hệ Thống",
    shortLabel: "Nhật Ký Audit",
    subtitle: "Lịch sử thao tác và kiểm toán bảo mật toàn hệ thống",
    icon: History,
  },
  {
    key: "feedback-manage",
    section: "MANAGEMENT",
    label: "Quản Lý Feedback Người Dùng",
    shortLabel: "Quản Lý Feedback",
    subtitle:
      "Tiếp nhận và xử lý báo lỗi, góp ý, đề xuất tính năng từ các thành viên",
    icon: MessageSquareText,
  },
  {
    key: "guide",
    section: "SECONDARY",
    label: "Cẩm Nang & Hướng Dẫn Sử Dụng Hệ Thống",
    shortLabel: "Hướng Dẫn Sử Dụng",
    subtitle:
      "Quy trình nghiệp vụ chuẩn & phân quyền chi tiết cho Thống Trị, Admin và Nhân Viên",
    icon: BookOpen,
  },
];

export function getVisibleNavItems(role?: string): NavItemConfig[] {
  const isLeadOrAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  return NAV_ITEMS.filter((item) => {
    if (item.key === "audit" || item.key === "feedback-manage") {
      return role === "SUPER_ADMIN";
    }
    if (
      item.key === "payout" ||
      item.key === "job-rates" ||
      item.key === "matrix"
    ) {
      return isLeadOrAdmin;
    }
    return true;
  });
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  onOpenChangePassword: () => void;
  onOpenFeedback: () => void;
  onLogout?: () => void;
}

function BrandButton({
  currentUser,
  setActiveTab,
}: {
  currentUser: User | null;
  setActiveTab: (tab: string) => void;
}) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          type="button"
          onClick={() => {
            setActiveTab(currentUser?.role === "EMPLOYEE" ? "portal" : "jobs");
            if (isMobile) setOpenMobile(false);
          }}
          className="h-12 gap-3 rounded-[10px] px-2.5 py-2 hover:bg-[#e2e8f0]/70 transition-colors"
        >
          <img
            src="/assets/logo-uthtv.png"
            alt="UTH-TV"
            className="h-9 w-9 shrink-0 rounded-lg border border-[#007a73]/30 bg-white p-1 object-contain shadow-sm"
          />
          <div className="grid flex-1 text-left leading-tight min-w-0">
            <span className="font-editorial-title text-base text-[#0f172a] tracking-tight truncate">
              UTH-TV
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#007a73] truncate">
              Media Hub v2.1
            </span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({
  activeTab,
  setActiveTab,
  currentUser,
  onOpenChangePassword,
  onOpenFeedback,
  onLogout,
  ...props
}: AppSidebarProps) {
  const visibleItems = React.useMemo(
    () => getVisibleNavItems(currentUser?.role),
    [currentUser?.role],
  );

  const mainGroups: NavGroupData[] = React.useMemo(
    () =>
      NAV_SECTIONS.map((sec) => ({
        key: sec.key,
        title: sec.title,
        items: visibleItems
          .filter((item) => item.section === sec.key)
          .map((item) => ({
            key: item.key,
            title: item.shortLabel,
            fullTitle: item.label,
            icon: item.icon,
          })),
      })).filter((g) => g.items.length > 0),
    [visibleItems],
  );

  const secondaryItems = React.useMemo(
    () => [
      {
        key: "send-feedback",
        title: "Gửi Feedback",
        fullTitle: "Gửi Feedback & Góp Ý Hệ Thống",
        icon: MessageSquarePlus,
      },
      ...visibleItems
        .filter((item) => item.section === "SECONDARY")
        .map((item) => ({
          key: item.key,
          title: item.shortLabel,
          fullTitle: item.label,
          icon: item.icon,
        })),
    ],
    [visibleItems],
  );

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="px-2.5 pt-2.5 pb-1">
        <BrandButton currentUser={currentUser} setActiveTab={setActiveTab} />
      </SidebarHeader>
      <SidebarContent className="gap-0">
        <NavMain
          groups={mainGroups}
          activeKey={activeTab}
          onSelect={setActiveTab}
        />
        <NavSecondary
          items={secondaryItems}
          activeKey={activeTab}
          onSelect={(key) => {
            if (key === "send-feedback") {
              onOpenFeedback();
              return;
            }
            setActiveTab(key);
          }}
          className="mt-auto pt-2"
        />
      </SidebarContent>
      <SidebarFooter className="px-2.5 pb-2.5 pt-2">
        <NavUser
          user={currentUser}
          onOpenProfile={() => setActiveTab("portal")}
          onChangePassword={onOpenChangePassword}
          onLogout={onLogout}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
