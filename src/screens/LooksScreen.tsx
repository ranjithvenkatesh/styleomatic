import { useState } from 'react'
import { Avatar } from '../components/Avatar.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { IconButton } from '../components/Icon.tsx'
import { SaveDialog } from '../components/SaveDialog.tsx'
import { restore } from '../domain/outfit.ts'
import type { AvatarChoice, Catalogue, SavedLook } from '../domain/types.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

export function LooksScreen({ catalogue, studio, avatar }: { catalogue: Catalogue; studio: Studio; avatar: AvatarChoice }) {
  const { looks } = studio
  const [picked, setPicked] = useState<string[]>([])
  const [renaming, setRenaming] = useState<SavedLook>()
  const [removing, setRemoving] = useState<SavedLook>()

  // A third pick replaces the older of the two.
  const toggle = (id: string) => setPicked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id].slice(-2)))

  return (
    <main className="screen page">
      <header className="bar">
        <IconButton name="back" label={text.back} onClick={() => go('start')} />
        <h1>{text.looks.title}</h1>
      </header>
      {looks.length === 0 && <p>{text.looks.empty}</p>}
      {looks.length > 1 && (
        <div className="row compare-bar">
          <span>{text.looks.compareHint}</span>
          <button type="button" className="primary" disabled={picked.length !== 2} onClick={() => go(`compare/${picked.join('/')}`)}>
            {text.looks.compare}
          </button>
        </div>
      )}
      <ul className="tiles looks">
        {looks.map((look) => (
          <li key={look.id} className="tile" aria-label={text.looks.more(look.name)}>
            <Avatar catalogue={catalogue} outfit={restore(catalogue, look.outfit)} avatar={avatar} label="" />
            <strong>{look.name}</strong>
            <span>{text.occasions[look.occasion]}</span>
            {looks.length > 1 && (
              <label className="check">
                <input type="checkbox" checked={picked.includes(look.id)} onChange={() => toggle(look.id)} aria-label={text.looks.pick(look.name)} />
                {text.looks.pickShort}
              </label>
            )}
            <div className="look-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  studio.begin(look.outfit, look.id)
                  go('preview')
                }}
              >
                {text.looks.open}
              </button>
              <button type="button" onClick={() => setRenaming(look)}>
                {text.looks.rename}
              </button>
              <button type="button" onClick={() => void studio.copyLook(look)}>
                {text.looks.copy}
              </button>
              <button type="button" onClick={() => setRemoving(look)}>
                {text.looks.remove}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {renaming && (
        <SaveDialog
          title={text.looks.rename}
          start={renaming}
          existing
          onClose={() => setRenaming(undefined)}
          onSave={({ name, occasion }) => {
            void studio.renameLook(renaming, name, occasion)
            setRenaming(undefined)
          }}
        />
      )}
      {removing && (
        <Dialog title={text.looks.removeAsk(removing.name)} onClose={() => setRemoving(undefined)}>
          <div className="form">
            <button
              type="button"
              className="primary"
              onClick={() => {
                void studio.deleteLook(removing)
                setPicked((old) => old.filter((id) => id !== removing.id))
                setRemoving(undefined)
              }}
            >
              {text.looks.remove}
            </button>
            <button type="button" className="quiet" onClick={() => setRemoving(undefined)}>
              {text.cancel}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
