import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-md border border-transparent px-2 py-0.5 text-[11px] font-semibold leading-4 tracking-[0.01em] w-fit whitespace-nowrap shrink-0 gap-1 [&>svg]:w-3 [&>svg]:h-3 [&>svg]:shrink-0 [&>svg]:pointer-events-none [&_.anticon]:text-[11px] [&_.anticon]:leading-none transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "border-border/70 bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground",
        ghost:
          "border-transparent bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
        link:
          "border-transparent bg-transparent text-primary underline-offset-4 hover:underline",
        // Studio Broadcast Editorial semantic variants (Light + Dark calibrated)
        success: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
        warning: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
        error: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
        info: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
        teal: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300",
        cyan: "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300",
        purple: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300",
        pink: "border-pink-200 bg-pink-50 text-pink-700 dark:border-pink-500/30 dark:bg-pink-500/15 dark:text-pink-300",
        gold: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200",
        neutral: "border-border bg-muted/80 text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export function mapColorToBadgeVariant(color?: string): BadgeVariant {
  switch (color) {
    case "success":
    case "green":
    case "emerald":
      return "success"
    case "warning":
    case "orange":
      return "warning"
    case "gold":
    case "amber":
      return "gold"
    case "error":
    case "red":
    case "volcano":
      return "error"
    case "blue":
    case "geekblue":
    case "processing":
      return "info"
    case "cyan":
      return "cyan"
    case "teal":
      return "teal"
    case "purple":
      return "purple"
    case "magenta":
    case "pink":
      return "pink"
    case "default":
    case "gray":
    case "slate":
      return "neutral"
    default:
      return "secondary"
  }
}

export { Badge, badgeVariants }
