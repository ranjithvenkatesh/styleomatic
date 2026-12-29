import { useState } from 'react'
import { Avatar } from '../components/Avatar.tsx'
import { Choice } from '../components/Choice.tsx'
import { Icon } from '../components/Icon.tsx'
import { SaveButton } from '../components/SaveButton.tsx'
import { backgroundUrl } from '../drawings.ts'
import { styleNote } from '../domain/note.ts'
import type { AvatarChoice, Catalogue, View } from '../domain/types.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { nameOf, text } from '../text.ts'

export function PreviewScreen({ catalogue, studio, avatar }: { catalogue: Catalogue; studio: Studio; avatar: AvatarChoice }) {
  const [view, setView] = useState<View>('front')
  const [background, setBackground] = useState('')
  const note = styleNote(catalogue, studio.outfit)

  return (
    <main className="screen preview-screen">
      <h1 className="visually-hidden">{text.preview.title}</h1>
      {background && <img className="background" src={backgroundUrl(background)} alt="" />}
      <div className="stage">
        <Avatar catalogue={catalogue} outfit={studio.outfit} avatar={avatar} view={view} />
      </div>
      <div className="overlay top">
        <button type="button" onClick={() => go('edit')}>
          <Icon name="back" />
          {text.preview.edit}
        </button>
        <button type="button" onClick={() => setView(view === 'front' ? 'back' : 'front')}>
          <Icon name="turn" />
          {text.preview.turn}
        </button>
        <SaveButton studio={studio} />
      </div>
      <div className="overlay bottom">
        {note && (
          <div className="note">
            {studio.styleNotes && <p data-testid="style-note">{text.note(note)}</p>}
            <button type="button" className="quiet" onClick={() => studio.setStyleNotes(!studio.styleNotes)}>
              {studio.styleNotes ? text.preview.noteHide : text.preview.noteShow}
            </button>
          </div>
        )}
        <Choice
          name="background"
          legend={text.preview.backgrounds}
          value={background}
          onChange={setBackground}
          options={[{ value: '', label: text.preview.plain }, ...catalogue.backgrounds.map((b) => ({ value: b.id, label: nameOf(b) }))]}
        />
      </div>
    </main>
  )
}
