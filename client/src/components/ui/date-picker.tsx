import * as React from "react"
import dayjs, { type Dayjs } from "dayjs"
import { vi } from "date-fns/locale"
import { Calendar as CalendarIcon, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface DatePickerProps {
  value?: Dayjs | null
  onChange?: (date: Dayjs | null) => void
  placeholder?: string
  format?: string
  allowClear?: boolean
  disabled?: boolean
  disabledDate?: (current: Dayjs) => boolean
  className?: string
  id?: string
}

function DatePicker({
  value,
  onChange,
  placeholder = "Chọn ngày",
  format = "DD/MM/YYYY",
  allowClear = false,
  disabled = false,
  disabledDate,
  className,
  id,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [internalValue, setInternalValue] = React.useState<Dayjs | null>(null)

  const isControlled = value !== undefined
  const currentValue = isControlled ? value : internalValue
  const selectedDate =
    currentValue && dayjs.isDayjs(currentValue) && currentValue.isValid()
      ? currentValue.toDate()
      : undefined

  const handleSelect = (date: Date | undefined) => {
    const next = date ? dayjs(date) : null
    if (!isControlled) {
      setInternalValue(next)
    }
    onChange?.(next)
    setOpen(false)
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    if (!isControlled) {
      setInternalValue(null)
    }
    onChange?.(null)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            data-empty={!selectedDate}
            className={cn(
              "w-full justify-between text-left font-normal h-8 px-2.5 text-xs data-[empty=true]:text-muted-foreground",
              className
            )}
          />
        }
      >
        <span className="inline-flex items-center gap-2 truncate">
          <CalendarIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {currentValue && dayjs.isDayjs(currentValue) && currentValue.isValid()
              ? currentValue.format(format)
              : placeholder}
          </span>
        </span>
        {allowClear && selectedDate && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Xóa ngày"
            onClick={handleClear}
            className="ml-1 inline-flex items-center justify-center rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" />
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0 z-[1100]"
        align="start"
      >
        <Calendar
          mode="single"
          locale={vi}
          selected={selectedDate}
          defaultMonth={selectedDate}
          onSelect={handleSelect}
          disabled={disabledDate ? (date) => disabledDate(dayjs(date)) : undefined}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker }
