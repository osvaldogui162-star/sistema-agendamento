import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronDown, Check } from "lucide-react"

interface SelectOption {
  value: string
  label: string
  description?: string
  icon?: React.ReactNode
}

interface CustomSelectProps {
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

export function CustomSelect({
  options,
  value,
  onChange,
  placeholder = "Seleciona uma opção",
  className,
  disabled,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const selectRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  const selectedOption = options.find((opt) => opt.value === value)

  return (
    <div ref={selectRef} className={cn("relative z-50", className)}>
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border border-zinc-700 bg-zinc-900/50 px-4 py-3 text-left transition-all",
          "hover:border-amber-400/50 hover:bg-zinc-800/50",
          "focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20",
          isOpen && "border-amber-400 bg-zinc-800/50",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {selectedOption?.icon && (
            <div className="flex-shrink-0 text-amber-400">{selectedOption.icon}</div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-zinc-50 truncate">
              {selectedOption?.label || placeholder}
            </div>
            {selectedOption?.description && (
              <div className="text-xs text-zinc-500 truncate">{selectedOption.description}</div>
            )}
          </div>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-400 transition-transform flex-shrink-0",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute z-[10000] mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl backdrop-blur-md animate__animated animate__fadeInDown">
          <div className="max-h-60 overflow-y-auto p-2">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all",
                  "hover:bg-amber-400/10",
                  value === option.value && "bg-amber-400/20"
                )}
              >
                {option.icon && (
                  <div className="flex-shrink-0 text-amber-400">{option.icon}</div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-zinc-50">{option.label}</div>
                  {option.description && (
                    <div className="text-xs text-zinc-500">{option.description}</div>
                  )}
                </div>
                {value === option.value && (
                  <Check className="h-4 w-4 flex-shrink-0 text-amber-400" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

