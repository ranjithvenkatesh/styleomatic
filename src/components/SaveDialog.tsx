import { useState } from 'react'
import { OCCASIONS, type Occasion } from '../domain/types.ts'
import { text } from '../text.ts'
import { Choice } from './Choice.tsx'
import { Dialog } from './Dialog.tsx'

export interface SaveChoice {
  name: string
  occasion: Occasion
  asNew: boolean
}

interface Props {
  title?: string
  start: { name: string; occasion: Occasion }
  /** The look already exists, so it can be updated or kept as it was. */
  existing?: boolean
  onSave: (choice: SaveChoice) => void
  onClose: () => void
}

export function SaveDialog({ title = text.save.title, start, existing = false, onSave, onClose }: Props) {
  const [name, setName] = useState(start.name)
  const [occasion, setOccasion] = useState(start.occasion)
  const save = (asNew: boolean) => onSave({ name: name.trim() || start.name, occasion, asNew })
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="form">
        <label className="field">
          <span>{text.save.name}</span>
          <input
            type="text"
            value={name}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save(!existing)}
          />
        </label>
        <Choice
          name="occasion"
          legend={text.save.occasion}
          value={occasion}
          onChange={setOccasion}
          options={OCCASIONS.map((o) => ({ value: o, label: text.occasions[o] }))}
        />
        <button type="button" className="primary" onClick={() => save(!existing)}>
          {existing ? text.save.update : text.save.action}
        </button>
        {existing && title === text.save.title && (
          <button type="button" onClick={() => save(true)}>
            {text.save.asNew}
          </button>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          {text.cancel}
        </button>
      </div>
    </Dialog>
  )
}
