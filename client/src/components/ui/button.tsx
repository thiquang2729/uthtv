import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all duration-150 outline-none select-none cursor-pointer focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.15)] hover:bg-primary/90",
        outline:
          "border-border bg-card text-foreground shadow-xs hover:border-primary/40 hover:bg-muted/70 hover:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "text-foreground/85 hover:bg-muted hover:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive border-destructive/25 hover:bg-destructive/18 focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 gap-1.5 px-3 text-sm",
        xs: "h-6 gap-1 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-4 text-sm",
        icon: "size-8",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 rounded-md",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends Omit<ButtonPrimitive.Props, "type">,
    VariantProps<typeof buttonVariants> {
  type?: "button" | "submit" | "reset"
  htmlType?: "button" | "submit" | "reset"
  danger?: boolean
  loading?: boolean
  icon?: React.ReactNode
  block?: boolean
  shape?: "default" | "circle" | "round"
  href?: string
  target?: string
  rel?: string
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      type,
      htmlType,
      danger,
      loading = false,
      icon,
      block = false,
      shape,
      href,
      target,
      rel,
      disabled,
      render,
      nativeButton,
      children,
      ...props
    },
    ref
  ) => {
    const resolvedVariant = danger
      ? variant === "link" || variant === "ghost"
        ? "ghost"
        : "destructive"
      : variant

    const resolvedSize =
      !children && icon && size === "default"
        ? "icon"
        : !children && icon && size === "sm"
        ? "icon-sm"
        : size

    const dangerTextClass =
      danger && (variant === "link" || variant === "ghost")
        ? "text-destructive hover:text-destructive hover:bg-destructive/10"
        : undefined

    const classes = cn(
      buttonVariants({ variant: resolvedVariant, size: resolvedSize }),
      dangerTextClass,
      block && "w-full",
      shape === "circle" && "rounded-full",
      shape === "round" && "rounded-full",
      className
    )

    if (href) {
      return (
        <ButtonPrimitive
          data-slot="button"
          nativeButton={false}
          disabled={disabled || loading}
          render={
            <a
              href={href}
              target={target}
              rel={rel ?? (target === "_blank" ? "noreferrer noopener" : undefined)}
            />
          }
          className={classes}
          {...props}
        >
          {loading ? <Spinner className="size-3.5" /> : icon}
          {children}
        </ButtonPrimitive>
      )
    }

    return (
      <ButtonPrimitive
        ref={ref}
        data-slot="button"
        type={render ? undefined : (htmlType ?? type ?? "button")}
        nativeButton={nativeButton}
        render={render}
        disabled={disabled || loading}
        className={classes}
        {...props}
      >
        {loading ? <Spinner className="size-3.5" /> : icon}
        {children}
      </ButtonPrimitive>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
