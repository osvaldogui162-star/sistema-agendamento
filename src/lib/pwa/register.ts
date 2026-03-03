"use client"

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log("[PWA] Service Worker registado com sucesso:", registration.scope)

        // Verificar atualizações periodicamente
        setInterval(() => {
          registration.update()
        }, 60 * 60 * 1000) // A cada hora

        // Escutar atualizações
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing
          if (newWorker) {
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                // Nova versão disponível
                console.log("[PWA] Nova versão disponível")
                // Podes disparar um evento customizado aqui para mostrar notificação ao utilizador
                window.dispatchEvent(
                  new CustomEvent("sw-update", { detail: { registration } })
                )
              }
            })
          }
        })
      })
      .catch((error) => {
        console.error("[PWA] Erro ao registar Service Worker:", error)
      })
  })

  // Escutar mensagens do Service Worker
  navigator.serviceWorker.addEventListener("message", (event) => {
    console.log("[PWA] Mensagem do Service Worker:", event.data)
  })

  // Escutar controlador mudando (nova versão ativada)
  let refreshing = false
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!refreshing) {
      refreshing = true
      console.log("[PWA] Nova versão ativada, recarregando página...")
      window.location.reload()
    }
  })
}

export function unregisterServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return
  }

  navigator.serviceWorker.ready.then((registration) => {
    registration.unregister()
  })
}

