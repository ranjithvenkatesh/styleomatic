import { useCallback, useEffect, useState } from 'react'
import { loadBundle, loadCatalogue } from './drawings.ts'
import type { Catalogue } from './domain/types.ts'
import { useRoute } from './route.ts'
import { AvatarScreen } from './screens/AvatarScreen.tsx'
import { CompareScreen } from './screens/CompareScreen.tsx'
import { EditScreen } from './screens/EditScreen.tsx'
import { LinkScreen } from './screens/LinkScreen.tsx'
import { LooksScreen } from './screens/LooksScreen.tsx'
import { PreviewScreen } from './screens/PreviewScreen.tsx'
import { SettingsScreen } from './screens/SettingsScreen.tsx'
import { StartScreen } from './screens/StartScreen.tsx'
import { useStudio } from './studio.ts'
import { text, useLanguage } from './text.ts'
import { useUpdate } from './update.ts'

export function App() {
  useLanguage()
  const [catalogue, setCatalogue] = useState<Catalogue>()
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    Promise.all([loadCatalogue(), loadBundle('avatar')]).then(
      ([c]) => setCatalogue(c),
      () => setFailed(true),
    )
  }, [])
  useEffect(load, [load])

  if (catalogue) return <Studio builtIn={catalogue} />
  return (
    <main className="screen centre">
      <p role="status">{failed ? text.loadFailed : text.loading}</p>
      {failed && (
        <button type="button" className="primary" onClick={load}>
          {text.tryAgain}
        </button>
      )}
    </main>
  )
}

function Studio({ builtIn }: { builtIn: Catalogue }) {
  const studio = useStudio(builtIn)
  const { catalogue } = studio
  const update = useUpdate()
  const route = useRoute()
  const { message, setMessage, avatar } = studio

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(undefined), 5000)
    return () => clearTimeout(timer)
  }, [message, setMessage])

  if (!studio.loaded)
    return (
      <main className="screen centre">
        <p>{text.loading}</p>
      </main>
    )

  // Never interrupt a look: the message waits until the teen leaves the editor.
  const busy = avatar && ['edit', 'preview', 'compare'].includes(route.screen)

  const screen = () => {
    if (route.screen === 'settings') return <SettingsScreen studio={studio} />
    if (route.screen === 'link') return <LinkScreen key={route.token} studio={studio} token={route.token} />
    // Nothing else makes sense before there is an avatar.
    if (!avatar || route.screen === 'avatar') return <AvatarScreen catalogue={catalogue} studio={studio} />
    const props = { catalogue, studio, avatar }
    if (route.screen === 'edit') return <EditScreen {...props} />
    if (route.screen === 'preview') return <PreviewScreen {...props} />
    if (route.screen === 'looks') return <LooksScreen {...props} />
    if (route.screen === 'compare') {
      const [a, b] = route.ids.map((id) => studio.looks.find((l) => l.id === id))
      return a && b ? <CompareScreen {...props} pair={[a, b]} /> : <LooksScreen {...props} />
    }
    return <StartScreen {...props} />
  }

  return (
    <>
      {screen()}
      {update && !busy && (
        <aside className="update" aria-label={text.update.title}>
          <p>{text.update.message}</p>
          <button type="button" className="primary" onClick={update}>
            {text.update.action}
          </button>
        </aside>
      )}
      <div className="toast" role="status">
        {message}
      </div>
    </>
  )
}
