import * as React from "react";
import {
  BookOpen,
  CalendarDays,
  CircleDollarSign,
  Coins,
  History,
  Megaphone,
  MessageSquarePlus,
  MessageSquareText,
  ShieldCheck,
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
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { User } from "@/models/entities";
import {
  getDepartmentBrandMeta,
  resolveUserDepartmentTheme,
} from "@/core/departmentTheme";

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
    label: "Bảng Leo Rank",
    shortLabel: "Bảng Leo Rank",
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
    key: "system-audit",
    section: "MANAGEMENT",
    label: "Kiểm Toán & Bảo Mật Hệ Thống",
    shortLabel: "Kiểm Toán Hệ Thống",
    subtitle:
      "Giám sát biến động Database (Thêm/Sửa/Xóa), phiên đăng nhập, bất thường nghiệp vụ & trạng thái RLS",
    icon: ShieldCheck,
  },
  {
    key: "announcements",
    section: "MANAGEMENT",
    label: "Quản Lý Thông Báo & Cập Nhật",
    shortLabel: "Quản Lý Thông Báo",
    subtitle:
      "Soạn thông báo theo ban hoặc toàn hệ thống, hẹn lịch hiển thị popup & phát hành cập nhật ứng dụng",
    icon: Megaphone,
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
    // Tạm ẩn menu Luồng Chi Trả trên thanh điều hướng
    if (item.key === "payout") {
      return false;
    }
    if (item.key === "audit" || item.key === "system-audit") {
      return role === "SUPER_ADMIN";
    }
    if (
      item.key === "announcements" ||
      item.key === "feedback-manage" ||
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
  const deptTheme = resolveUserDepartmentTheme(
    currentUser?.role,
    currentUser?.department,
  );
  const deptMeta =
    deptTheme !== "default"
      ? getDepartmentBrandMeta(currentUser?.department)
      : null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          type="button"
          tooltip={
            deptMeta ? `UTH-TV · ${deptMeta.label}` : "UTH-TV Media Studio"
          }
          onClick={() => {
            setActiveTab(currentUser?.role === "EMPLOYEE" ? "portal" : "jobs");
            if (isMobile) setOpenMobile(false);
          }}
          className="h-12 gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-sidebar-accent/70"
        >
          <div className="relative flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-white p-1 shadow-xs">
            <img
              src="/assets/logo-uthtv.png"
              alt="UTH-TV"
              className="size-full object-contain"
            />
          </div>
          <div className="grid flex-1 text-left leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-1.5">
              <span className="font-editorial-title text-[15px] font-extrabold text-foreground tracking-tight truncate">
                UTH-TV
              </span>
              {deptMeta ? (
                <span
                  data-dept-fixed="true"
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${deptMeta.badgeClass}`}
                >
                  <span
                    data-dept-fixed="true"
                    className={`size-1.5 rounded-full ${deptMeta.dotClass}`}
                  />
                  {deptMeta.shortLabel}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary">
                  <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                  OPS
                </span>
              )}
            </div>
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
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="px-2.5 pt-3 pb-2 border-b border-sidebar-border/60">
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
          className="mt-auto"
        />
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/60 px-2.5 pb-2.5 pt-2">
        <NavUser
          user={currentUser}
          onOpenProfile={() => setActiveTab("portal")}
          onChangePassword={onOpenChangePassword}
          onLogout={onLogout}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
