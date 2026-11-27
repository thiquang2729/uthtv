import * as React from "react"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface SelectFieldOption<V = any> {
  value: V
  label: React.ReactNode
  disabled?: boolean
}

export interface SelectFieldProps<V = any> {
  value?: V
  defaultValue?: V
  onChange?: (value: any) => void
  options?: SelectFieldOption<V>[]
  children?: React.ReactNode
  placeholder?: string
  allowClear?: boolean
  showSearch?: boolean
  filterOption?: boolean | ((input: string, option?: SelectFieldOption<V>) => boolean)
  optionFilterProp?: string
  mode?: "multiple" | "tags"
  multiple?: boolean
  disabled?: boolean
  size?: "sm" | "middle" | "large" | "default"
  className?: string
  style?: React.CSSProperties
  id?: string
}

const EMPTY_SENTINEL = "__UTH_SELECT_EMPTY__"

function encodeVal(val: unknown): string {
  if (val === undefined || val === null || val === "") return EMPTY_SENTINEL
  if (typeof val === "boolean") return val ? "__bool:true" : "__bool:false"
  if (typeof val === "number") return `__num:${val}`
  return String(val)
}

function SelectOption(_props: {
  value: any
  children?: React.ReactNode
  disabled?: boolean
  label?: React.ReactNode
}) {
  return null
}

function extractOptionsFromChildren(
  children: React.ReactNode
): SelectFieldOption[] {
  const result: SelectFieldOption[] = []
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as {
      value?: any
      children?: React.ReactNode
      label?: React.ReactNode
      disabled?: boolean
    }
    if ("value" in props) {
      result.push({
        value: props.value,
        label: props.label ?? props.children ?? String(props.value),
        disabled: props.disabled,
      })
    }
  })
  return result
}

function getLabelText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(getLabelText).join(" ")
  if (React.isValidElement(node)) {
    return getLabelText((node.props as { children?: React.ReactNode }).children)
  }
  return ""
}

function SelectField<V = any>({
  value,
  defaultValue,
  onChange,
  options,
  children,
  placeholder = "Chọn...",
  allowClear = false,
  showSearch = false,
  filterOption,
  mode,
  multiple,
  disabled = false,
  size = "default",
  className,
  style,
  id,
}: SelectFieldProps<V>) {
  const isMultiple = Boolean(multiple || mode === "multiple" || mode === "tags")
  const [search, setSearch] = React.useState("")

  const allOptions = React.useMemo<SelectFieldOption[]>(() => {
    if (options && options.length > 0) return options
    return extractOptionsFromChildren(children)
  }, [options, children])

  const encodedMap = React.useMemo(() => {
    const map = new Map<string, SelectFieldOption>()
    for (const opt of allOptions) {
      map.set(encodeVal(opt.value), opt)
    }
    return map
  }, [allOptions])

  const filteredOptions = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!showSearch || !q) return allOptions
    return allOptions.filter((opt) => {
      if (typeof filterOption === "function") {
        return filterOption(search, opt)
      }
      const text = `${getLabelText(opt.label)} ${String(opt.value ?? "")}`.toLowerCase()
      return text.includes(q)
    })
  }, [allOptions, search, showSearch, filterOption])

  const triggerSize = size === "sm" ? "sm" : "default"

  if (isMultiple) {
    const isControlled = value !== undefined
    const [internalMulti, setInternalMulti] = React.useState<any[]>(
      Array.isArray(defaultValue) ? defaultValue : []
    )
    const currentMulti = isControlled
      ? Array.isArray(value)
        ? value
        : []
      : internalMulti

    const encodedValues = currentMulti.map(encodeVal)

    const items = allOptions.map((opt) => ({
      value: encodeVal(opt.value),
      label: getLabelText(opt.label) || String(opt.value),
    }))

    return (
      <Select
        multiple
        items={items}
        value={encodedValues}
        disabled={disabled}
        onValueChange={(nextEncoded: string[]) => {
          const decoded = nextEncoded
            .map((enc) => encodedMap.get(enc)?.value)
            .filter((v) => v !== undefined)
          if (!isControlled) setInternalMulti(decoded)
          onChange?.(decoded)
        }}
      >
        <SelectTrigger
          id={id}
          size={triggerSize}
          style={style}
          className={cn("w-full text-xs", className)}
        >
          <SelectValue>
            {(selected: string[]) => {
              if (!selected || selected.length === 0) {
                return (
                  <span className="text-muted-foreground">{placeholder}</span>
                )
              }
              const labels = selected.map(
                (enc) => encodedMap.get(enc)?.label ?? enc
              )
              return (
                <span className="flex flex-1 flex-wrap items-center gap-1 truncate">
                  {labels.map((lbl, idx) => (
                    <span
                      key={selected[idx]}
                      className="inline-flex max-w-[180px] items-center truncate rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground"
                    >
                      {lbl}
                    </span>
                  ))}
                </span>
              )
            }}
          </SelectValue>
          {allowClear && currentMulti.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Xóa chọn"
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                if (!isControlled) setInternalMulti([])
                onChange?.([])
              }}
              className="mr-0.5 inline-flex items-center justify-center rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-3" />
            </span>
          )}
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {showSearch && (
            <div className="border-b border-border p-1.5">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Tìm kiếm..."
                className="h-7 text-xs"
              />
            </div>
          )}
          <SelectGroup>
            {filteredOptions.length === 0 ? (
              <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                Không có dữ liệu
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const enc = encodeVal(opt.value)
                return (
                  <SelectItem key={enc} value={enc} disabled={opt.disabled}>
                    {opt.label}
                  </SelectItem>
                )
              })
            )}
          </SelectGroup>
        </SelectContent>
      </Select>
    )
  }

  const isControlled = value !== undefined
  const [internalSingle, setInternalSingle] = React.useState<any>(defaultValue)
  const currentSingle = isControlled ? value : internalSingle
  const encodedCurrent = encodeVal(currentSingle)
  const hasSelection = encodedCurrent !== EMPTY_SENTINEL

  const items = [
    { value: EMPTY_SENTINEL, label: placeholder },
    ...allOptions.map((opt) => ({
      value: encodeVal(opt.value),
      label: getLabelText(opt.label) || String(opt.value),
    })),
  ]

  return (
    <Select
      items={items}
      value={encodedCurrent}
      disabled={disabled}
      onValueChange={(nextEnc: string | null) => {
        if (!nextEnc || nextEnc === EMPTY_SENTINEL) {
          if (!isControlled) setInternalSingle(undefined)
          onChange?.(undefined)
          return
        }
        const matched = encodedMap.get(nextEnc)
        const decoded = matched ? matched.value : nextEnc
        if (!isControlled) setInternalSingle(decoded)
        onChange?.(decoded)
      }}
    >
      <SelectTrigger
        id={id}
        size={triggerSize}
        style={style}
        data-placeholder={!hasSelection ? "" : undefined}
        className={cn("w-full text-xs", className)}
      >
        <SelectValue>
          {(selectedEnc: string) => {
            if (!selectedEnc || selectedEnc === EMPTY_SENTINEL) {
              return (
                <span className="text-muted-foreground">{placeholder}</span>
              )
            }
            const matched = encodedMap.get(selectedEnc)
            return matched ? matched.label : selectedEnc
          }}
        </SelectValue>
        {allowClear && hasSelection && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Xóa chọn"
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              if (!isControlled) setInternalSingle(undefined)
              onChange?.(undefined)
            }}
            className="mr-0.5 inline-flex items-center justify-center rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-3" />
          </span>
        )}
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {showSearch && (
          <div className="border-b border-border p-1.5">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Tìm kiếm..."
              className="h-7 text-xs"
            />
          </div>
        )}
        <SelectGroup>
          {allowClear && hasSelection && (
            <SelectItem value={EMPTY_SENTINEL}>
              <span className="text-muted-foreground italic">
                — Bỏ chọn —
              </span>
            </SelectItem>
          )}
          {filteredOptions.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              Không có dữ liệu
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const enc = encodeVal(opt.value)
              return (
                <SelectItem key={enc} value={enc} disabled={opt.disabled}>
                  {opt.label}
                </SelectItem>
              )
            })
          )}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

const SelectWithOption = Object.assign(SelectField, {
  Option: SelectOption,
})

export { SelectWithOption as SelectField, SelectOption }
