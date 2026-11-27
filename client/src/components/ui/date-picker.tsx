import * as React from "react"
import dayjs, { type Dayjs } from "dayjs"
import { vi } from "date-fns/locale"
import { ChevronDownIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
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
  captionLayout?: React.ComponentProps<typeof Calendar>["captionLayout"]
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
  captionLayout = "dropdown",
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
        <span className="truncate">
          {currentValue && dayjs.isDayjs(currentValue) && currentValue.isValid()
            ? currentValue.format(format)
            : placeholder}
        </span>
        {allowClear && selectedDate && !disabled ? (
          <span className="ml-1 inline-flex shrink-0 items-center gap-1 text-muted-foreground">
            <span
              role="button"
              tabIndex={-1}
              aria-label="Xóa ngày"
              onClick={handleClear}
              className="inline-flex items-center justify-center rounded-sm p-0.5 hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-3" />
            </span>
            <ChevronDownIcon data-icon="inline-end" />
          </span>
        ) : (
          <ChevronDownIcon data-icon="inline-end" className="text-muted-foreground" />
        )}
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          mode="single"
          locale={vi}
          selected={selectedDate}
          captionLayout={captionLayout}
          defaultMonth={selectedDate}
          onSelect={handleSelect}
          disabled={disabledDate ? (date) => disabledDate(dayjs(date)) : undefined}
        />
      </PopoverContent>
    </Popover>
  )
}

export interface TimePickerProps {
  value?: Dayjs | null
  onChange?: (time: Dayjs | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  step?: number | string
}

function TimePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
  id,
  step,
}: TimePickerProps) {
  const showSeconds = step === 1 || step === "1"
  const strVal =
    value && dayjs.isDayjs(value) && value.isValid()
      ? value.format(showSeconds ? "HH:mm:ss" : "HH:mm")
      : ""

  return (
    <Input
      id={id}
      type="time"
      step={step}
      disabled={disabled}
      value={strVal}
      placeholder={placeholder}
      className={cn(
        "h-8 cursor-pointer bg-background text-xs appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none",
        className
      )}
      onClick={(e) => {
        if (disabled) return
        try {
          e.currentTarget.showPicker?.()
        } catch {
          // Ignore browsers that restrict showPicker()
        }
      }}
      onChange={(e) => {
        const raw = e.target.value
        if (!raw) {
          onChange?.(null)
          return
        }
        const [hh, mm, ss = 0] = raw.split(":").map(Number)
        if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
          onChange?.(
            dayjs()
              .hour(hh)
              .minute(mm)
              .second(Number.isNaN(ss) ? 0 : ss)
          )
        }
      }}
    />
  )
}

export { DatePicker, TimePicker }
