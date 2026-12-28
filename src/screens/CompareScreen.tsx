import { useState } from 'react'
import { Avatar } from '../components/Avatar.tsx'
import { Icon, IconButton } from '../components/Icon.tsx'
import { restore } from '../domain/outfit.ts'
import type { AvatarChoice, Catalogue, SavedLook, View } from '../domain/types.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

interface Props {
  catalogue: Catalogue
  studio: Studio
  avatar: AvatarChoice
  pair: [SavedLook, SavedLook]
}

export function CompareScreen({ catalogue, studio, avatar, pair }: Props) {
  const [view, setView] = useState<View>('front')
  return (
    <main className="screen compare-screen">
      <header className="bar">
        <IconButton name="back" label={text.back} onClick={() => go('looks')} />
        <h1>{text.compare.title}</h1>
        <button type="button" onClick={() => setView(view === 'front' ? 'back' : 'front')}>
          <Icon name="turn" />
          {text.compare.turn}
        </button>
      </header>
      <div className="pair">
        {pair.map((look) => (
          <section key={look.id} aria-label={look.name}>
            <div className="stage">
              <Avatar catalogue={catalogue} outfit={restore(catalogue, look.outfit)} avatar={avatar} view={view} />
            </div>
            <h2>{look.name}</h2>
            <p>{text.occasions[look.occasion]}</p>
            <button
              type="button"
              className="primary"
              aria-label={text.compare.wearLabel(look.name)}
              onClick={() => {
                studio.begin(look.outfit, look.id)
                go('preview')
              }}
            >
              {text.compare.wear}
            </button>
          </section>
        ))}
      </div>
    </main>
  )
}
