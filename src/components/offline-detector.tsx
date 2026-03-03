"use client"

import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"

export function OfflineDetector() {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const handleOffline = () => {
      // Não redirecionar se já estiver na página offline
      if (pathname !== "/offline") {
        router.push("/offline")
      }
    }

    const handleOnline = () => {
      // Se estiver na página offline e voltar online, redirecionar para home
      if (pathname === "/offline") {
        router.push("/")
      }
    }

    // Verificar status inicial
    if (!navigator.onLine && pathname !== "/offline") {
      router.push("/offline")
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [router, pathname])

  return null
}

