import { useStoredImage } from "./stored-image"
import * as React from "react"

import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export interface ImagePreviewProps
  extends Omit<React.ComponentProps<"img">, "preview"> {
  preview?: boolean
  previewTitle?: string
}

function ImagePreview({
  src,
  alt = "Hình ảnh",
  preview = true,
  previewTitle,
  className,
  onClick,
  ...props
}: ImagePreviewProps) {
  const [open, setOpen] = React.useState(false)

  const image = useStoredImage(src)
  if (image.error) return <span role="alert" className="text-xs">{image.error}</span>
  if (!image.src) return null

  return (
    <>
      <img
        src={image.src}
        alt={alt}
        className={cn(preview && "cursor-zoom-in", className)}
        onClick={(e) => {
          onClick?.(e)
          if (preview && !e.defaultPrevented) {
            e.stopPropagation()
            setOpen(true)
          }
        }}
        {...props}
      />
      {preview && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-3xl p-4">
            <DialogHeader>
              <DialogTitle className="text-sm">
                {previewTitle || alt}
              </DialogTitle>
            </DialogHeader>
            <div className="flex max-h-[80vh] items-center justify-center overflow-auto rounded-lg bg-muted/40 p-2">
              <img
                src={image.src}
                alt={alt}
                className="max-h-[75vh] w-auto max-w-full rounded-md object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

export { ImagePreview }
