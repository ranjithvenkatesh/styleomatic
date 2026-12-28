import { useState } from 'react'
import { isInstalled } from '../install.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'
import { InstallDialog } from './InstallDialog.tsx'
import { SaveDialog } from './SaveDialog.tsx'

export function SaveButton({ studio }: { studio: Studio }) {
  const [open, setOpen] = useState<'install' | 'save'>()
  const { currentLook, looks } = studio
  // Looks saved in an iPhone browser do not move to the installed app, so suggest installing first.
  const suggest = looks.length === 0 && !studio.installHintSeen && !isInstalled()
  return (
    <>
      <button type="button" onClick={() => setOpen(suggest ? 'install' : 'save')}>
        {text.save.action}
      </button>
      {open === 'install' && (
        <InstallDialog
          later={text.install.later}
          onClose={() => {
            studio.installHintDone()
            setOpen('save')
          }}
        />
      )}
      {open === 'save' && (
        <SaveDialog
          start={currentLook ?? { name: text.save.defaultName(looks.length + 1), occasion: 'school' }}
          existing={Boolean(currentLook)}
          onClose={() => setOpen(undefined)}
          onSave={({ name, occasion, asNew }) => {
            setOpen(undefined)
            void studio.saveLook(name, occasion, asNew)
          }}
        />
      )}
    </>
  )
}
