import * as React from "react"
import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"

import { cn } from "@/lib/utils"

export interface AutocompleteOption {
  value: string
  label?: React.ReactNode
}

export interface AutocompleteInputProps {
  value?: string
  onChange?: (value: string) => void
  options?: AutocompleteOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
}

function AutocompleteInput({
  value = "",
  onChange,
  options = [],
  placeholder,
  disabled = false,
  className,
  id,
}: AutocompleteInputProps) {
  const stringItems = React.useMemo(
    () => options.map((o) => o.value),
    [options]
  )

  const labelMap = React.useMemo(() => {
    const map = new Map<string, React.ReactNode>()
    for (const opt of options) {
      map.set(opt.value, opt.label ?? opt.value)
    }
    return map
  }, [options])

  return (
    <AutocompletePrimitive.Root
      items={stringItems}
      value={value}
      onValueChange={(nextValue) => onChange?.(nextValue)}
      disabled={disabled}
    >
      <AutocompletePrimitive.Input
        id={id}
        placeholder={placeholder}
        data-slot="autocomplete-input"
        className={cn(
          "flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
      />
      {stringItems.length > 0 && (
        <AutocompletePrimitive.Portal>
          <AutocompletePrimitive.Positioner
            sideOffset={4}
            align="start"
            className="pointer-events-auto isolate z-[1100]"
          >
            <AutocompletePrimitive.Popup
              data-slot="popover-content"
              className="pointer-events-auto z-[1100] max-h-60 min-w-[var(--anchor-width)] origin-[var(--transform-origin)] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none empty:hidden"
            >
              <AutocompletePrimitive.List>
                {(item: string) => (
                  <AutocompletePrimitive.Item
                    key={item}
                    value={item}
                    className="flex cursor-pointer items-center rounded-md px-2 py-1.5 text-xs outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                  >
                    {labelMap.get(item) ?? item}
                  </AutocompletePrimitive.Item>
                )}
              </AutocompletePrimitive.List>
            </AutocompletePrimitive.Popup>
          </AutocompletePrimitive.Positioner>
        </AutocompletePrimitive.Portal>
      )}
    </AutocompletePrimitive.Root>
  )
}

export { AutocompleteInput }
