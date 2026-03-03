import { Locale } from "@/lib/i18n/types"

// Configurações de região por locale
export const localeConfig = {
  "pt-PT": {
    locale: "pt-PT",
    currency: "EUR",
    currencySymbol: "€",
    dateFormat: "pt-PT",
    timezone: "Europe/Lisbon",
    flag: "https://flagcdn.com/w40/pt.png",
    flagEmoji: "🇵🇹",
    name: "Português (Portugal)",
  },
  "en-US": {
    locale: "en-US",
    currency: "USD",
    currencySymbol: "$",
    dateFormat: "en-US",
    timezone: "America/New_York",
    flag: "https://flagcdn.com/w40/us.png",
    flagEmoji: "🇺🇸",
    name: "English (United States)",
  },
  "fr-FR": {
    locale: "fr-FR",
    currency: "EUR",
    currencySymbol: "€",
    dateFormat: "fr-FR",
    timezone: "Europe/Paris",
    flag: "https://flagcdn.com/w40/fr.png",
    flagEmoji: "🇫🇷",
    name: "Français (France)",
  },
} as const

export type LocaleCode = keyof typeof localeConfig

// Formatar moeda por região
export function formatCurrency(amount: number, locale: LocaleCode = "pt-PT"): string {
  const config = localeConfig[locale]
  return new Intl.NumberFormat(config.dateFormat, {
    style: "currency",
    currency: config.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Formatar data por região
export function formatDate(
  date: Date | string,
  locale: LocaleCode = "pt-PT",
  options?: Intl.DateTimeFormatOptions
): string {
  const config = localeConfig[locale]
  const dateObj = typeof date === "string" ? new Date(date) : date

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...options,
  }

  return new Intl.DateTimeFormat(config.dateFormat, defaultOptions).format(dateObj)
}

// Formatar data e hora por região
export function formatDateTime(
  date: Date | string,
  locale: LocaleCode = "pt-PT",
  options?: Intl.DateTimeFormatOptions
): string {
  const config = localeConfig[locale]
  const dateObj = typeof date === "string" ? new Date(date) : date

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  }

  return new Intl.DateTimeFormat(config.dateFormat, defaultOptions).format(dateObj)
}

// Formatar apenas hora
export function formatTime(
  date: Date | string,
  locale: LocaleCode = "pt-PT"
): string {
  const config = localeConfig[locale]
  const dateObj = typeof date === "string" ? new Date(date) : date

  return new Intl.DateTimeFormat(config.dateFormat, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dateObj)
}

// Converter data para timezone específico
export function convertToTimezone(
  date: Date | string,
  timezone: string
): Date {
  const dateObj = typeof date === "string" ? new Date(date) : date
  const dateString = dateObj.toLocaleString("en-US", { timeZone: timezone })
  return new Date(dateString)
}

// Obter configuração de locale
export function getLocaleConfig(locale: LocaleCode) {
  return localeConfig[locale]
}

// Obter todos os locales disponíveis
export function getAvailableLocales() {
  return Object.keys(localeConfig) as LocaleCode[]
}

