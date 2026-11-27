import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none cursor-pointer focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_.anticon]:inline-flex [&_.anticon]:items-center [&_.anticon]:leading-none",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs",
        outline:
          "border-border bg-background text-foreground hover:bg-muted hover:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "text-foreground hover:bg-muted hover:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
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
  asChild?: boolean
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
      asChild = false,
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

    if (asChild) {
      return (
        <Slot
          ref={ref as React.Ref<HTMLElement>}
          data-slot="button"
          className={classes}
          {...(props as React.HTMLAttributes<HTMLElement>)}
        >
          {children}
        </Slot>
      )
    }

    if (href) {
      return (
        <a
          data-slot="button"
          href={href}
          target={target}
          rel={rel ?? (target === "_blank" ? "noreferrer noopener" : undefined)}
          className={classes}
          {...(props as unknown as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        >
          {loading ? <Spinner className="size-3.5" /> : icon}
          {children}
        </a>
      )
    }

    return (
      <ButtonPrimitive
        ref={ref}
        data-slot="button"
        type={htmlType ?? type ?? "button"}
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
