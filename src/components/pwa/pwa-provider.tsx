"use client"

import { useEffect } from "react"
import { registerServiceWorker } from "@/lib/pwa/register"
import { InstallPrompt } from "./install-prompt"
import { UpdatePrompt } from "./update-prompt"

export function PWAProvider() {
  useEffect(() => {
    registerServiceWorker()
  }, [])

  return (
    <>
      <InstallPrompt />
      <UpdatePrompt />
    </>
  )
}

