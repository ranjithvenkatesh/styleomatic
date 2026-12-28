import { useCallback, useEffect, useState } from 'react'
import { loadBundle, loadCatalogue } from './drawings.ts'
import type { Catalogue } from './domain/types.ts'
import { useRoute } from './route.ts'
import { AvatarScreen } from './screens/AvatarScreen.tsx'
import { CompareScreen } from './screens/CompareScreen.tsx'
import { EditScreen } from './screens/EditScreen.tsx'
import { LooksScreen } from './screens/LooksScreen.tsx'
import { PreviewScreen } from './screens/PreviewScreen.tsx'
import { StartScreen } from './screens/StartScreen.tsx'
import { useStudio } from './studio.ts'
import { text } from './text.ts'

export function App() {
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

  if (catalogue) return <Studio catalogue={catalogue} />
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

function Studio({ catalogue }: { catalogue: Catalogue }) {
  const studio = useStudio(catalogue)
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

  const screen = () => {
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
      <div className="toast" role="status">
        {message}
      </div>
    </>
  )
}
