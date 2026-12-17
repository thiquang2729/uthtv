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
      {groups.map((group, groupIdx) => {
        if (group.items.length === 0) return null
        return (
          <SidebarGroup
            key={group.key}
            className={cn(
              "px-2.5 py-2",
              groupIdx > 0 && "border-t border-sidebar-border/60"
            )}
          >
            <SidebarGroupLabel className="h-6 px-2.5 text-[10px] font-bold uppercase tracking-[0.11em] text-muted-foreground/80">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5 mt-0.5">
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
                          "relative h-9 gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-all duration-150",
                          isActive
                            ? "bg-primary/12 text-primary font-bold shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.22)] hover:bg-primary/16 hover:text-primary dark:bg-primary/18 dark:text-teal-300 dark:hover:bg-primary/24 before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-primary group-data-[collapsible=icon]:before:hidden"
                            : "font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent/75 hover:text-sidebar-accent-foreground"
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            isActive
                              ? "text-primary dark:text-teal-300"
                              : "text-muted-foreground group-hover/menu-item:text-foreground"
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
