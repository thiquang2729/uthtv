import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium leading-4 w-fit whitespace-nowrap shrink-0 gap-1 [&>svg]:w-3 [&>svg]:h-3 [&>svg]:shrink-0 [&>svg]:pointer-events-none [&_.anticon]:text-[11px] [&_.anticon]:leading-none transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
        ghost:
          "border-transparent bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
        link:
          "border-transparent bg-transparent text-primary underline-offset-4 hover:underline",
        // shadcn/ui Custom Colors (pastel semantic variants)
        success: "border-green-200 bg-green-50 text-green-700",
        warning: "border-amber-200 bg-amber-50 text-amber-700",
        error: "border-red-200 bg-red-50 text-red-700",
        info: "border-blue-200 bg-blue-50 text-blue-700",
        teal: "border-teal-200 bg-teal-50 text-teal-800",
        cyan: "border-cyan-200 bg-cyan-50 text-cyan-700",
        purple: "border-purple-200 bg-purple-50 text-purple-700",
        pink: "border-pink-200 bg-pink-50 text-pink-700",
        gold: "border-amber-300 bg-amber-50 text-amber-800",
        neutral: "border-slate-200 bg-slate-100 text-slate-700",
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
