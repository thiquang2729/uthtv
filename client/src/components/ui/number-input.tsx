import * as React from "react"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"

export interface NumberInputProps {
  value?: number | null
  defaultValue?: number | null
  onChange?: (value: number | null) => void
  onBlur?: React.FocusEventHandler<HTMLInputElement>
  onPressEnter?: React.KeyboardEventHandler<HTMLInputElement>
  min?: number
  max?: number
  step?: number
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  addonAfter?: React.ReactNode
  addonBefore?: React.ReactNode
  prefix?: React.ReactNode
  suffix?: React.ReactNode
  thousandSeparator?: boolean
  formatter?: (value: number | string | undefined) => string
  parser?: (displayValue: string | undefined) => number | string
  className?: string
  style?: React.CSSProperties
  id?: string
  autoFocus?: boolean
}

function formatThousands(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return ""
  const parts = String(val).split(".")
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  return parts.join(".")
}

function NumberInput({
  value,
  defaultValue,
  onChange,
  onBlur,
  onPressEnter,
  min,
  max,
  step = 1,
  placeholder,
  disabled = false,
  readOnly = false,
  addonAfter,
  addonBefore,
  prefix,
  suffix,
  thousandSeparator = false,
  formatter,
  parser,
  className,
  style,
  id,
  autoFocus,
}: NumberInputProps) {
  const isControlled = value !== undefined
  const [internalVal, setInternalVal] = React.useState<number | null>(
    defaultValue ?? null
  )
  const numericVal = isControlled ? (value ?? null) : internalVal

  const useFormattedText = Boolean(thousandSeparator || formatter || parser)
  const [focused, setFocused] = React.useState(false)
  const [rawText, setRawText] = React.useState("")

  const displayString = React.useMemo(() => {
    if (focused && useFormattedText) {
      return rawText
    }
    if (numericVal === null || numericVal === undefined || Number.isNaN(numericVal)) {
      return ""
    }
    if (formatter) {
      return formatter(numericVal)
    }
    if (thousandSeparator) {
      return formatThousands(numericVal)
    }
    return String(numericVal)
  }, [focused, useFormattedText, rawText, numericVal, formatter, thousandSeparator])

  const commitNumber = (next: number | null) => {
    let clamped = next
    if (clamped !== null && !Number.isNaN(clamped)) {
      if (min !== undefined && clamped < min) clamped = min
      if (max !== undefined && clamped > max) clamped = max
    } else {
      clamped = null
    }
    if (!isControlled) {
      setInternalVal(clamped)
    }
    onChange?.(clamped)
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setRawText(raw)
    if (raw.trim() === "" || raw.trim() === "-") {
      if (!isControlled) setInternalVal(null)
      onChange?.(null)
      return
    }
    const cleaned = parser
      ? String(parser(raw))
      : raw.replace(/[,$\s₫VNĐvnd]/gi, "")
    const parsed = Number(cleaned)
    if (!Number.isNaN(parsed)) {
      let clamped = parsed
      if (min !== undefined && clamped < min) clamped = min
      if (max !== undefined && clamped > max) clamped = max
      if (!isControlled) setInternalVal(clamped)
      onChange?.(clamped)
    }
  }

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    if (raw === "") {
      commitNumber(null)
      return
    }
    const parsed = Number(raw)
    if (!Number.isNaN(parsed)) {
      commitNumber(parsed)
    }
  }

  const startAddon = addonBefore ?? prefix
  const endAddon = addonAfter ?? suffix

  if (startAddon || endAddon) {
    return (
      <InputGroup
        style={style}
        className={cn("h-8 w-full", className)}
      >
        {startAddon && (
          <InputGroupAddon align="inline-start">
            <InputGroupText className="text-xs">{startAddon}</InputGroupText>
          </InputGroupAddon>
        )}
        <InputGroupInput
          id={id}
          type={useFormattedText ? "text" : "number"}
          inputMode="decimal"
          min={useFormattedText ? undefined : min}
          max={useFormattedText ? undefined : max}
          step={useFormattedText ? undefined : step}
          value={displayString}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          autoFocus={autoFocus}
          className="text-xs tabular-nums"
          onFocus={() => {
            setFocused(true)
            setRawText(
              numericVal === null || numericVal === undefined
                ? ""
                : formatter
                ? formatter(numericVal)
                : thousandSeparator
                ? formatThousands(numericVal)
                : String(numericVal)
            )
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onPressEnter?.(e)
            }
          }}
          onChange={useFormattedText ? handleTextChange : handleNumberChange}
        />
        {endAddon && (
          <InputGroupAddon align="inline-end">
            <InputGroupText className="text-xs">{endAddon}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    )
  }

  return (
    <Input
      id={id}
      style={style}
      type={useFormattedText ? "text" : "number"}
      inputMode="decimal"
      min={useFormattedText ? undefined : min}
      max={useFormattedText ? undefined : max}
      step={useFormattedText ? undefined : step}
      value={displayString}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      autoFocus={autoFocus}
      className={cn("h-8 bg-background text-xs tabular-nums", className)}
      onFocus={() => {
        setFocused(true)
        setRawText(
          numericVal === null || numericVal === undefined
            ? ""
            : formatter
            ? formatter(numericVal)
            : thousandSeparator
            ? formatThousands(numericVal)
            : String(numericVal)
        )
      }}
      onBlur={(e) => {
        setFocused(false)
        onBlur?.(e)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          onPressEnter?.(e)
        }
      }}
      onChange={useFormattedText ? handleTextChange : handleNumberChange}
    />
  )
}

export { NumberInput }
