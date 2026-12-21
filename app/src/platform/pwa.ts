let registration: ServiceWorkerRegistration | null = null
let refreshing = false
let installPrompt: BeforeInstallPromptEvent | null = null

const UPDATE_REQUEST_MESSAGE = 'PALDAWN_REQUEST_UPDATE'
const UPDATE_PREPARE_MESSAGE = 'PALDAWN_PREPARE_UPDATE'
const UPDATE_PREPARED_MESSAGE = 'PALDAWN_UPDATE_PREPARED'
const UPDATE_CANCEL_MESSAGE = 'PALDAWN_CANCEL_UPDATE'
const UPDATE_RELOAD_MESSAGE = 'PALDAWN_REQUEST_RELOAD'
const UPDATE_COMMITTED_MESSAGE = 'PALDAWN_UPDATE_COMMITTED'
const UPDATE_JOINED_MESSAGE = 'PALDAWN_UPDATE_JOINED'
const UPDATE_ACTIVATED_MESSAGE = 'PALDAWN_UPDATE_ACTIVATED'
const UPDATE_BLOCKED_MESSAGE = 'PALDAWN_UPDATE_BLOCKED'
const UPDATE_RELOAD_SESSION_KEY = 'paldawn:pwa-update-reload:v1'
const COMMITTED_RECOVERY_NOTICE_ID = 'pwa-committed-recovery'
const ACTIVATION_WATCHDOG_MS = 6_000
const COMMITTED_WATCHDOG_MS = 20_000

const updatePreparations = new Set<() => boolean | Promise<boolean>>()
const abandonedUpdateRequests = new Set<string>()
let activeUpdateRequestId: string | null = null
let committedUpdateRequestId: string | null = null
let preparedRequestId: string | null = null
let recoveryShown = false
let joinedAfterPreparation = false
let previousFocus: HTMLElement | null = null
let activationWatchdog: number | null = null

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type PwaInstallState = 'available' | 'installed' | 'instructions'
export type PwaUpdateCheckResult = 'checked' | 'unavailable' | 'failed'
export type PwaUpdateBlockReason = 'activation-timeout' | 'busy' | 'changed' | 'committed-changed' | 'failed' | 'late' | 'legacy' | 'timeout' | 'unsaved'

export interface PwaUpdateBlockedDetail {
  requestId: string
  reason: PwaUpdateBlockReason
}

const isStandalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches === true ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const dispatch = (name: 'update-ready' | 'offline-ready'): void => {
  window.dispatchEvent(new CustomEvent(`paldawn:${name}`))
}

const validRequestId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 128

const isScopedServiceWorker = (source: MessageEventSource | null): source is ServiceWorker => {
  if (!(source instanceof ServiceWorker)) return false
  try {
    const scriptUrl = new URL(source.scriptURL)
    const scopeUrl = new URL(import.meta.env.BASE_URL, window.location.href)
    return scriptUrl.origin === window.location.origin && scriptUrl.href.startsWith(scopeUrl.href)
  } catch {
    return false
  }
}

const setUpdateHandoff = (active: boolean): void => {
  const appRoot = document.getElementById('root')
  if (appRoot instanceof HTMLElement) appRoot.inert = active
  else document.body.inert = active
  if (active) document.documentElement.dataset.pwaUpdateHandoff = 'true'
  else delete document.documentElement.dataset.pwaUpdateHandoff
}

const blockUpdateHandoffKeyboardInput = (event: KeyboardEvent): void => {
  if (document.documentElement.dataset.pwaUpdateHandoff !== 'true') return
  event.stopImmediatePropagation()
  // Keep the recovery action reachable without dispatching shortcuts to the app.
  if (joinedAfterPreparation && recoveryShown && ['Tab', 'Enter', ' '].includes(event.key)) return
  if (!event.metaKey && !event.ctrlKey && !event.altKey) event.preventDefault()
}

const showCommittedUpdateRecovery = (requestId: string): void => {
  if (recoveryShown || refreshing) return
  recoveryShown = true
  clearActivationWatchdog()
  activeUpdateRequestId = requestId
  committedUpdateRequestId = requestId
  document.body.inert = false
  setUpdateHandoff(true)

  let notice = document.getElementById(COMMITTED_RECOVERY_NOTICE_ID)
  if (!(notice instanceof HTMLElement)) {
    notice = document.createElement('section')
    notice.id = COMMITTED_RECOVERY_NOTICE_ID
    notice.className = 'pwa-committed-recovery'
    notice.tabIndex = -1
    notice.setAttribute('role', 'alertdialog')
    notice.setAttribute('aria-modal', 'true')
    notice.setAttribute('aria-labelledby', `${COMMITTED_RECOVERY_NOTICE_ID}-title`)

    const title = document.createElement('h2')
    title.id = `${COMMITTED_RECOVERY_NOTICE_ID}-title`
    title.textContent = joinedAfterPreparation
      ? 'Copy unsaved work before closing this tab'
      : 'Close and reopen PalDawn to finish the update'
    const explanation = document.createElement('p')
    explanation.textContent = joinedAfterPreparation
      ? 'Keep this tab open. It joined during the update, so PalDawn could not check that your work was saved. Copy any unsaved notes before closing all tabs and reopening PalDawn.'
      : 'The update committed, but it could not finish safely. This page is frozen to protect local work. Copy any unsaved work in other tabs first. Close every PalDawn tab, then reopen PalDawn.'
    notice.append(title, explanation)
    if (joinedAfterPreparation) {
      const recover = document.createElement('button')
      recover.type = 'button'
      recover.textContent = 'Return to copy my work'
      recover.addEventListener('click', () => {
        // This tab never agreed to reload. Keep the terminal guard against late messages.
        notice?.remove()
        setUpdateHandoff(false)
        previousFocus?.focus()
        previousFocus = null
      }, { once: true })
      notice.append(recover)
    }
    document.body.append(notice)
  }
  window.dispatchEvent(new CustomEvent<PwaUpdateBlockedDetail>('paldawn:update-blocked', {
    detail: { requestId, reason: 'committed-changed' },
  }))
  window.setTimeout(() => notice?.focus(), 0)
}

const clearActivationWatchdog = (): void => {
  if (activationWatchdog !== null) window.clearTimeout(activationWatchdog)
  activationWatchdog = null
}

const dispatchUpdateBlocked = (requestId: string, reason: PwaUpdateBlockReason): void => {
  clearActivationWatchdog()
  activeUpdateRequestId = null
  preparedRequestId = null
  committedUpdateRequestId = null
  setUpdateHandoff(false)
  window.dispatchEvent(new CustomEvent<PwaUpdateBlockedDetail>('paldawn:update-blocked', {
    detail: { requestId, reason },
  }))
}

const beginUpdateHandoff = (requestId: string): void => {
  clearActivationWatchdog()
  activeUpdateRequestId = requestId
  setUpdateHandoff(true)
}

const watchForActivation = (worker: ServiceWorker, requestId: string): void => {
  clearActivationWatchdog()
  activationWatchdog = window.setTimeout(() => {
    if (activeUpdateRequestId !== requestId) return
    if (committedUpdateRequestId === requestId) return
    abandonedUpdateRequests.add(requestId)
    if (abandonedUpdateRequests.size > 8) {
      abandonedUpdateRequests.delete(abandonedUpdateRequests.values().next().value as string)
    }
    try {
      worker.postMessage({ type: UPDATE_CANCEL_MESSAGE, requestId })
    } catch {
      // The local watchdog still restores the page when the worker is no longer reachable.
    }
    dispatchUpdateBlocked(requestId, 'activation-timeout')
  }, ACTIVATION_WATCHDOG_MS)
}

const prepareUpdate = async (worker: ServiceWorker, requestId: string): Promise<void> => {
  beginUpdateHandoff(requestId)
  let ready = updatePreparations.size > 0
  for (const preparation of updatePreparations) {
    try {
      if (!await preparation()) ready = false
    } catch {
      ready = false
    }
  }
  if (activeUpdateRequestId !== requestId || committedUpdateRequestId) return
  try {
    if (ready) preparedRequestId = requestId
    worker.postMessage({ type: UPDATE_PREPARED_MESSAGE, requestId, ready })
    if (activeUpdateRequestId === requestId) watchForActivation(worker, requestId)
  } catch {
    if (activeUpdateRequestId === requestId) dispatchUpdateBlocked(requestId, 'failed')
  }
}

const updateRequestId = (): string => {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

const alreadyReloaded = (requestId: string): boolean => {
  try {
    return window.sessionStorage.getItem(UPDATE_RELOAD_SESSION_KEY) === requestId
  } catch {
    return false
  }
}

const consumeUpdateReload = (requestId: string): boolean => {
  if (refreshing || alreadyReloaded(requestId)) return false
  try {
    window.sessionStorage.setItem(UPDATE_RELOAD_SESSION_KEY, requestId)
  } catch {
    // The activation broadcast is one-shot; in-memory protection still prevents duplicates.
  }
  refreshing = true
  return true
}

export function registerPwa(): void {
  window.addEventListener('keydown', blockUpdateHandoffKeyboardInput, { capture: true })
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt = event as BeforeInstallPromptEvent
    window.dispatchEvent(new CustomEvent('paldawn:install-ready'))
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = null
    window.dispatchEvent(new CustomEvent('paldawn:app-installed'))
  })

  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return

  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data
    if (!data || typeof data !== 'object') return
    const requestId = data.requestId
    if (!validRequestId(requestId)) return
    if (!isScopedServiceWorker(event.source)) return
    if (refreshing || recoveryShown || abandonedUpdateRequests.has(requestId) || alreadyReloaded(requestId)) return

    if (data.type === UPDATE_PREPARE_MESSAGE) {
      if (committedUpdateRequestId) {
        event.source.postMessage({
          type: UPDATE_PREPARED_MESSAGE,
          requestId,
          ready: committedUpdateRequestId === requestId,
        })
        return
      }
      if (activeUpdateRequestId && activeUpdateRequestId !== requestId) {
        event.source.postMessage({ type: UPDATE_PREPARED_MESSAGE, requestId, ready: false })
        return
      }
      void prepareUpdate(event.source, requestId)
      return
    }
    // A separate message leaves older, unprepared clients free to copy local edits.
    if (data.type === UPDATE_COMMITTED_MESSAGE || data.type === UPDATE_JOINED_MESSAGE) {
      if (committedUpdateRequestId) return
      if (activeUpdateRequestId && activeUpdateRequestId !== requestId) return
      joinedAfterPreparation = !activeUpdateRequestId && preparedRequestId !== requestId
      if (joinedAfterPreparation && document.activeElement instanceof HTMLElement) {
        previousFocus = document.activeElement
      }
      clearActivationWatchdog()
      committedUpdateRequestId = requestId
      activeUpdateRequestId = requestId
      setUpdateHandoff(true)
      // Commit is irreversible. A silent worker must never unlock or strand this tab.
      activationWatchdog = window.setTimeout(() => {
        if (committedUpdateRequestId === requestId) showCommittedUpdateRecovery(requestId)
      }, COMMITTED_WATCHDOG_MS)
      window.dispatchEvent(new CustomEvent('paldawn:update-preparing', { detail: { requestId } }))
      return
    }
    if (data.type === UPDATE_BLOCKED_MESSAGE) {
      const reason = data.reason
      if (!['activation-timeout', 'busy', 'changed', 'failed', 'late', 'legacy', 'timeout', 'unsaved'].includes(reason)) return
      if (committedUpdateRequestId === requestId) {
        showCommittedUpdateRecovery(requestId)
        return
      }
      if (activeUpdateRequestId !== requestId) return
      dispatchUpdateBlocked(requestId, reason)
      return
    }
    if (data.type === UPDATE_ACTIVATED_MESSAGE) {
      if (event.source !== navigator.serviceWorker.controller) return
      // A newly opened or timed-out tab may have edits the worker never prepared.
      if (activeUpdateRequestId !== requestId || preparedRequestId !== requestId) return
      if (!consumeUpdateReload(requestId)) return
      clearActivationWatchdog()
      setUpdateHandoff(true)
      window.location.reload()
    }
  })

  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    }).then((nextRegistration) => {
      registration = nextRegistration
      if (registration.waiting) dispatch('update-ready')

      registration.addEventListener('updatefound', () => {
        const worker = registration?.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state !== 'installed') return
          if (navigator.serviceWorker.controller) dispatch('update-ready')
          else dispatch('offline-ready')
        })
      })
    }).catch(() => {
      // The network remains the fallback; installation must never block the voyage.
    })
  }, { once: true })
}

export function getPwaInstallState(): PwaInstallState {
  if (isStandalone()) return 'installed'
  return installPrompt ? 'available' : 'instructions'
}

export async function requestPwaInstall(): Promise<'accepted' | 'dismissed' | 'instructions' | 'installed'> {
  if (isStandalone()) return 'installed'
  if (!installPrompt) return 'instructions'

  const prompt = installPrompt
  try {
    await prompt.prompt()
    const { outcome } = await prompt.userChoice
    installPrompt = null
    return outcome
  } catch {
    installPrompt = null
    return 'instructions'
  }
}

export function activatePwaUpdate(): void {
  if (committedUpdateRequestId || refreshing) return
  const waiting = registration?.waiting
  const requestId = updateRequestId()
  const worker = waiting ?? navigator.serviceWorker.controller
  if (!worker) {
    dispatchUpdateBlocked(requestId, 'failed')
    return
  }
  activeUpdateRequestId = requestId
  window.dispatchEvent(new CustomEvent('paldawn:update-preparing', { detail: { requestId } }))
  try {
    worker.postMessage({
      type: waiting ? UPDATE_REQUEST_MESSAGE : UPDATE_RELOAD_MESSAGE,
      requestId,
    })
  } catch {
    dispatchUpdateBlocked(requestId, 'failed')
  }
}

export function registerPwaUpdatePreparation(
  preparation: () => boolean | Promise<boolean>,
): () => void {
  updatePreparations.add(preparation)
  return () => updatePreparations.delete(preparation)
}

export async function checkForPwaUpdate(): Promise<PwaUpdateCheckResult> {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return 'unavailable'

  try {
    const currentRegistration = registration ?? await navigator.serviceWorker.getRegistration(
      new URL(import.meta.env.BASE_URL, window.location.href).href,
    )
    if (!currentRegistration) return 'unavailable'
    registration = currentRegistration
    await currentRegistration.update()
    return 'checked'
  } catch {
    return 'failed'
  }
}
