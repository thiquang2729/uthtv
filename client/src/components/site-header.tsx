import * as React from "react"
import dayjs from "dayjs"
import { Bell, CheckCheck, Megaphone, Moon, Sparkles, Sun } from "lucide-react"

import {
  getVisibleNavItems,
  NAV_SECTIONS,
  type NavItemConfig,
} from "@/components/app-sidebar"
import { RoleBadge } from "@/components/nav-user"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAnnouncements, useNotifications } from "@/hooks"
import { useTheme } from "@/hooks/use-theme"
import { getInitials } from "@/lib/utils"
import { formatAnnouncementTargetLabel } from "@/controllers"
import { AnnouncementPopupDialog } from "@/views/components/AnnouncementPopupDialog"
import type { NotificationItem, SystemAnnouncement, User } from "@/models/entities"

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
  const [selectedAnnouncement, setSelectedAnnouncement] =
    React.useState<SystemAnnouncement | null>(null)
  const { isDark, toggleTheme } = useTheme()

  const { notifications, unreadCount: notifUnreadCount, markAsRead, markAllAsRead, reload } =
    useNotifications(currentUser?.id)
  const {
    announcements,
    unreadCount: announcementUnreadCount,
    markAsRead: markAnnouncementAsRead,
    markAllAsRead: markAllAnnouncementsAsRead,
    reload: reloadAnnouncements,
  } = useAnnouncements(currentUser)

  const unreadCount = notifUnreadCount + announcementUnreadCount

  const unifiedFeed = React.useMemo(() => {
    const items: Array<
      | { kind: "announcement"; sortTime: number; data: SystemAnnouncement }
      | { kind: "notification"; sortTime: number; data: NotificationItem }
    > = [
      ...announcements.map((a) => ({
        kind: "announcement" as const,
        sortTime: new Date(a.publishAt || a.createdAt).getTime() || 0,
        data: a,
      })),
      ...notifications.map((n) => ({
        kind: "notification" as const,
        sortTime: new Date(n.createdAt).getTime() || 0,
        data: n,
      })),
    ]
    return items.sort((a, b) => b.sortTime - a.sortTime)
  }, [announcements, notifications])

  const handleMarkAllRead = () => {
    if (notifUnreadCount > 0) {
      void markAllAsRead()
    }
    if (announcementUnreadCount > 0) {
      void markAllAnnouncementsAsRead()
    }
  }

  const handleAnnouncementClick = (item: SystemAnnouncement) => {
    if (!item.isRead) {
      void markAnnouncementAsRead(item.id)
    }
    setIsNotifOpen(false)
    setSelectedAnnouncement(item)
  }

  const sectionLabel = React.useMemo(() => {
    const found = NAV_SECTIONS.find((s) => s.key === currentNav.section)
    return found?.title || "Hệ Thống"
  }, [currentNav.section])

  const NavIcon = currentNav.icon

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
      className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 bg-card/90 px-3.5 backdrop-blur-md transition-[width,height,background-color] ease-linear md:rounded-t-2xl sm:px-5 lg:px-6"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <SidebarTrigger className="-ml-1 size-9 shrink-0 rounded-lg border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground" />
        <Separator
          orientation="vertical"
          className="h-5 data-[orientation=vertical]:self-center bg-border/80"
        />

        <div className="hidden sm:flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
          <NavIcon className="size-4" />
        </div>

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-editorial-title text-sm sm:text-[15px] font-bold leading-tight text-foreground truncate">
              {currentNav.label}
            </h1>
            <span className="hidden xl:inline-flex items-center rounded-md border border-border/80 bg-muted/70 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-muted-foreground whitespace-nowrap">
              {sectionLabel}
            </span>
          </div>
          <p className="hidden lg:block text-[11px] leading-tight text-muted-foreground truncate mt-1">
            {currentNav.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
                data-testid="theme-toggle-btn"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/90 bg-background text-muted-foreground shadow-xs transition-all hover:border-primary/40 hover:bg-muted hover:text-foreground"
              />
            }
          >
            {isDark ? (
              <Sun className="size-4 text-amber-400" />
            ) : (
              <Moon className="size-4" />
            )}
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {isDark ? "Chuyển sang chế độ Sáng" : "Chuyển sang chế độ Tối"}
          </TooltipContent>
        </Tooltip>

        {currentUser && (
          <button
            type="button"
            onClick={() => setActiveTab("portal")}
            title="Mở Cổng Cá Nhân"
            className="hidden sm:inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border/85 bg-muted/50 pl-1.5 pr-2.5 transition-all hover:border-primary/35 hover:bg-muted"
          >
            <Avatar className="size-6 rounded-md border border-primary/25">
              <AvatarImage src={currentUser.avatarUrl || undefined} alt={currentUser.name} />
              <AvatarFallback className="rounded-md bg-primary/12 text-[10px] font-bold text-primary">
                {getInitials(currentUser.name)}
              </AvatarFallback>
            </Avatar>
            <span className="max-w-[132px] truncate text-xs font-semibold text-foreground">
              {currentUser.name}
            </span>
            <RoleBadge role={currentUser.role} />
          </button>
        )}

        <Popover
          open={isNotifOpen}
          onOpenChange={(nextOpen) => {
            setIsNotifOpen(nextOpen)
            if (nextOpen) {
              void reload()
              void reloadAnnouncements()
            }
          }}
        >
          <PopoverTrigger
            render={
              <button
                type="button"
                title="Thông báo nội bộ"
                aria-label="Thông báo nội bộ"
                className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/90 bg-background text-muted-foreground shadow-xs transition-all hover:border-primary/40 hover:bg-muted hover:text-foreground"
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
            className="w-[calc(100vw-32px)] sm:w-96 max-w-[384px] rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border/80 pb-2.5 mb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-editorial-title text-sm text-foreground">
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
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <CheckCheck className="size-3.5" />
                  <span>Đọc tất cả</span>
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
              {unifiedFeed.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Chưa có thông báo mới nào
                </div>
              ) : (
                unifiedFeed.map((entry) => {
                  if (entry.kind === "announcement") {
                    const ann = entry.data
                    const isAppUpdate = ann.category === "APP_UPDATE"
                    const targetLabel = formatAnnouncementTargetLabel(
                      ann.targetScope,
                      ann.targetDepartments
                    )
                    return (
                      <div
                        key={`ann-${ann.id}`}
                        onClick={() => handleAnnouncementClick(ann)}
                        className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                          ann.isRead
                            ? "border-border/70 bg-card/60 text-muted-foreground hover:bg-muted/70"
                            : isAppUpdate
                            ? "border-indigo-300/80 bg-indigo-50/80 text-foreground hover:bg-indigo-50 dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/20"
                            : "border-teal-300/80 bg-teal-50/80 text-foreground hover:bg-teal-50 dark:border-teal-400/40 dark:bg-teal-500/15 dark:hover:bg-teal-500/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                isAppUpdate
                                  ? "bg-indigo-600 text-white"
                                  : "bg-[#007a73] text-white"
                              }`}
                            >
                              {isAppUpdate ? (
                                <Sparkles className="size-2.5" />
                              ) : (
                                <Megaphone className="size-2.5" />
                              )}
                              <span>
                                {isAppUpdate
                                  ? `Cập nhật${ann.appVersion ? ` ${ann.appVersion}` : ""}`
                                  : "Thông báo"}
                              </span>
                            </span>
                            <span className="text-[10px] font-medium text-muted-foreground truncate">
                              {targetLabel}
                            </span>
                          </div>
                          {!ann.isRead && (
                            <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                          )}
                        </div>
                        <div className="text-xs font-bold leading-snug text-foreground">
                          {ann.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2 whitespace-pre-wrap">
                          {ann.content}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between border-t border-border/60 pt-1">
                          <span className="text-[10px] font-studio-mono text-muted-foreground">
                            {dayjs(ann.publishAt).format("HH:mm · DD/MM/YYYY")}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              isAppUpdate ? "text-indigo-600 dark:text-indigo-300" : "text-primary"
                            }`}
                          >
                            → Xem chi tiết
                          </span>
                        </div>
                      </div>
                    )
                  }

                  const item = entry.data
                  const target = resolveNotificationTarget(item, currentUser?.role)
                  return (
                    <div
                      key={`notif-${item.id}`}
                      onClick={() => handleNotificationClick(item)}
                      className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                        item.isRead
                          ? "border-border/70 bg-card/60 text-muted-foreground hover:bg-muted/70"
                          : "border-amber-300/70 bg-amber-50/80 text-foreground hover:bg-amber-50 dark:border-amber-400/35 dark:bg-amber-500/12 dark:hover:bg-amber-500/18"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold leading-snug text-foreground">
                          {item.title}
                        </span>
                        {!item.isRead && (
                          <span className="mt-1 size-2 shrink-0 rounded-full bg-rose-500" />
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.content}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between border-t border-border/60 pt-1">
                        <span className="text-[10px] font-studio-mono text-muted-foreground">
                          {dayjs(item.createdAt).format("HH:mm · DD/MM/YYYY")}
                        </span>
                        <span className="text-[10px] font-bold text-primary">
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

      <AnnouncementPopupDialog
        open={Boolean(selectedAnnouncement)}
        announcements={selectedAnnouncement ? [selectedAnnouncement] : []}
        mode="preview"
        onClose={() => setSelectedAnnouncement(null)}
      />
    </header>
  )
}
