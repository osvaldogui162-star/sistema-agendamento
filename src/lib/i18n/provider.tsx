"use client"

import React, { createContext, useContext, useEffect, useState } from "react"
import { type LocaleCode, getLocaleConfig, formatCurrency, formatDate, formatDateTime, formatTime } from "./utils"

interface I18nContextType {
  locale: LocaleCode
  changeLocale: (locale: LocaleCode) => void
  t: (key: string) => string
  formatCurrency: (amount: number) => string
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string
  formatDateTime: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string
  formatTime: (date: Date | string) => string
  timezone: string
  currency: string
  isLoading: boolean
}

const I18nContext = createContext<I18nContextType | undefined>(undefined)

// Carregar mensagens
async function loadMessages(locale: LocaleCode) {
  try {
    const messages = await import(`@/messages/${locale}.json`)
    return messages.default
  } catch {
    // Fallback para pt-PT se não encontrar
    try {
      const messages = await import(`@/messages/pt-PT.json`)
      return messages.default
    } catch {
      return {}
    }
  }
}

export function I18nProvider({ children, tenantLocale, tenantTimezone, tenantCurrency }: {
  children: React.ReactNode
  tenantLocale?: LocaleCode
  tenantTimezone?: string
  tenantCurrency?: string
}) {
  // Always start with tenantLocale or default to avoid hydration mismatch
  const [locale, setLocale] = useState<LocaleCode>(tenantLocale || "pt-PT")
  const [messages, setMessages] = useState<Record<string, unknown>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isMounted, setIsMounted] = useState(false)

  // Only read cookie after component mounts (client-side only)
  React.useEffect(() => {
    setIsMounted(true)
    // Read cookie from client
    const cookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("locale="))
      ?.split("=")[1] as LocaleCode | undefined
    
    if (cookie && ["pt-PT", "en-US", "fr-FR"].includes(cookie)) {
      setLocale(cookie)
    } else if (tenantLocale) {
      setLocale(tenantLocale)
    }
  }, [tenantLocale])

  // Change locale function
  const changeLocale = React.useCallback((newLocale: LocaleCode) => {
    // Set cookie
    document.cookie = `locale=${newLocale}; path=/; max-age=31536000; SameSite=Lax`
    // Update state
    setLocale(newLocale)
    // Reload to apply changes
    setTimeout(() => {
      window.location.reload()
    }, 100)
  }, [])

  // Load messages when locale changes
  useEffect(() => {
    if (!isMounted) return // Don't load on server
    
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const msgs = await loadMessages(locale)
        if (!cancelled) {
          setMessages(msgs)
        }
      } catch (error) {
        console.error("Error loading messages:", error)
        if (!cancelled) {
          setMessages({})
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [locale, isMounted])

  const t = (key: string): string => {
    // Return key while loading or if messages are empty
    if (isLoading || Object.keys(messages).length === 0) {
      return key
    }
    const keys = key.split(".")
    let value: unknown = messages
    for (const k of keys) {
      if (typeof value === "object" && value !== null && k in value) {
        value = (value as Record<string, unknown>)[k]
      } else {
        return key
      }
      if (value === undefined) return key
    }
    return typeof value === "string" ? value : key
  }

  const config = getLocaleConfig(locale)
  const timezone = tenantTimezone || config.timezone
  const currency = tenantCurrency || config.currency

  const value: I18nContextType = {
    locale,
    changeLocale,
    t,
    formatCurrency: (amount: number) => formatCurrency(amount, locale),
    formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => formatDate(date, locale, options),
    formatDateTime: (date: Date | string, options?: Intl.DateTimeFormatOptions) => formatDateTime(date, locale, options),
    formatTime: (date: Date | string) => formatTime(date, locale),
    timezone,
    currency,
    isLoading: isLoading || !isMounted,
  }

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (context === undefined) {
    throw new Error("useI18n must be used within an I18nProvider")
  }
  return context
}

