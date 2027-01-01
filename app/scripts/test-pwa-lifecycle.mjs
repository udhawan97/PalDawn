import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const serviceWorkerSource = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')

const cacheKey = (request) => typeof request === 'string' ? request : request.url

async function runFetchCacheFailureTests() {
  const dispatchFetch = ({ path = 'asset.js', mode = 'cors', failure, offline = false, cached, status = 200, method = 'GET', origin = 'https://example.test' } = {}) => {
    const listeners = new Map()
    const writes = []
    let fetchCount = 0
    vm.runInNewContext(serviceWorkerSource, {
      URL, Request, Response,
      self: {
        addEventListener: (name, listener) => listeners.set(name, listener),
        location: { origin: 'https://example.test' },
        registration: { scope: 'https://example.test/PalDawn/' },
      },
      caches: {
        match: async (request) => {
          if (failure === 'match') throw new Error('Cache storage unavailable')
          return cacheKey(request) === cached ? new Response('cached body') : undefined
        },
        open: async () => {
          if (failure === 'open') throw new Error('Cache storage unavailable')
          return { put: async (request, response) => {
            if (failure === 'put') throw new Error('Cache quota exceeded')
            writes.push([cacheKey(request), await response.text()])
          } }
        },
      },
      fetch: async () => {
        fetchCount += 1
        if (offline) throw new Error('Network unavailable')
        return new Response('network body', { status })
      },
    }, { filename: 'sw.js' })
    let response
    listeners.get('fetch')({
      request: { url: `${origin}/PalDawn/${path}`, method, mode },
      respondWith: (promise) => { response = promise },
    })
    return { response, writes, fetchCount: () => fetchCount }
  }

  for (const path of ['anatomy/models/atlas.json?v=1', 'anatomy/models/body-0.bin.gz', 'anatomy/ATTRIBUTION.md']) {
    assert.equal(dispatchFetch({ path }).response, undefined, 'The worker must leave reference requests to the browser')
  }

  for (const mode of ['navigate', 'cors']) {
    for (const failure of ['open', 'put', 'match', undefined]) {
      const result = dispatchFetch({ mode, failure })
      const response = await result.response
      assert.equal(response.status, 200, `${mode}: ${failure ?? 'healthy'} cache must retain a successful response`)
      assert.equal(await response.text(), 'network body', `${mode}: cache failures must not consume or replace the network body`)
      if (!failure) assert.deepEqual(result.writes, [[mode === 'navigate' ? './' : 'https://example.test/PalDawn/asset.js', 'network body']])
    }
    const notFound = dispatchFetch({ mode, status: 404 })
    assert.equal((await notFound.response).status, 404, 'HTTP errors must remain visible')
    assert.equal(notFound.writes.length, 0, 'HTTP errors must not be cached')
  }

  for (const cached of ['https://example.test/PalDawn/asset.js', './']) {
    const result = dispatchFetch({ mode: 'navigate', offline: true, cached })
    assert.equal(await (await result.response).text(), 'cached body', 'offline navigation must retain request and shell fallback')
  }
  const cachedAsset = dispatchFetch({ cached: 'https://example.test/PalDawn/asset.js', offline: true })
  assert.equal(await (await cachedAsset.response).text(), 'cached body')
  assert.equal(cachedAsset.fetchCount(), 0, 'assets must remain cache first')
  for (const failure of [undefined, 'match']) {
    assert.equal((await dispatchFetch({ mode: 'navigate', offline: true, failure }).response).type, 'error', 'unavailable offline navigation must produce a network error')
    await assert.rejects(dispatchFetch({ offline: true, failure }).response, /Network unavailable/, 'asset network failures must remain failures')
  }
  assert.equal(dispatchFetch({ method: 'POST' }).response, undefined, 'non-GET requests must remain untouched')
  assert.equal(dispatchFetch({ origin: 'https://other.test' }).response, undefined, 'cross-origin requests must remain untouched')
}

async function runCommittedCacheCleanupFailureTests() {
  for (const failure of ['keys', 'delete']) {
    const listeners = new Map()
    const messages = [[], []]
    const clients = messages.map((received, index) => ({
      id: `cleanup-client-${index}`,
      url: `https://example.test/PalDawn/?tab=${index}`,
      postMessage: message => received.push(JSON.parse(JSON.stringify(message))),
    }))
    const marker = { requestId: `cleanup-${failure}`, clientIds: clients.map(client => client.id) }
    let markerDeleted = false
    const cache = {
      match: async () => new Response(JSON.stringify(marker)),
      delete: async () => { markerDeleted = true; return true },
    }
    vm.runInNewContext(serviceWorkerSource, {
      URL, Request, Response, setTimeout, clearTimeout,
      caches: {
        open: async () => cache,
        keys: async () => {
          if (failure === 'keys') throw new Error('Injected cache keys failure')
          return ['paldawn-foundation-old']
        },
        delete: async () => { throw new Error('Injected cache delete failure') },
      },
      self: {
        addEventListener: (name, listener) => listeners.set(name, listener),
        location: { origin: 'https://example.test' },
        registration: { scope: 'https://example.test/PalDawn/' },
        clients: { matchAll: async () => clients, claim: async () => {} },
      },
    }, { filename: 'sw.js' })
    let activation
    listeners.get('activate')({ waitUntil: promise => { activation = promise } })
    await activation
    for (const received of messages) {
      assert.ok(received.some(message => message.type === 'PALDAWN_UPDATE_COMMITTED'))
      assert.deepEqual(received.at(-1), { type: 'PALDAWN_UPDATE_BLOCKED', requestId: marker.requestId, reason: 'failed' }, `${failure}: committed failure must reach every prepared client`)
      assert.ok(!received.some(message => message.type === 'PALDAWN_UPDATE_ACTIVATED'), 'failed cleanup must not announce activation')
    }
    assert.equal(markerDeleted, false, 'failed committed cleanup must retain its recovery marker')
  }
}

// Run the real request and activation listeners in one worker, or restart it
// with only the persisted marker. A fulfilled activate promise alone proves nothing.
async function runActivationOutcomeTests() {
  for (const fault of [
    'missing', 'malformed', 'wrong-id', 'wrong-tabs', 'open', 'read', 'claim',
    'enumerate-1', 'enumerate-2', 'enumerate-3', 'enumerate-4', 'join-during-delete',
    'marker-delete', 'marker-gone', 'closed-peer', 'skip-and-delete', 'restart',
    'reload-cleanup', 'reload-changed', 'reload-busy', 'reload-marker-delete',
    'join-reject', 'join-gone', 'join-cleanup',
    'restart-join-reject', 'restart-join-gone', 'restart-join-cleanup',
    'reload-join-reject', 'reload-join-gone', 'reload-join-cleanup',
    'delete-and-scan',
  ]) {
    const requestId = 'prepared'
    const scope = 'https://example.test/PalDawn/'
    const listeners = {}
    const dispatch = (type, event = {}) => {
      let work
      listeners[type]({ ...event, waitUntil: promise => { work = promise } })
      return work
    }
    const request = (type, id = requestId) => dispatch('message', {
      source: clients[0], data: { type, requestId: id },
    })
    const messages = [[], [], []]
    let activating = false, marker, scans = 0, count = 2
    const clients = messages.map((received, index) => ({
      id: 'tab-' + index, url: scope + index,
      postMessage(message) {
        if (activating && fault === 'closed-peer' && index === 0) throw new Error('client detached')
        received.push({ ...message })
        if (message.type === 'PALDAWN_PREPARE_UPDATE') {
          dispatch('message', { source: this, data: { type: 'PALDAWN_UPDATE_PREPARED', requestId, ready: true } })
        }
      },
    }))
    const fail = name => {
      if (activating && fault === name) throw new Error(name)
    }
    const cache = {
      put: async (_, response) => { marker = await response.json() },
      match: async () => {
        fail('read')
        if (fault === 'missing') return undefined
        if (fault === 'malformed') return new Response('{')
        if (fault === 'wrong-id') marker.requestId = 'unrelated'
        if (fault === 'wrong-tabs') { count = 3; marker.clientIds.push(clients[2].id) }
        return new Response(JSON.stringify(marker))
      },
      delete: async () => {
        fail('marker-delete')
        fail('skip-and-delete')
        if (fault.endsWith('join-reject') || fault.endsWith('join-gone') || fault === 'join-during-delete') count = 3
        if (fault.endsWith('join-reject') || fault === 'reload-marker-delete' || fault === 'delete-and-scan') throw new Error('marker delete')
        if (fault.endsWith('join-gone')) return false
        if (fault === 'marker-gone' || !marker) return false
        marker = null
        return true
      },
    }
    const loadWorker = () => vm.runInNewContext(serviceWorkerSource, {
      URL, Request, Response, setTimeout, clearTimeout,
      caches: {
        open: async () => { fail('open'); return cache },
        keys: async () => {
          if (fault.endsWith('join-cleanup')) { count = 3; throw new Error('cleanup') }
          if (fault === 'reload-cleanup' || fault === 'closed-peer') throw new Error('cleanup')
          if (fault === 'reload-changed') count = 3
          if (fault === 'reload-busy') {
            await request('PALDAWN_REQUEST_RELOAD', 'overlap')
            await request('PALDAWN_REQUEST_UPDATE', 'overlap')
          }
          return []
        },
      },
      self: {
        addEventListener: (name, callback) => { listeners[name] = callback },
        location: { origin: 'https://example.test' }, registration: { scope },
        skipWaiting: async () => { activating = true; fail('skip-and-delete') },
        clients: {
          claim: async () => fail('claim'),
          matchAll: async () => {
            if (activating) fail('enumerate-' + (++scans))
            if (fault === 'delete-and-scan' && scans === 4) throw new Error('final scan')
            return clients.slice(0, count)
          },
        },
      },
    }, { filename: 'sw.js' })
    loadWorker()
    if (fault.startsWith('reload-')) {
      await request('PALDAWN_REQUEST_RELOAD')
    } else {
      await request('PALDAWN_REQUEST_UPDATE')
      assert.ok(activating, fault)
      if (fault.startsWith('restart')) loadWorker()
      if (fault !== 'skip-and-delete') await dispatch('activate')
    }
    if (fault.includes('join-')) assert.equal(count, 3, fault)
    if (fault === 'delete-and-scan') assert.equal(scans, 4, fault)
    if (fault.endsWith('join-cleanup') && !fault.startsWith('reload-')) assert.equal(marker.requestId, requestId, fault)
    if (fault === 'reload-busy') {
      assert.deepEqual(messages[0].filter(event => event.requestId === 'overlap').map(event => event.reason), ['busy', 'busy'])
    }
    for (const received of messages.slice(fault === 'closed-peer' ? 1 : 0, count)) {
      const own = received.filter(event => event.requestId === requestId)
      const success = fault === 'restart' || fault === 'reload-busy'
      const terminal = success ? { type: 'PALDAWN_UPDATE_ACTIVATED', requestId } : {
        type: 'PALDAWN_UPDATE_BLOCKED', requestId,
        reason: ['join-during-delete', 'reload-join-gone', 'reload-changed', 'wrong-tabs'].includes(fault) ? 'changed' : 'failed',
      }
      assert.deepEqual(own.filter(event => ['PALDAWN_UPDATE_BLOCKED', 'PALDAWN_UPDATE_ACTIVATED'].includes(event.type)), [terminal], fault)
      const joined = received === messages[2]
      assert.equal(own.at(-2).type, joined ? 'PALDAWN_UPDATE_JOINED' : 'PALDAWN_UPDATE_COMMITTED', fault)
      if (joined) assert.ok(!own.some(event => event.type === 'PALDAWN_UPDATE_COMMITTED'), fault)
      if (joined && fault.includes('join-')) assert.deepEqual(own, [{ type: 'PALDAWN_UPDATE_JOINED', requestId }, terminal], fault)
      assert.deepEqual(own.at(-1), terminal, fault)
      assert.ok(received.every(event => event.requestId === requestId || (fault === 'reload-busy' && event.reason === 'busy')), fault)
    }
  }
}

export async function runPwaLifecycleTests() {
  await runActivationOutcomeTests()
  await runFetchCacheFailureTests()
  await runCommittedCacheCleanupFailureTests()
  const listeners = new Map()
  const cacheBuckets = new Map()
  const clientMessages = [[], []]
  const timers = new Map()
  let nextTimerId = 1
  let claimCount = 0
  let skipWaitingCount = 0
  let afterCachePut = null
  let onSkipWaiting = null

  const scheduleTimeout = (callback) => {
    const id = nextTimerId++
    timers.set(id, callback)
    return id
  }
  const cancelTimeout = (id) => timers.delete(id)
  const runTimers = () => {
    const callbacks = [...timers.values()]
    timers.clear()
    callbacks.forEach((callback) => callback())
  }

  const openCache = (name) => {
    let entries = cacheBuckets.get(name)
    if (!entries) {
      entries = new Map()
      cacheBuckets.set(name, entries)
    }
    return {
      addAll: async () => {},
      delete: async (request) => entries.delete(cacheKey(request)),
      match: async (request) => entries.get(cacheKey(request)),
      put: async (request, response) => {
        entries.set(cacheKey(request), response)
        afterCachePut?.(request)
      },
    }
  }

  const clients = clientMessages.map((messages, index) => ({
    id: `client-${index + 1}`,
    url: `https://example.test/PalDawn/?tab=${index + 1}`,
    postMessage: (message) => messages.push(JSON.parse(JSON.stringify(message))),
  }))
  const changedClientMessages = []
  const changedClient = {
    id: 'client-3',
    url: 'https://example.test/PalDawn/?tab=3',
    postMessage: (message) => changedClientMessages.push(JSON.parse(JSON.stringify(message))),
  }
  let currentClients = clients

  const worker = {
    addEventListener: (name, listener) => listeners.set(name, listener),
    clients: {
      claim: async () => { claimCount += 1 },
      matchAll: async (options) => {
        assert.deepEqual(JSON.parse(JSON.stringify(options)), { type: 'window', includeUncontrolled: true })
        return currentClients
      },
    },
    location: { origin: 'https://example.test' },
    registration: { scope: 'https://example.test/PalDawn/' },
    skipWaiting: async () => {
      skipWaitingCount += 1
      await onSkipWaiting?.()
    },
  }

  vm.runInNewContext(serviceWorkerSource, {
    URL,
    Request,
    Response,
    clearTimeout: cancelTimeout,
    caches: {
      delete: async (name) => cacheBuckets.delete(name),
      keys: async () => [...cacheBuckets.keys()],
      open: async (name) => openCache(name),
      match: async (request) => {
        for (const entries of cacheBuckets.values()) {
          const response = entries.get(cacheKey(request))
          if (response) return response
        }
        return undefined
      },
    },
    fetch: async () => { throw new Error('fetch is outside this lifecycle test') },
    setTimeout: scheduleTimeout,
    self: worker,
  }, { filename: 'sw.js' })

  const dispatch = async (name, event = {}) => {
    let lifetime
    listeners.get(name)?.({
      ...event,
      waitUntil: (promise) => { lifetime = promise },
    })
    await lifetime
  }

  await openCache('paldawn-foundation-old')
  await openCache('unrelated-cache')
  await dispatch('activate')
  assert.equal(claimCount, 1, 'first install must claim without asking clients to reload')
  assert.deepEqual(clientMessages, [[], []], 'first install must not broadcast an update reload')
  assert.equal(cacheBuckets.has('paldawn-foundation-old'), false, 'old PalDawn caches must be removed')
  assert.equal(cacheBuckets.has('unrelated-cache'), true, 'unrelated caches must remain untouched')

  await dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-1' },
    source: { url: 'https://attacker.example/PalDawn/' },
  })
  assert.equal(skipWaitingCount, 0, 'cross-origin clients cannot request activation')

  await dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-1' },
    source: { url: 'https://example.test/outside-scope/' },
  })
  assert.equal(skipWaitingCount, 0, 'same-origin clients outside the registration scope cannot request activation')

  await dispatch('message', {
    data: { type: 'SKIP_WAITING' },
    source: clients[0],
  })
  assert.equal(skipWaitingCount, 0, 'a legacy request must never bypass the preparation handshake')
  assert.deepEqual(clientMessages[0], [{
    type: 'PALDAWN_UPDATE_BLOCKED',
    requestId: clientMessages[0][0].requestId,
    reason: 'legacy',
  }], 'a legacy request must receive a fail-closed response with a modern request ID')
  assert.match(clientMessages[0][0].requestId, /\S+/)

  clientMessages.forEach((messages) => messages.splice(0))
  const vetoedRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-1' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(clientMessages, [
    [{ type: 'PALDAWN_PREPARE_UPDATE', requestId: 'request-1' }],
    [{ type: 'PALDAWN_PREPARE_UPDATE', requestId: 'request-1' }],
  ], 'every in-scope client must prepare before activation')
  await dispatch('message', {
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-1', ready: true },
    source: clients[0],
  })
  await dispatch('message', {
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-1', ready: false },
    source: clients[1],
  })
  await vetoedRequest
  assert.equal(skipWaitingCount, 0, 'one client veto must prevent activation')
  assert.deepEqual(clientMessages.map((messages) => messages.at(-1)), [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-1', reason: 'unsaved' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-1', reason: 'unsaved' },
  ], 'a veto must produce a truthful result in every modern client')

  clientMessages.forEach((messages) => messages.splice(0))
  const timedOutRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-2' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  await dispatch('message', {
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-2', ready: true },
    source: clients[0],
  })
  runTimers()
  await timedOutRequest
  assert.equal(skipWaitingCount, 0, 'a missing client acknowledgement must time out without activation')
  assert.deepEqual(clientMessages.map((messages) => messages.at(-1)), [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-2', reason: 'timeout' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-2', reason: 'timeout' },
  ], 'a missing acknowledgement must produce a truthful timeout result')

  clientMessages.forEach((messages) => messages.splice(0))
  const changedRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-changed' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  await dispatch('message', {
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-changed', ready: true },
    source: clients[0],
  })
  listeners.get('message')?.({
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-changed', ready: true },
    source: clients[1],
    waitUntil: () => {},
  })
  currentClients = [...clients, changedClient]
  await changedRequest
  assert.equal(skipWaitingCount, 0, 'a client opened after acknowledgements must block activation')
  assert.deepEqual([
    ...clientMessages.map((messages) => messages.at(-1)),
    changedClientMessages.at(-1),
  ], [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-changed', reason: 'changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-changed', reason: 'changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-changed', reason: 'changed' },
  ], 'the prepared and newly opened clients must receive a truthful changed-set result')
  const changedCache = cacheBuckets.get('paldawn-foundation-__PALDAWN_BUILD_ID__')
  assert.equal([...changedCache.keys()].some((key) => key.endsWith('/.paldawn-update-request')), false, 'a changed client set must not leave an activation marker')

  currentClients = clients
  clientMessages.forEach((messages) => messages.splice(0))
  changedClientMessages.splice(0)
  afterCachePut = (request) => {
    if (!cacheKey(request).endsWith('/.paldawn-update-request')) return
    afterCachePut = null
    currentClients = [clients[0]]
  }
  const closedAfterMarkerRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-closed-after-marker' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  for (const client of clients) {
    await dispatch('message', {
      data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-closed-after-marker', ready: true },
      source: client,
    })
  }
  await closedAfterMarkerRequest
  assert.equal(skipWaitingCount, 0, 'a client closed after marker creation must block activation')
  assert.deepEqual(clientMessages.map((messages) => messages.at(-1)), [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-closed-after-marker', reason: 'changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-closed-after-marker', reason: 'changed' },
  ], 'a post-marker client-set change must notify every initially prepared client')
  assert.equal([...changedCache.keys()].some((key) => key.endsWith('/.paldawn-update-request')), false, 'a post-marker client-set change must roll back the activation marker')

  currentClients = clients
  clientMessages.forEach((messages) => messages.splice(0))
  const cancelledRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-cancelled' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  await dispatch('message', {
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-cancelled', ready: true },
    source: clients[0],
  })
  listeners.get('message')?.({
    data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-cancelled', ready: true },
    source: clients[1],
    waitUntil: () => {},
  })
  listeners.get('message')?.({
    data: { type: 'PALDAWN_CANCEL_UPDATE', requestId: 'request-cancelled' },
    source: clients[0],
    waitUntil: () => {},
  })
  await cancelledRequest
  assert.equal(skipWaitingCount, 0, 'a client watchdog cancellation must prevent activation before skipWaiting')
  assert.deepEqual(clientMessages.map((messages) => messages.at(-1)), [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-cancelled', reason: 'activation-timeout' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-cancelled', reason: 'activation-timeout' },
  ], 'a watchdog cancellation must restore every prepared client with an actionable result')

  clientMessages.forEach((messages) => messages.splice(0))
  const activationChangedRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-activation-changed' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  for (const client of clients) {
    await dispatch('message', {
      data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-activation-changed', ready: true },
      source: client,
    })
  }
  await activationChangedRequest
  assert.equal(skipWaitingCount, 1, 'a fully prepared request may enter the committed phase')

  await openCache('paldawn-foundation-preserved-on-mismatch')
  currentClients = [...clients, changedClient]
  await dispatch('activate')
  assert.equal(claimCount, 2, 'a newly active worker must claim clients before reporting an activation fence mismatch')
  assert.equal(cacheBuckets.has('paldawn-foundation-preserved-on-mismatch'), true, 'an activation client-set mismatch must preserve the previous cache')
  assert.deepEqual([
    ...clientMessages.map((messages) => messages.at(-1)),
    changedClientMessages.at(-1),
  ], [
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-activation-changed', reason: 'changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-activation-changed', reason: 'changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-activation-changed', reason: 'changed' },
  ], 'activation must fail closed when the persisted prepared client set changes')
  assert.ok(clientMessages.every((messages) => messages.some((message) =>
    message.type === 'PALDAWN_UPDATE_COMMITTED' && message.requestId === 'request-activation-changed')),
  'prepared clients must remain frozen when membership changes')
  assert.deepEqual(changedClientMessages.slice(-2), [
    { type: 'PALDAWN_UPDATE_JOINED', requestId: 'request-activation-changed' },
    { type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'request-activation-changed', reason: 'changed' },
  ])
  assert.ok(!changedClientMessages.some(message => message.type === 'PALDAWN_UPDATE_COMMITTED'),
    'a cached older tab would freeze an unsaved note on COMMITTED')

  currentClients = clients
  clientMessages.forEach((messages) => messages.splice(0))
  changedClientMessages.splice(0)
  onSkipWaiting = async () => {
    await dispatch('message', {
      data: { type: 'PALDAWN_CANCEL_UPDATE', requestId: 'request-3' },
      source: clients[0],
    })
  }
  const acceptedRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_UPDATE', requestId: 'request-3' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  for (const client of clients) {
    await dispatch('message', {
      data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-3', ready: true },
      source: client,
    })
  }
  await acceptedRequest
  onSkipWaiting = null
  assert.equal(skipWaitingCount, 2, 'activation requires an affirmative response from every client')
  assert.equal(clientMessages.some((messages) => messages.some((message) =>
    message.type === 'PALDAWN_UPDATE_BLOCKED' && message.requestId === 'request-3')), false, 'a cancellation racing after commit must not roll activation back')
  assert.ok(clientMessages.every((messages) => messages.some((message) =>
    message.type === 'PALDAWN_UPDATE_COMMITTED' && message.requestId === 'request-3')), 'every prepared client must be told when activation becomes irreversible')

  const currentCache = cacheBuckets.get('paldawn-foundation-__PALDAWN_BUILD_ID__')
  const markerKey = [...currentCache.keys()].find((key) => key.endsWith('/.paldawn-update-request'))
  assert.ok(markerKey, 'activation request must survive in the new worker cache')
  assert.deepEqual(await currentCache.get(markerKey).clone().json(), {
    requestId: 'request-3',
    clientIds: ['client-1', 'client-2'],
  }, 'the durable marker must bind activation to the exact prepared client IDs')

  await dispatch('activate')
  assert.equal(claimCount, 3)
  assert.ok(clientMessages.every((messages) => messages.some((message) =>
    message.type === 'PALDAWN_UPDATE_COMMITTED' && message.requestId === 'request-3')), 'the active worker must renew the commit before asynchronous cache cleanup')
  assert.deepEqual(clientMessages.map((messages) => messages.at(-1)), [
    { type: 'PALDAWN_UPDATE_ACTIVATED', requestId: 'request-3' },
    { type: 'PALDAWN_UPDATE_ACTIVATED', requestId: 'request-3' },
  ], 'every in-scope window must receive the same activation request')
  assert.equal(cacheBuckets.has('paldawn-foundation-preserved-on-mismatch'), false, 'successful exact-set activation must remove the stale PalDawn cache')
  assert.equal([...currentCache.keys()].some((key) => key.endsWith('/.paldawn-update-request')), false, 'activation marker must be consumed once')

  clientMessages.forEach((messages) => messages.splice(0))
  await dispatch('activate')
  assert.deepEqual(clientMessages, [[], []], 'a consumed request must not create a reload loop')

  const reloadRequest = dispatch('message', {
    data: { type: 'PALDAWN_REQUEST_RELOAD', requestId: 'request-reload' },
    source: clients[0],
  })
  await new Promise((resolve) => setImmediate(resolve))
  for (const client of clients) {
    await dispatch('message', {
      data: { type: 'PALDAWN_UPDATE_PREPARED', requestId: 'request-reload', ready: true },
      source: client,
    })
  }
  await reloadRequest
  assert.equal(skipWaitingCount, 2, 'an already-active worker retry must not invoke skipWaiting again')
  assert.deepEqual(clientMessages, [
    [
      { type: 'PALDAWN_PREPARE_UPDATE', requestId: 'request-reload' },
      { type: 'PALDAWN_UPDATE_COMMITTED', requestId: 'request-reload' },
      { type: 'PALDAWN_UPDATE_ACTIVATED', requestId: 'request-reload' },
    ],
    [
      { type: 'PALDAWN_PREPARE_UPDATE', requestId: 'request-reload' },
      { type: 'PALDAWN_UPDATE_COMMITTED', requestId: 'request-reload' },
      { type: 'PALDAWN_UPDATE_ACTIVATED', requestId: 'request-reload' },
    ],
  ], 'a safe retry after late activation must coordinate the active worker across the same client set')
}
