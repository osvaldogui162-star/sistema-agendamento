"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import Image from "next/image"
import { ChevronDown, Globe } from "lucide-react"
import { getLocaleConfig, getAvailableLocales, type LocaleCode } from "@/lib/i18n/utils"

interface LanguageSelectorProps {
  currentLocale: LocaleCode
  onLocaleChange: (locale: LocaleCode) => void
  className?: string
}

export function LanguageSelector({
  currentLocale,
  onLocaleChange,
  className,
}: LanguageSelectorProps) {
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

  const currentConfig = getLocaleConfig(currentLocale)
  const availableLocales = getAvailableLocales()

  return (
    <div ref={selectRef} className={cn("relative z-50", className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/50 px-3 py-2 text-sm transition-all",
          "hover:border-amber-400/50 hover:bg-zinc-800/50",
          "focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20",
          isOpen && "border-amber-400 bg-zinc-800/50"
        )}
      >
        <Image
          src={currentConfig.flag}
          alt={currentConfig.name}
          width={20}
          height={15}
          className="rounded-sm object-cover border border-zinc-700/50"
          unoptimized
        />
        <span className="hidden sm:inline text-zinc-300">{currentConfig.name.split(" ")[0]}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-400 transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl backdrop-blur-md z-[10000] animate__animated animate__fadeInDown">
          <div className="p-2">
            {availableLocales.map((locale) => {
              const config = getLocaleConfig(locale)
              const isSelected = locale === currentLocale

              return (
                <button
                  key={locale}
                  type="button"
                  onClick={() => {
                    onLocaleChange(locale)
                    setIsOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all",
                    "hover:bg-amber-400/10",
                    isSelected && "bg-amber-400/20"
                  )}
                >
                  <Image
                    src={config.flag}
                    alt={config.name}
                    width={32}
                    height={24}
                    className="rounded-sm object-cover border border-zinc-700/50 flex-shrink-0"
                    unoptimized
                  />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-zinc-50">{config.name}</div>
                    <div className="text-xs text-zinc-500">{config.timezone}</div>
                  </div>
                  {isSelected && (
                    <div className="h-2 w-2 rounded-full bg-amber-400 flex-shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

