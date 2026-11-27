import * as React from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export interface ConfirmDialogProps {
  title: React.ReactNode
  description?: React.ReactNode
  okText?: string
  cancelText?: string
  danger?: boolean
  disabled?: boolean
  onConfirm?: () => void | Promise<unknown>
  children: React.ReactElement
}

function ConfirmDialog({
  title,
  description,
  okText = "Xác nhận",
  cancelText = "Hủy",
  danger = false,
  disabled = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)

  if (disabled) {
    return children
  }

  const handleConfirm = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!onConfirm) {
      setOpen(false)
      return
    }
    try {
      setLoading(true)
      await onConfirm()
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={children} />
      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelText}</AlertDialogCancel>
          <AlertDialogAction
            variant={danger ? "destructive" : "default"}
            loading={loading}
            onClick={handleConfirm}
          >
            {okText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export { ConfirmDialog }
