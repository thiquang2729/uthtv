import * as React from "react"
import dayjs, { type Dayjs } from "dayjs"
import { vi } from "date-fns/locale"
import {
  CalendarDays,
  ChevronDownIcon,
  ChevronLeft,
  ChevronRight,
  XIcon,
} from "lucide-react"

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
  startMonth?: Date
  endMonth?: Date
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
  startMonth,
  endMonth,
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

  const currentYear = new Date().getFullYear()
  const selectedYear = selectedDate?.getFullYear()
  const resolvedStartMonth =
    startMonth ??
    new Date(
      Math.min(2020, currentYear - 5, selectedYear ?? currentYear),
      0
    )
  const resolvedEndMonth =
    endMonth ??
    new Date(
      Math.max(currentYear + 5, selectedYear ?? currentYear),
      11
    )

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
          startMonth={resolvedStartMonth}
          endMonth={resolvedEndMonth}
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

export interface MonthPickerProps {
  month: number
  year: number
  onChange: (month: number, year: number) => void
  minYear?: number
  maxYear?: number
  disabled?: boolean
  align?: "start" | "center" | "end"
  showIcon?: boolean
  variant?: "default" | "ghost"
  size?: "sm" | "default"
  className?: string
}

const MONTH_ITEMS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: `Tháng ${idx + 1}`,
}))

function MonthPicker({
  month,
  year,
  onChange,
  minYear = 2023,
  maxYear = new Date().getFullYear() + 5,
  disabled = false,
  align = "start",
  showIcon,
  variant = "default",
  size = "default",
  className,
}: MonthPickerProps) {
  const [open, setOpen] = React.useState(false)
  const [viewYear, setViewYear] = React.useState(year)
  const [mode, setMode] = React.useState<"month" | "year">("month")

  React.useEffect(() => {
    if (open) {
      setViewYear(year)
      setMode("month")
    }
  }, [open, year])

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  const isAlreadyCurrentMonth = month === currentMonth && year === currentYear
  const resolvedShowIcon = showIcon ?? variant === "default"

  const yearList = React.useMemo(() => {
    const start = Math.min(minYear, year)
    const end = Math.max(maxYear, year)
    const arr: number[] = []
    for (let y = start; y <= end; y += 1) arr.push(y)
    return arr
  }, [minYear, maxYear, year])

  const handleSelectMonth = (m: number) => {
    onChange(m, viewYear)
    setOpen(false)
  }

  const handleSelectToday = () => {
    setViewYear(currentYear)
    onChange(currentMonth, currentYear)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-label={`Chọn tháng, hiện tại Tháng ${String(month).padStart(2, "0")}/${year}`}
            className={cn(
              "inline-flex items-center justify-between gap-2 whitespace-nowrap rounded-lg transition-colors outline-none cursor-pointer disabled:pointer-events-none disabled:opacity-50",
              variant === "default"
                ? "border border-solid border-slate-200 bg-white text-slate-800 shadow-sm hover:border-[#007a73]/50 hover:bg-slate-50/70 focus-visible:border-[#007a73] focus-visible:ring-2 focus-visible:ring-[#007a73]/15"
                : "border-0 bg-transparent text-slate-800 hover:bg-white/80",
              size === "sm" ? "h-8 px-2.5 text-xs font-semibold" : "h-9 px-3 text-xs font-semibold",
              className
            )}
          />
        }
      >
        <span className="inline-flex items-center gap-1.5 truncate tabular-nums">
          {resolvedShowIcon && (
            <CalendarDays className="size-3.5 shrink-0 text-[#007a73]" />
          )}
          <span>
            Tháng {String(month).padStart(2, "0")}/{year}
          </span>
        </span>
        <ChevronDownIcon
          className={cn(
            "size-3.5 shrink-0 text-slate-400 transition-transform duration-150",
            open && "rotate-180 text-[#007a73]"
          )}
        />
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        className="w-[268px] rounded-xl border border-solid border-slate-200/90 bg-white p-3 shadow-xl gap-0"
      >
        {/* Header chuyển năm */}
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-0 border-b border-solid border-slate-100">
          <button
            type="button"
            disabled={viewYear <= minYear || mode === "year"}
            onClick={() => setViewYear((y) => Math.max(minYear, y - 1))}
            aria-label="Năm trước"
            className="inline-flex size-7 items-center justify-center rounded-lg border-0 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => setMode((prev) => (prev === "month" ? "year" : "month"))}
            className="inline-flex items-center gap-1 rounded-lg border-0 bg-transparent px-2.5 py-1 text-sm font-bold text-slate-900 tabular-nums transition-colors hover:bg-teal-50 hover:text-[#007a73] cursor-pointer"
            title={mode === "month" ? "Bấm để chọn nhanh năm" : "Quay lại chọn tháng"}
          >
            <span>Năm {viewYear}</span>
            <ChevronDownIcon
              className={cn(
                "size-3.5 text-slate-400 transition-transform duration-150",
                mode === "year" && "rotate-180 text-[#007a73]"
              )}
            />
          </button>

          <button
            type="button"
            disabled={viewYear >= maxYear || mode === "year"}
            onClick={() => setViewYear((y) => Math.min(maxYear, y + 1))}
            aria-label="Năm sau"
            className="inline-flex size-7 items-center justify-center rounded-lg border-0 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Lưới 3x4 tháng hoặc lưới năm */}
        {mode === "month" ? (
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_ITEMS.map((item) => {
              const isSelected = item.value === month && viewYear === year
              const isCurrent = item.value === currentMonth && viewYear === currentYear
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleSelectMonth(item.value)}
                  className={cn(
                    "relative flex h-9 items-center justify-center rounded-lg border-0 text-xs transition-all cursor-pointer tabular-nums",
                    isSelected
                      ? "bg-[#007a73] font-bold text-white shadow-sm"
                      : isCurrent
                        ? "bg-teal-50 font-semibold text-[#007a73] ring-1 ring-inset ring-[#007a73]/30 hover:bg-teal-100/80"
                        : "bg-slate-50/70 font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  <span>{item.label}</span>
                  {isCurrent && !isSelected && (
                    <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#007a73]" />
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {yearList.map((y) => {
              const isSelectedYear = y === viewYear
              const isCurrentYear = y === currentYear
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    setViewYear(y)
                    setMode("month")
                  }}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-lg border-0 text-xs transition-all cursor-pointer tabular-nums",
                    isSelectedYear
                      ? "bg-[#007a73] font-bold text-white shadow-sm"
                      : isCurrentYear
                        ? "bg-teal-50 font-semibold text-[#007a73] ring-1 ring-inset ring-[#007a73]/30 hover:bg-teal-100/80"
                        : "bg-slate-50/70 font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  {y}
                </button>
              )
            })}
          </div>
        )}

        {/* Footer nhanh */}
        <div className="mt-2.5 pt-2.5 border-0 border-t border-solid border-slate-100 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400 tabular-nums">
            Hôm nay: {String(currentMonth).padStart(2, "0")}/{currentYear}
          </span>
          <button
            type="button"
            disabled={isAlreadyCurrentMonth}
            onClick={handleSelectToday}
            className="rounded-md border-0 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#007a73] transition-colors hover:bg-teal-100 disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
          >
            Tháng này
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker, TimePicker, MonthPicker }
