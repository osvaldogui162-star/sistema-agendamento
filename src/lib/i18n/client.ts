"use client"

import { useState } from "react"
import { type LocaleCode } from "./utils"

const LOCALE_COOKIE_NAME = "locale"

// Helper to get locale from cookie
function getLocaleFromCookie(): LocaleCode {
  if (typeof window === "undefined") return "pt-PT"
  const cookieLocale = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${LOCALE_COOKIE_NAME}=`))
    ?.split("=")[1] as LocaleCode | undefined
  if (cookieLocale && ["pt-PT", "en-US", "fr-FR"].includes(cookieLocale)) {
    return cookieLocale
  }
  return "pt-PT"
}

export function useLocale() {
  const [locale, setLocale] = useState<LocaleCode>(() => getLocaleFromCookie())
  const isLoading = false

  const changeLocale = (newLocale: LocaleCode) => {
    // Set cookie first
    document.cookie = `${LOCALE_COOKIE_NAME}=${newLocale}; path=/; max-age=31536000; SameSite=Lax`
    // Update state
    setLocale(newLocale)
    // Small delay to ensure cookie is set, then reload
    setTimeout(() => {
      window.location.reload()
    }, 100)
  }

  return { locale, changeLocale, isLoading }
}

