// Service Worker para Barbers Platform
const CACHE_NAME = 'barbers-platform-v1'
const RUNTIME_CACHE = 'barbers-platform-runtime-v1'
const OFFLINE_URL = '/offline'

// Recursos para cache estático
const STATIC_ASSETS = [
  '/',
  '/offline',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
]

// Estratégias de cache
const CACHE_STRATEGIES = {
  // Cache First - para assets estáticos
  CACHE_FIRST: 'cache-first',
  // Network First - para dados dinâmicos
  NETWORK_FIRST: 'network-first',
  // Stale While Revalidate - para recursos que podem ser atualizados
  STALE_WHILE_REVALIDATE: 'stale-while-revalidate',
}

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...')
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching static assets')
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[Service Worker] Failed to cache some assets:', err)
      })
    })
  )
  
  // Força a ativação imediata
  self.skipWaiting()
})

// Ativação do Service Worker
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...')
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== RUNTIME_CACHE) {
            console.log('[Service Worker] Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          }
        })
      )
    })
  )
  
  // Assume controle imediato de todas as páginas
  return self.clients.claim()
})

// Interceptação de requisições
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Ignorar requisições não-GET
  if (request.method !== 'GET') {
    return
  }

  // Ignorar requisições de API do Supabase (sempre usar network)
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase.co')) {
    event.respondWith(networkOnly(request))
    return
  }

  // Ignorar requisições de imagens externas
  if (url.hostname.includes('unsplash.com') || url.hostname.includes('pexels.com')) {
    event.respondWith(networkFirst(request))
    return
  }

  // Estratégia baseada no tipo de recurso
  if (request.destination === 'document') {
    // Páginas HTML - Network First com fallback offline
    event.respondWith(networkFirstWithOfflineFallback(request))
  } else if (request.destination === 'image' || request.destination === 'font') {
    // Imagens e fontes - Cache First
    event.respondWith(cacheFirst(request))
  } else if (request.destination === 'script' || request.destination === 'style') {
    // Scripts e estilos - Stale While Revalidate
    event.respondWith(staleWhileRevalidate(request))
  } else {
    // Outros recursos - Network First
    event.respondWith(networkFirst(request))
  }
})

// Estratégia: Cache First
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)
  
  if (cached) {
    return cached
  }
  
  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    console.error('[Service Worker] Cache First failed:', error)
    throw error
  }
}

// Estratégia: Network First
async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE)
  
  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    const cached = await cache.match(request)
    if (cached) {
      return cached
    }
    throw error
  }
}

// Estratégia: Stale While Revalidate
async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE)
  const cached = await cache.match(request)
  
  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  }).catch(() => null)
  
  return cached || (await fetchPromise) || new Response('Offline', { status: 503 })
}

// Network First com fallback para página offline
async function networkFirstWithOfflineFallback(request) {
  const cache = await caches.open(RUNTIME_CACHE)
  
  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    const cached = await cache.match(request)
    if (cached) {
      return cached
    }
    
    // Fallback para página offline
    const offlinePage = await cache.match(OFFLINE_URL)
    if (offlinePage) {
      return offlinePage
    }
    
    // Se não houver página offline em cache, retornar resposta básica
    return new Response(
      `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Offline - Barbers Platform</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              background: #09090b;
              color: #fafafa;
              text-align: center;
              padding: 20px;
            }
            h1 { color: #fbbf24; }
          </style>
        </head>
        <body>
          <div>
            <h1>🔌 Estás offline</h1>
            <p>A tua ligação à internet foi interrompida.</p>
            <p>Algumas funcionalidades podem não estar disponíveis.</p>
          </div>
        </body>
      </html>
      `,
      {
        headers: { 'Content-Type': 'text/html' },
      }
    )
  }
}

// Network Only (para APIs)
async function networkOnly(request) {
  try {
    return await fetch(request)
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Network error', offline: true }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}

// Mensagens do Service Worker
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
  
  if (event.data && event.data.type === 'CACHE_URLS') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(event.data.urls)
      })
    )
  }
})

// Sincronização em background (quando voltar online)
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync())
  }
})

async function doBackgroundSync() {
  console.log('[Service Worker] Background sync triggered')
  // Implementar lógica de sincronização aqui
}

// Notificações push
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {}
  const title = data.title || 'Barbers Platform'
  const options = {
    body: data.body || 'Nova notificação',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-96x96.png',
    vibrate: [200, 100, 200],
    data: data.data || {},
    tag: data.tag || 'default',
    requireInteraction: data.requireInteraction || false,
    actions: data.actions || [],
  }
  
  event.waitUntil(
    self.registration.showNotification(title, options)
  )
})

// Clique em notificações
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  
  const urlToOpen = event.notification.data?.url || '/'
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Verificar se já existe uma janela aberta
      for (const client of clientList) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus()
        }
      }
      // Abrir nova janela
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen)
      }
    })
  )
})

