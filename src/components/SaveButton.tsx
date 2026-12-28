import { useState } from 'react'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'
import { SaveDialog } from './SaveDialog.tsx'

export function SaveButton({ studio }: { studio: Studio }) {
  const [open, setOpen] = useState(false)
  const { currentLook, looks } = studio
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        {text.save.action}
      </button>
      {open && (
        <SaveDialog
          start={currentLook ?? { name: text.save.defaultName(looks.length + 1), occasion: 'school' }}
          existing={Boolean(currentLook)}
          onClose={() => setOpen(false)}
          onSave={({ name, occasion, asNew }) => {
            setOpen(false)
            void studio.saveLook(name, occasion, asNew)
          }}
        />
      )}
    </>
  )
}
