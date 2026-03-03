export type Locale = "pt-PT" | "en-US" | "fr-FR"

export interface LocaleConfig {
  locale: Locale
  currency: string
  currencySymbol: string
  dateFormat: string
  timezone: string
  flag: string
  name: string
}

