import { useSyncExternalStore } from 'react'

/** Screens live behind #, so the phone's back button works and the server needs no extra rules. */
export type Route =
  | { screen: 'avatar' | 'start' | 'edit' | 'preview' | 'looks' | 'settings' }
  | { screen: 'compare'; ids: [string, string] }
  /** From an email about an account. */
  | { screen: 'link'; token: string }

export function parseRoute(hash: string): Route {
  const [screen, a, b] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  if (screen === 'compare' && a && b) return { screen, ids: [a, b] }
  if (screen === 'link' && a) return { screen, token: a }
  if (screen === 'avatar' || screen === 'edit' || screen === 'preview' || screen === 'looks' || screen === 'settings') return { screen }
  return { screen: 'start' }
}

export function go(path: string, replace = false) {
  if (replace) location.replace(`#/${path}`)
  else location.hash = `/${path}`
}

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => location.hash))
}
