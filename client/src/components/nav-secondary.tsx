import * as React from "react"
import { type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

export function NavSecondary({
  items,
  activeKey,
  onSelect,
  className,
  ...props
}: {
  items: {
    key: string
    title: string
    fullTitle: string
    icon: LucideIcon
  }[]
  activeKey: string
  onSelect: (key: string) => void
} & Omit<React.ComponentPropsWithoutRef<typeof SidebarGroup>, "onSelect">) {
  const { isMobile, setOpenMobile } = useSidebar()

  if (items.length === 0) return null

  return (
    <SidebarGroup className={cn("px-2.5 py-1.5", className)} {...props}>
      <SidebarGroupContent>
        <SidebarMenu className="gap-1">
          {items.map((item) => {
            const Icon = item.icon
            const isActive = activeKey === item.key
            return (
              <SidebarMenuItem key={item.key}>
                <SidebarMenuButton
                  type="button"
                  isActive={isActive}
                  tooltip={item.fullTitle}
                  onClick={() => {
                    onSelect(item.key)
                    if (isMobile) {
                      setOpenMobile(false)
                    }
                  }}
                  className={cn(
                    "h-9 gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-semibold transition-colors",
                    isActive
                      ? "!bg-[#007a73] !text-white font-bold shadow-sm hover:!bg-[#005f5a] hover:!text-white"
                      : "text-[#334155] hover:bg-[#e2e8f0]/80 hover:text-[#0f172a]"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      isActive
                        ? "!text-white"
                        : "text-[#64748b] group-hover/menu-item:text-[#0f172a]"
                    )}
                  />
                  <span className="truncate">{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
