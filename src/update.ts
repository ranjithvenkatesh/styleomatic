import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

const HOUR = 60 * 60 * 1000

/** Returns a function that switches to the new version, once one is ready. */
export function useUpdate(): (() => void) | undefined {
  const [update, setUpdate] = useState<() => void>()
  useEffect(() => {
    const apply = registerSW({
      immediate: true,
      onNeedRefresh: () => setUpdate(() => () => void apply()),
      onRegisteredSW(_url, registration) {
        if (!registration) return
        // An installed app can stay open for days, so look again when it comes back.
        let checked = Date.now()
        document.addEventListener('visibilitychange', () => {
          if (document.hidden || Date.now() - checked < HOUR) return
          checked = Date.now()
          registration.update().catch(() => {})
        })
      },
    })
  }, [])
  return update
}
