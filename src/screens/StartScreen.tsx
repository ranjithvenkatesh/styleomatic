import { Avatar } from '../components/Avatar.tsx'
import { Icon } from '../components/Icon.tsx'
import { blankOutfit, wornIn } from '../domain/outfit.ts'
import { shuffle } from '../domain/shuffle.ts'
import type { AvatarChoice, Catalogue, Outfit } from '../domain/types.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

export function StartScreen({ catalogue, studio, avatar }: { catalogue: Catalogue; studio: Studio; avatar: AvatarChoice }) {
  const blank = blankOutfit(catalogue, wornIn(catalogue, studio.outfit, 'hair')[0])
  const begin = (outfit: Outfit) => {
    studio.begin(outfit)
    go('edit')
  }
  return (
    <main className="screen page">
      <header className="bar">
        <h1>{text.start.title}</h1>
        <button type="button" onClick={() => go('avatar')}>
          <Icon name="person" />
          {text.avatar.change}
        </button>
      </header>
      <div className="tiles">
        {studio.hasDraft && (
          <button type="button" className="tile" onClick={() => go('edit')}>
            <Avatar catalogue={catalogue} outfit={studio.outfit} avatar={avatar} label="" />
            <strong>{text.start.resume}</strong>
            <span>{text.start.resumeHint}</span>
          </button>
        )}
        <button type="button" className="tile" onClick={() => begin(blank)}>
          <Avatar catalogue={catalogue} outfit={blank} avatar={avatar} label="" />
          <strong>{text.start.blank}</strong>
          <span>{text.start.blankHint}</span>
        </button>
        <button type="button" className="tile" onClick={() => begin(shuffle(catalogue, blank, new Set()))}>
          <span className="tile-icon">
            <Icon name="shuffle" />
          </span>
          <strong>{text.start.shuffled}</strong>
          <span>{text.start.shuffledHint}</span>
        </button>
      </div>
      {studio.looks.length > 0 && (
        <button type="button" onClick={() => go('looks')}>
          {text.start.saved} ({studio.looks.length})
        </button>
      )}
      <h2>{text.start.ready}</h2>
      <div className="tiles">
        {catalogue.looks.map((look) => (
          <button type="button" key={look.id} className="tile" onClick={() => begin(look.wear)}>
            <Avatar catalogue={catalogue} outfit={look.wear} avatar={avatar} label="" />
            <strong>{look.name}</strong>
            <span>{text.occasions[look.occasion]}</span>
          </button>
        ))}
      </div>
    </main>
  )
}
