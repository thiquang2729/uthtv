import * as React from "react"
import dayjs from "dayjs"
import { Bell, CheckCheck } from "lucide-react"

import { getVisibleNavItems, type NavItemConfig } from "@/components/app-sidebar"
import { RoleBadge } from "@/components/nav-user"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useNotifications } from "@/hooks"
import type { NotificationItem, User } from "@/models/entities"

function resolveNotificationTarget(
  item: NotificationItem,
  role?: string
): { tab: string; subTab?: string; label: string } {
  const visibleItems = getVisibleNavItems(role)
  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN"
  const text = `${item.title || ""} ${item.content || ""}`.toLowerCase()
  const url = (item.actionUrl || "").replace(/^\//, "").toLowerCase()

  if (
    item.type === "DEVICE_ALERT" ||
    url.includes("device") ||
    text.includes("thiết bị") ||
    text.includes("bàn giao") ||
    text.includes("bảo trì")
  ) {
    return {
      tab: "devices",
      subTab: text.includes("bảo trì") ? "maintenance" : "assignments",
      label: "Kho Thiết Bị",
    }
  }

  if (
    item.type === "JOB_ASSIGNED" ||
    url.includes("job") ||
    text.includes("lịch làm việc") ||
    text.includes("phân công") ||
    text.includes("ca quay") ||
    text.includes("job")
  ) {
    return {
      tab: "jobs",
      label: "Lịch Quay & Job",
    }
  }

  if (
    item.type === "SALARY" ||
    url.includes("matrix") ||
    url.includes("payroll") ||
    text.includes("lương") ||
    text.includes("thù lao") ||
    text.includes("thưởng")
  ) {
    if (!isAdmin) {
      return {
        tab: "portal",
        label: "Cổng Cá Nhân",
      }
    }
    return {
      tab: "matrix",
      label: "Bảng Lương Ma Trận",
    }
  }

  if (url && visibleItems.some((n) => n.key === url)) {
    const matched = visibleItems.find((n) => n.key === url)!
    return { tab: matched.key, label: matched.shortLabel }
  }

  return { tab: "portal", label: "Cổng Cá Nhân" }
}

interface SiteHeaderProps {
  currentNav: NavItemConfig
  currentUser: User | null
  setActiveTab: (tab: string) => void
}

export function SiteHeader({
  currentNav,
  currentUser,
  setActiveTab,
}: SiteHeaderProps) {
  const [isNotifOpen, setIsNotifOpen] = React.useState(false)

  const { notifications, unreadCount, markAsRead, markAllAsRead, reload } =
    useNotifications(currentUser?.id)

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.isRead) {
      void markAsRead(item.id)
    }
    const target = resolveNotificationTarget(item, currentUser?.role)
    setActiveTab(target.tab)
    setIsNotifOpen(false)

    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("uth-notification-navigate", {
          detail: {
            tab: target.tab,
            subTab: target.subTab,
            item,
          },
        })
      )
    }, 60)
  }

  return (
    <header
      data-uth-header="true"
      className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#cbd5e1] bg-white/95 px-4 backdrop-blur transition-[width,height] ease-linear md:rounded-t-xl lg:px-6"
    >
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1 h-8 w-8 rounded-lg text-[#334155] hover:bg-[#f1f5f9] hover:text-[#0f172a]" />
        <Separator
          orientation="vertical"
          className="mx-1.5 h-4 bg-[#cbd5e1]"
        />
        {currentNav.key === "leaderboard" && (
          <div className="size-8 rounded-lg bg-[#007a73] text-white flex items-center justify-center shrink-0 shadow-xs">
            <currentNav.icon className="size-4" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-editorial-title text-sm sm:text-base font-bold text-[#0f172a] truncate">
            {currentNav.label}
          </h1>
          <p className="hidden lg:block text-[11px] text-[#64748b] truncate">
            {currentNav.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {currentUser && (
          <div className="hidden sm:flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
            <span className="max-w-[140px] truncate text-xs font-bold text-[#0f172a]">
              {currentUser.name}
            </span>
            <RoleBadge role={currentUser.role} />
          </div>
        )}

        <Popover
          open={isNotifOpen}
          onOpenChange={(nextOpen) => {
            setIsNotifOpen(nextOpen)
            if (nextOpen) {
              void reload()
            }
          }}
        >
          <PopoverTrigger
            render={
              <button
                type="button"
                title="Thông báo nội bộ"
                aria-label="Thông báo nội bộ"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#cbd5e1] bg-white text-[#334155] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
              />
            }
          >
            <Bell className="size-4" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -right-1.5 -top-1.5 h-[18px] min-w-[18px] px-1 text-[10px] font-bold leading-none shadow-sm"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[calc(100vw-32px)] sm:w-96 max-w-[384px] rounded-xl border border-[#cbd5e1] bg-white p-3.5 text-[#0f172a] shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2.5 mb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-editorial-title text-sm text-[#0f172a]">
                  Thông Báo Nội Bộ
                </span>
                {unreadCount > 0 && (
                  <Badge variant="error">
                    {unreadCount} mới
                  </Badge>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllAsRead()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#007a73] hover:text-[#005f5a] hover:underline"
                >
                  <CheckCheck className="size-3.5" />
                  <span>Đọc tất cả</span>
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#94a3b8]">
                  Chưa có thông báo mới nào
                </div>
              ) : (
                notifications.map((item) => {
                  const target = resolveNotificationTarget(item, currentUser?.role)
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleNotificationClick(item)}
                      className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                        item.isRead
                          ? "border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]"
                          : "border-[#fde68a] bg-[#fffbeb] text-[#0f172a] hover:bg-[#fef3c7]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold leading-snug">
                          {item.title}
                        </span>
                        {!item.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#eb4d38]" />
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        {item.content}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between border-t border-[#f1f5f9] pt-1">
                        <span className="text-[10px] text-[#94a3b8]">
                          {dayjs(item.createdAt).format("HH:mm · DD/MM/YYYY")}
                        </span>
                        <span className="text-[10px] font-bold text-[#007a73]">
                          → Mở {target.label}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  )
}
