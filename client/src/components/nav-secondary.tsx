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
    <SidebarGroup
      className={cn(
        "border-t border-sidebar-border/60 px-2.5 py-2",
        className
      )}
      {...props}
    >
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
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
                    "relative h-8.5 gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-all duration-150",
                    isActive
                      ? "bg-primary/12 text-primary font-bold shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.22)] hover:bg-primary/16 hover:text-primary dark:bg-primary/18 dark:text-teal-300"
                      : "font-medium text-muted-foreground hover:bg-sidebar-accent/75 hover:text-foreground"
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
}
