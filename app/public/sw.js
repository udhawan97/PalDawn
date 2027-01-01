const CACHE_PREFIX = 'paldawn-foundation-'
const BUILD_ID = '__PALDAWN_BUILD_ID__'
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`
const UPDATE_REQUEST_MESSAGE = 'PALDAWN_REQUEST_UPDATE'
const UPDATE_PREPARE_MESSAGE = 'PALDAWN_PREPARE_UPDATE'
const UPDATE_PREPARED_MESSAGE = 'PALDAWN_UPDATE_PREPARED'
const UPDATE_CANCEL_MESSAGE = 'PALDAWN_CANCEL_UPDATE'
const UPDATE_RELOAD_MESSAGE = 'PALDAWN_REQUEST_RELOAD'
const UPDATE_COMMITTED_MESSAGE = 'PALDAWN_UPDATE_COMMITTED'
const UPDATE_JOINED_MESSAGE = 'PALDAWN_UPDATE_JOINED'
const UPDATE_ACTIVATED_MESSAGE = 'PALDAWN_UPDATE_ACTIVATED'
const UPDATE_BLOCKED_MESSAGE = 'PALDAWN_UPDATE_BLOCKED'
const LEGACY_UPDATE_MESSAGE = 'SKIP_WAITING'
const UPDATE_REQUEST_URL = new URL('./.paldawn-update-request', self.registration.scope).href
const PREPARE_TIMEOUT_MS = 4_000
let pendingPreparation = null
let activeUpdateAttemptId = null
let committedRequestId = null
let committedClients = []
let restoredClientIds = []
const cancelledRequests = new Set()
const SHELL = [
  './',
  './asset-manifest.json',
  './site.webmanifest',
  './icon.svg',
  './icon-static.svg',
  './icon-app.svg',
  './icon-maskable.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(SHELL)
    const manifestResponse = await fetch('./asset-manifest.json')
    const manifest = await manifestResponse.json()
    const assets = Array.isArray(manifest.files)
      ? manifest.files.filter((path) => typeof path === 'string' && path.startsWith('./assets/'))
      : []
    await cache.addAll(assets)
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(activateWorker())
})

async function activateWorker() {
  // The in-memory participants can receive a failure even if the marker vanished.
  // Only the durable marker, checked against that snapshot, can authorize a reload.
  let participants = committedClients
  let requestId = committedRequestId
  try {
    const cache = await caches.open(CACHE_NAME)
    const response = await cache.match(UPDATE_REQUEST_URL)
    let updateRequest = null
    if (response) {
      try {
        const candidate = await response.json()
        if (validRequestId(candidate?.requestId) && validClientIds(candidate.clientIds)) updateRequest = candidate
      } catch {
        // A malformed marker by itself is not evidence of an update.
      }
    }

    if (!requestId && !updateRequest) {
      await deleteStalePalDawnCaches()
      await self.clients.claim()
      if (response) await cache.delete(UPDATE_REQUEST_URL)
      return
    }

    requestId ??= updateRequest.requestId
    committedRequestId = requestId
    if (!updateRequest || updateRequest.requestId !== requestId) {
      await blockCommitted(requestId, 'failed', participants)
      return
    }

    if (!committedClients.length) restoredClientIds = updateRequest.clientIds
    const beforeClaim = await scopedWindows()
    participants = mergeClients(participants, beforeClaim)
    notifyCommitted(requestId, participants)
    await self.clients.claim()
    const beforeCleanup = await scopedWindows()
    participants = mergeClients(participants, beforeCleanup)
    if ((committedClients.length && !sameClientIds(committedClients, updateRequest.clientIds)) ||
        !sameClientIds(beforeClaim, updateRequest.clientIds) ||
        !sameClientIds(beforeCleanup, updateRequest.clientIds)) {
      await blockCommitted(requestId, 'changed', participants)
      await cache.delete(UPDATE_REQUEST_URL).catch(() => {})
      return
    }

    // PALDAWN_ACTIVATION_CACHE_COMMIT: browser acceptance delays this boundary.
    const beforeCacheCleanup = await scopedWindows()
    participants = mergeClients(participants, beforeCacheCleanup)
    if (!sameClientIds(beforeCacheCleanup, updateRequest.clientIds)) {
      await blockCommitted(requestId, 'changed', participants)
      await cache.delete(UPDATE_REQUEST_URL).catch(() => {})
      return
    }
    await finishCommitted(requestId, participants, cache, true)
  } catch (error) {
    if (!requestId) throw error
    // A restarted worker may have a marker but no client references yet.
    if (!participants.length) participants = await scopedWindows().catch(() => [])
    await blockCommitted(requestId, 'failed', participants)
  } finally {
    committedRequestId = null
    committedClients = []
    restoredClientIds = []
  }
}

const validRequestId = (value) =>
  typeof value === 'string' && value.length > 0 && value.length <= 128

const validClientIds = (value) =>
  Array.isArray(value) && value.length > 0 && value.length <= 64 &&
  value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 256) &&
  new Set(value).size === value.length

const updateRequestId = () => {
  try {
    return self.crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

const scopedClient = (client) => {
  if (!client?.url) return false
  try {
    const url = new URL(client.url)
    return url.origin === self.location.origin && url.href.startsWith(self.registration.scope)
  } catch {
    return false
  }
}

const scopedWindows = async () => {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return windows.filter(scopedClient)
}

const sameClientIds = (windows, expectedIds) => {
  if (windows.length !== expectedIds.length) return false
  const currentIds = new Set(windows.map((client) => client.id))
  return expectedIds.every((id) => currentIds.has(id))
}

const mergeClients = (...groups) => {
  const clients = new Map()
  for (const group of groups) {
    for (const client of group) clients.set(client.id, client)
  }
  return [...clients.values()]
}

const deleteStalePalDawnCaches = async () => {
  const names = await caches.keys()
  const stalePalDawnCaches = names.filter((name) =>
    name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
  await Promise.all(stalePalDawnCaches.map((name) => caches.delete(name)))
}

const broadcast = (clients, message) => {
  for (const client of clients) {
    try {
      client.postMessage(message)
    } catch {
      // A client may have closed. The other prepared tabs still need their outcome.
    }
  }
}

const notifyCommitted = (requestId, clients) => {
  // Older clients freeze on COMMITTED even if they never prepared. Never
  // expand the prepared set from a later scan of open windows.
  const prepared = new Set(committedClients.length
    ? committedClients.map(client => client.id)
    : restoredClientIds)
  broadcast(clients.filter(client => prepared.has(client.id)), { type: UPDATE_COMMITTED_MESSAGE, requestId })
  broadcast(clients.filter(client => !prepared.has(client.id)), { type: UPDATE_JOINED_MESSAGE, requestId })
}

const notifyBlocked = async (requestId, reason, clients = null) => {
  broadcast(clients ?? await scopedWindows(), { type: UPDATE_BLOCKED_MESSAGE, requestId, reason })
}

const blockCommitted = async (requestId, reason, clients) => {
  notifyCommitted(requestId, clients)
  await notifyBlocked(requestId, reason, clients)
}

// No asynchronous work between the final membership check and the reload signal.
const finishCommitted = async (requestId, prepared, cache, markerRequired) => {
  let cleanupFailed
  try {
    await deleteStalePalDawnCaches()
    const removed = await cache.delete(UPDATE_REQUEST_URL)
    cleanupFailed = markerRequired && !removed
  } catch {
    cleanupFailed = true
  }
  // A tab can join during cleanup even when deletion fails.
  const current = await scopedWindows()
  if (cleanupFailed || !sameClientIds(current, prepared.map(client => client.id))) {
    await blockCommitted(requestId, cleanupFailed ? 'failed' : 'changed', mergeClients(prepared, current))
    return
  }
  broadcast(current, { type: UPDATE_ACTIVATED_MESSAGE, requestId })
}

const prepareClients = async (requestId) => {
  const windows = await scopedWindows()
  const clientIds = windows.map((client) => client.id)
  if (windows.length === 0) return { ready: false, reason: 'failed', windows, clientIds }
  if (pendingPreparation) return { ready: false, reason: 'busy', windows, clientIds }

  const expected = new Set(windows.map((client) => client.id))
  let settle
  const result = new Promise((resolve) => { settle = resolve })
  const timer = setTimeout(() => settle({ ready: false, reason: 'timeout', windows, clientIds }), PREPARE_TIMEOUT_MS)
  pendingPreparation = {
    expected,
    requestId,
    settle: (outcome) => {
      clearTimeout(timer)
      settle({ ...outcome, windows, clientIds })
    },
  }

  for (const client of windows) {
    client.postMessage({ type: UPDATE_PREPARE_MESSAGE, requestId })
  }

  const outcome = await result
  if (pendingPreparation?.requestId === requestId) pendingPreparation = null
  return outcome
}

const handlePrepared = (event) => {
  const requestId = event.data?.requestId
  const pending = pendingPreparation
  if (!pending || requestId !== pending.requestId || !scopedClient(event.source)) return
  if (!pending.expected.has(event.source.id)) return
  if (event.data.ready !== true) {
    pending.settle({ ready: false, reason: 'unsaved' })
    return
  }
  pending.expected.delete(event.source.id)
  if (pending.expected.size === 0) pending.settle({ ready: true })
}

const handleLegacyRequest = async (event) => {
  if (!scopedClient(event.source)) return
  const requestId = updateRequestId()
  // The audited base client cannot flush or acknowledge current in-memory work.
  // Recognize its request, but preserve every tab until a modern client can coordinate them.
  await notifyBlocked(requestId, 'legacy', [event.source])
}

const handleCancelRequest = async (event) => {
  const requestId = event.data?.requestId
  if (!validRequestId(requestId) || !scopedClient(event.source)) return

  if (committedRequestId === requestId) {
    notifyCommitted(requestId, [event.source])
    return
  }
  if (activeUpdateAttemptId !== requestId) {
    try {
      const cache = await caches.open(CACHE_NAME)
      const markerResponse = await cache.match(UPDATE_REQUEST_URL)
      const marker = markerResponse ? await markerResponse.json() : null
      if (marker && marker.requestId === requestId && validClientIds(marker.clientIds)) {
        committedRequestId = requestId
        restoredClientIds = marker.clientIds
        notifyCommitted(requestId, [event.source])
        return
      }
    } catch {
      // A corrupt or unavailable marker is not evidence that activation committed.
    }
  }
  cancelledRequests.add(requestId)
  if (cancelledRequests.size > 16) cancelledRequests.delete(cancelledRequests.values().next().value)
  if (pendingPreparation?.requestId === requestId) {
    pendingPreparation.settle({ ready: false, reason: 'activation-timeout' })
  }
}

const preparedClientFailure = (requestId, prepared, currentWindows) => {
  if (cancelledRequests.delete(requestId)) return 'activation-timeout'
  if (!sameClientIds(currentWindows, prepared.clientIds)) return 'changed'
  return null
}

const handleUpdateRequest = async (event) => {
  const requestId = event.data?.requestId
  if (!validRequestId(requestId) || !scopedClient(event.source)) return

  if (committedRequestId || activeUpdateAttemptId) {
    if (requestId === committedRequestId) notifyCommitted(requestId, [event.source])
    else if (requestId !== activeUpdateAttemptId) await notifyBlocked(requestId, 'busy', [event.source])
    return
  }
  activeUpdateAttemptId = requestId

  let prepared = null
  let cache = null
  try {
    prepared = await prepareClients(requestId)
    if (!prepared.ready) {
      cancelledRequests.delete(requestId)
      await notifyBlocked(requestId, prepared.reason, prepared.windows)
      return
    }

    cache = await caches.open(CACHE_NAME)
    const beforeMarker = await scopedWindows()
    const markerFailure = preparedClientFailure(requestId, prepared, beforeMarker)
    if (markerFailure) {
      await notifyBlocked(requestId, markerFailure, mergeClients(prepared.windows, beforeMarker))
      return
    }

    await cache.put(UPDATE_REQUEST_URL, new Response(JSON.stringify({
      requestId,
      clientIds: prepared.clientIds,
    }), {
      headers: { 'content-type': 'application/json' },
    }))

    const beforeActivation = await scopedWindows()
    const activationFailure = preparedClientFailure(requestId, prepared, beforeActivation)
    if (activationFailure) {
      await cache.delete(UPDATE_REQUEST_URL)
      await notifyBlocked(requestId, activationFailure, mergeClients(prepared.windows, beforeActivation))
      return
    }
    committedRequestId = requestId
    committedClients = beforeActivation
    const activation = self.skipWaiting()
    notifyCommitted(requestId, beforeActivation)
    await activation
  } catch {
    committedRequestId = null
    committedClients = []
    await notifyBlocked(requestId, 'failed', prepared?.windows ?? [event.source])
    if (cache) await cache.delete(UPDATE_REQUEST_URL).catch(() => {})
  } finally {
    activeUpdateAttemptId = null
    cancelledRequests.delete(requestId)
  }
}

const handleReloadRequest = async (event) => {
  const requestId = event.data?.requestId
  if (!validRequestId(requestId) || !scopedClient(event.source)) return

  if (committedRequestId || activeUpdateAttemptId) {
    if (requestId !== committedRequestId && requestId !== activeUpdateAttemptId) {
      await notifyBlocked(requestId, 'busy', [event.source])
    }
    return
  }
  activeUpdateAttemptId = requestId
  let prepared
  try {
    prepared = await prepareClients(requestId)
    if (!prepared.ready) {
      await notifyBlocked(requestId, prepared.reason, prepared.windows)
      return
    }
    const beforeReload = await scopedWindows()
    const reloadFailure = preparedClientFailure(requestId, prepared, beforeReload)
    if (reloadFailure) {
      await notifyBlocked(requestId, reloadFailure, mergeClients(prepared.windows, beforeReload))
      return
    }
    committedRequestId = requestId
    committedClients = beforeReload
    notifyCommitted(requestId, beforeReload)
    await finishCommitted(requestId, beforeReload, await caches.open(CACHE_NAME), false)
  } catch {
    await notifyBlocked(requestId, 'failed', prepared?.windows ?? [event.source])
  } finally {
    committedRequestId = null
    committedClients = []
    activeUpdateAttemptId = null
    cancelledRequests.delete(requestId)
  }
}

self.addEventListener('message', (event) => {
  if (event.data?.type === UPDATE_PREPARED_MESSAGE) {
    handlePrepared(event)
    return
  }
  if (event.data?.type === LEGACY_UPDATE_MESSAGE) {
    event.waitUntil(handleLegacyRequest(event))
    return
  }
  if (event.data?.type === UPDATE_CANCEL_MESSAGE) {
    event.waitUntil(handleCancelRequest(event))
    return
  }
  if (event.data?.type === UPDATE_REQUEST_MESSAGE) {
    event.waitUntil(handleUpdateRequest(event))
    return
  }
  if (event.data?.type === UPDATE_RELOAD_MESSAGE) {
    event.waitUntil(handleReloadRequest(event))
  }
})

// Runtime caching is optional: storage failures must not discard a usable fetch.
const matchRuntimeCache = async (request) => {
  try {
    return await caches.match(request)
  } catch {
    return undefined
  }
}

const storeRuntimeResponse = async (request, response) => {
  if (!response.ok) return
  try {
    const cache = await caches.open(CACHE_NAME)
    await cache.put(request, response.clone())
  } catch {
    // Keep the network response available when storage is disabled or full.
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Large versioned references use the browser HTTP cache, never the offline shell.
  if (url.href.startsWith(self.registration.scope + 'anatomy/')) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        await storeRuntimeResponse('./', response)
        return response
      } catch {
        return (await matchRuntimeCache(request)) ?? (await matchRuntimeCache('./')) ?? Response.error()
      }
    })())
    return
  }

  event.respondWith((async () => {
    const cached = await matchRuntimeCache(request)
    if (cached) return cached
    const response = await fetch(request)
    await storeRuntimeResponse(request, response)
    return response
  })())
})
