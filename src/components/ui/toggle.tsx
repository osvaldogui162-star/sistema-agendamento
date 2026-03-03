import * as React from "react"
import { cn } from "@/lib/utils"

export interface ToggleProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string
  description?: string
}

const Toggle = React.forwardRef<HTMLInputElement, ToggleProps>(
  ({ className, label, description, checked, onChange, ...props }, ref) => {
    return (
      <div className="space-y-2">
        {label && (
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-zinc-300">{label}</label>
            <div className="relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors focus-within:outline-none focus-within:ring-2 focus-within:ring-amber-400/50 focus-within:ring-offset-2 focus-within:ring-offset-zinc-900">
              <input
                type="checkbox"
                ref={ref}
                checked={checked}
                onChange={onChange}
                className="peer sr-only"
                {...props}
              />
              <div
                className={cn(
                  "peer h-6 w-11 rounded-full border-2 transition-all duration-300",
                  checked
                    ? "border-amber-400 bg-amber-400"
                    : "border-zinc-700 bg-zinc-800"
                )}
              />
              <div
                className={cn(
                  "absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform duration-300",
                  checked ? "translate-x-5" : "translate-x-0"
                )}
              />
            </div>
          </div>
        )}
        {description && (
          <p className="text-xs text-zinc-500">
            {checked ? (
              <span className="text-amber-400">ON:</span>
            ) : (
              <span className="text-zinc-500">OFF:</span>
            )}{" "}
            {description}
          </p>
        )}
      </div>
    )
  }
)
Toggle.displayName = "Toggle"

export { Toggle }

