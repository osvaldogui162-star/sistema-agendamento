"use client"

export interface NotificationOptions {
  title: string
  body: string
  icon?: string
  badge?: string
  tag?: string
  data?: Record<string, any>
  requireInteraction?: boolean
  actions?: NotificationAction[]
  vibrate?: number[]
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) {
    console.warn("[PWA] Este navegador não suporta notificações")
    return "denied"
  }

  if (Notification.permission === "granted") {
    return "granted"
  }

  if (Notification.permission === "denied") {
    console.warn("[PWA] Permissão de notificações negada")
    return "denied"
  }

  const permission = await Notification.requestPermission()
  return permission
}

export async function showNotification(options: NotificationOptions): Promise<void> {
  const permission = await requestNotificationPermission()

  if (permission !== "granted") {
    console.warn("[PWA] Permissão de notificações não concedida")
    return
  }

  // Verificar se Service Worker está disponível
  if ("serviceWorker" in navigator && navigator.serviceWorker.ready) {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification(options.title, {
      body: options.body,
      icon: options.icon || "/icons/icon-192x192.png",
      badge: options.badge || "/icons/icon-96x96.png",
      tag: options.tag,
      data: options.data,
      requireInteraction: options.requireInteraction,
      actions: options.actions,
      vibrate: options.vibrate || [200, 100, 200],
    })
  } else {
    // Fallback para notificações do navegador
    new Notification(options.title, {
      body: options.body,
      icon: options.icon || "/icons/icon-192x192.png",
      tag: options.tag,
      data: options.data,
    })
  }
}

export async function subscribeToPushNotifications(
  serverKey: string
): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    console.warn("[PWA] Push notifications não suportadas")
    return null
  }

  const permission = await requestNotificationPermission()
  if (permission !== "granted") {
    console.warn("[PWA] Permissão de notificações não concedida")
    return null
  }

  try {
    const registration = await navigator.serviceWorker.ready

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(serverKey),
    })

    return subscription
  } catch (error) {
    console.error("[PWA] Erro ao subscrever push notifications:", error)
    return null
  }
}

export async function unsubscribeFromPushNotifications(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) {
    return false
  }

  try {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()

    if (subscription) {
      await subscription.unsubscribe()
      return true
    }

    return false
  } catch (error) {
    console.error("[PWA] Erro ao cancelar subscrição:", error)
    return false
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")

  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }

  return outputArray
}

