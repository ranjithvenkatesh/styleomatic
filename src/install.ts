import { useSyncExternalStore } from 'react'

/** Chrome's own install dialog. Not part of the standard types. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

let offer: InstallEvent | undefined
const listeners = new Set<() => void>()
const setOffer = (next: InstallEvent | undefined) => {
  offer = next
  for (const notify of listeners) notify()
}

/** Call early: Chrome sends its offer once, soon after the page opens. */
export function watchInstall() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    setOffer(e as InstallEvent)
  })
  addEventListener('appinstalled', () => setOffer(undefined))
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

/** A function that opens the browser's install dialog, where there is one. */
export function useInstallOffer(): (() => void) | undefined {
  const event = useSyncExternalStore(subscribe, () => offer)
  if (!event) return undefined
  return () => {
    setOffer(undefined)
    void event.prompt()
  }
}

export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function phone(): 'iphone' | 'android' | 'other' {
  const agent = navigator.userAgent
  // iPads say they are Macs, but Macs have no touch screen.
  if (/iPhone|iPad|iPod/.test(agent) || (agent.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'iphone'
  return agent.includes('Android') ? 'android' : 'other'
}

/** Ask the browser not to clear the data on its own. It may say no. */
export const askForLastingStorage = () => navigator.storage?.persist?.().catch(() => false)
