import * as React from "react"
import {
  ChevronsUpDown,
  KeyRound,
  LogOut,
  Moon,
  Sun,
  UserCircle,
} from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useTheme } from "@/hooks/use-theme"
import type { User } from "@/models/entities"
import { getInitials } from "@/lib/utils"

export function RoleBadge({ role }: { role?: string }) {
  switch (role) {
    case "SUPER_ADMIN":
      return <Badge variant="teal">Thống Trị</Badge>
    case "ADMIN":
      return <Badge variant="error">Admin</Badge>
    default:
      return <Badge variant="neutral">Thành Viên</Badge>
  }
}

export function NavUser({
  user,
  onOpenProfile,
  onChangePassword,
  onLogout,
}: {
  user: User | null
  onOpenProfile: () => void
  onChangePassword: () => void
  onLogout?: () => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { isDark, toggleTheme } = useTheme()

  if (!user) return null

  const initials = getInitials(user.name)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                type="button"
                tooltip={user.name}
                className="h-12 gap-2.5 rounded-xl border border-sidebar-border/90 bg-card px-2.5 py-2 shadow-xs transition-all hover:border-primary/40 hover:bg-card data-[popup-open]:border-primary/50 data-[popup-open]:bg-card group-data-[collapsible=icon]:!border-transparent group-data-[collapsible=icon]:!bg-transparent group-data-[collapsible=icon]:!shadow-none"
              />
            }
          >
            <div className="relative shrink-0">
              <Avatar className="size-8 rounded-lg border border-primary/25">
                <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                <AvatarFallback className="rounded-lg bg-primary/12 text-xs font-bold text-primary dark:text-teal-300">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-500"
              />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="truncate font-bold text-xs text-foreground">
                {user.name}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </span>
            </div>
            <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[var(--anchor-width)] min-w-64 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={8}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2.5 rounded-lg bg-muted/50 px-2.5 py-2.5 text-left text-sm">
                  <Avatar className="size-9 rounded-lg border border-primary/25">
                    <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                    <AvatarFallback className="rounded-lg bg-primary/12 text-xs font-bold text-primary dark:text-teal-300">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left leading-tight min-w-0 gap-0.5">
                    <span className="truncate font-bold text-xs text-foreground">
                      {user.name}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </span>
                    <div className="pt-1">
                      <RoleBadge role={user.role} />
                    </div>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  onOpenProfile()
                  if (isMobile) setOpenMobile(false)
                }}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold"
              >
                <UserCircle className="text-primary" />
                <span>Cổng Cá Nhân</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  onChangePassword()
                  if (isMobile) setOpenMobile(false)
                }}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold"
              >
                <KeyRound className="text-primary" />
                <span>Đổi mật khẩu</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => toggleTheme()}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold"
              >
                {isDark ? (
                  <Sun className="text-amber-400" />
                ) : (
                  <Moon className="text-primary" />
                )}
                <span>{isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {onLogout && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => {
                      if (isMobile) setOpenMobile(false)
                      onLogout()
                    }}
                    className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <LogOut />
                    <span>Đăng xuất</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
