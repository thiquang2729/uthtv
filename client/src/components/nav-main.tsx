import * as React from "react"
import { type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

export interface NavGroupData {
  key: string
  title: string
  items: {
    key: string
    title: string
    fullTitle: string
    icon: LucideIcon
  }[]
}

export function NavMain({
  groups,
  activeKey,
  onSelect,
}: {
  groups: NavGroupData[]
  activeKey: string
  onSelect: (key: string) => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <>
      {groups.map((group) => {
        if (group.items.length === 0) return null
        return (
          <SidebarGroup key={group.key} className="px-2.5 py-1.5">
            <SidebarGroupLabel className="h-7 px-2.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#64748b]">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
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
      })}
    </>
  )
}
