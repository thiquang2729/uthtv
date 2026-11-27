import * as React from "react"
import {
  KeyRound,
  LogOut,
  MoreVertical,
  UserCircle,
} from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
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
import type { User } from "@/models/entities"

function getInitials(name?: string): string {
  if (!name) return "UT"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function RoleBadge({ role }: { role?: string }) {
  switch (role) {
    case "SUPER_ADMIN":
      return (
        <span className="atrium-pill-badge atrium-pill-badge-teal">
          Thống Trị
        </span>
      )
    case "ADMIN":
      return (
        <span className="atrium-pill-badge atrium-pill-badge-coral">
          Admin
        </span>
      )
    default:
      return (
        <span className="atrium-pill-badge atrium-pill-badge-gray">
          Thành Viên
        </span>
      )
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

  if (!user) return null

  const initials = getInitials(user.name)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              type="button"
              className="h-12 gap-2.5 rounded-[10px] border border-[#cbd5e1] bg-white px-2.5 py-2 hover:bg-[#f8fafc] data-[state=open]:bg-white data-[state=open]:text-[#0f172a] shadow-sm"
            >
              <Avatar className="h-8 w-8 rounded-lg border border-[#80cbc4]">
                <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                <AvatarFallback className="rounded-lg bg-[#e6f7f5] text-xs font-bold text-[#007a73]">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                <span className="truncate font-bold text-xs text-[#0f172a]">
                  {user.name}
                </span>
                <span className="truncate text-[11px] text-[#64748b]">
                  {user.email}
                </span>
              </div>
              <MoreVertical className="ml-auto size-4 text-[#64748b]" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-60 rounded-xl border border-[#cbd5e1] bg-white p-1.5 text-[#0f172a] shadow-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2.5 px-2 py-2 text-left text-sm">
                <Avatar className="h-9 w-9 rounded-lg border border-[#80cbc4]">
                  <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                  <AvatarFallback className="rounded-lg bg-[#e6f7f5] text-xs font-bold text-[#007a73]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left leading-tight min-w-0 gap-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate font-bold text-xs text-[#0f172a]">
                      {user.name}
                    </span>
                  </div>
                  <span className="truncate text-[11px] text-[#64748b]">
                    {user.email}
                  </span>
                  <div className="pt-1">
                    <RoleBadge role={user.role} />
                  </div>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-[#e2e8f0]" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  onOpenProfile()
                  if (isMobile) setOpenMobile(false)
                }}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-[#334155] focus:bg-[#e6f7f5] focus:text-[#005f5a]"
              >
                <UserCircle className="size-4 text-[#007a73]" />
                <span>Cổng Cá Nhân</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  onChangePassword()
                  if (isMobile) setOpenMobile(false)
                }}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-[#334155] focus:bg-[#e6f7f5] focus:text-[#005f5a]"
              >
                <KeyRound className="size-4 text-[#007a73]" />
                <span>Đổi mật khẩu</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {onLogout && (
              <>
                <DropdownMenuSeparator className="bg-[#e2e8f0]" />
                <DropdownMenuItem
                  onClick={() => {
                    if (isMobile) setOpenMobile(false)
                    onLogout()
                  }}
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-[#dc2626] focus:bg-[#fef2f2] focus:text-[#b91c1c]"
                >
                  <LogOut className="size-4 text-[#dc2626]" />
                  <span>Đăng xuất</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
