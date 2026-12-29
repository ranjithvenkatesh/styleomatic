import { useEffect, useState } from 'react'
import { download } from '../download.ts'
import type { Drawing, Slot } from '../domain/types.ts'
import type { DrawingError } from '../own/canvas.ts'
import { THUMBS } from '../own/registry.ts'
import { text } from '../text.ts'
import { Dialog } from './Dialog.tsx'
import { FileButton } from './FileButton.tsx'

export interface DrawingDetails {
  name: string
  back: boolean
}

type Cleaned = Pick<Drawing, 'image' | 'colour'>

/** Canvas code is loaded only by teens who draw. */
const canvas = () => import('../own/canvas.ts')

/** Get a template, choose a picture, check the result, name it. */
export function AddDrawingDialog({ slot, synced, onAdd, onClose }: { slot: Slot; synced: boolean; onAdd: (d: Cleaned & DrawingDetails) => void; onClose: () => void }) {
  const [cleaned, setCleaned] = useState<Cleaned>()
  const [status, setStatus] = useState<string>()
  const [busy, setBusy] = useState(false)

  const work = async (job: () => Promise<void>) => {
    setBusy(true)
    setStatus(text.drawings.working)
    try {
      await job()
      setStatus(undefined)
    } catch (error) {
      const problem = (error as Partial<DrawingError>).problem
      setStatus(problem ? text.drawings.problems[problem] : text.loadFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={text.drawings.title(text.slots[slot])} onClose={onClose}>
      <div className="form">
        {!cleaned && (
          <>
            <p>{text.drawings.stepTemplate}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void work(async () => download(await (await canvas()).makeTemplate(slot), text.drawings.templateFile(text.slots[slot])))}
            >
              {text.drawings.template}
            </button>
            <p>{text.drawings.stepPick}</p>
          </>
        )}
        {cleaned && <DrawingPreview slot={slot} image={cleaned.image} />}
        <FileButton
          label={cleaned ? text.drawings.pickOther : text.drawings.pick}
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onFile={(file) => void work(async () => setCleaned(await (await canvas()).cleanDrawing(file, slot)))}
        />
        <p role="status">{status}</p>
        {cleaned ? (
          <DrawingForm slot={slot} start={{ name: text.drawings.defaultName, back: slot !== 'accessories' }} action={text.drawings.add} onSave={(d) => onAdd({ ...cleaned, ...d })} onClose={onClose} />
        ) : (
          <>
            <p className="hint">{synced ? text.drawings.privateAccount : text.drawings.private}</p>
            <button type="button" className="quiet" onClick={onClose}>
              {text.cancel}
            </button>
          </>
        )}
      </div>
    </Dialog>
  )
}

export function EditDrawingDialog({ drawing, onSave, onClose }: { drawing: Drawing; onSave: (d: DrawingDetails) => void; onClose: () => void }) {
  return (
    <Dialog title={text.drawings.rename} onClose={onClose}>
      <div className="form">
        <DrawingForm slot={drawing.slot} start={drawing} action={text.save.update} onSave={onSave} onClose={onClose} />
      </div>
    </Dialog>
  )
}

function DrawingForm(props: { slot: Slot; start: DrawingDetails; action: string; onSave: (d: DrawingDetails) => void; onClose: () => void }) {
  const [name, setName] = useState(props.start.name)
  const [back, setBack] = useState(props.start.back)
  const save = () => props.onSave({ name: name.trim() || props.start.name, back })
  return (
    <>
      <label className="field">
        <span>{text.save.name}</span>
        <input type="text" value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      {props.slot === 'accessories' && (
        <label className="check">
          <input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} />
          {text.drawings.fromBehind}
        </label>
      )}
      <button type="button" className="primary" onClick={save}>
        {props.action}
      </button>
      <button type="button" className="quiet" onClick={props.onClose}>
        {text.cancel}
      </button>
    </>
  )
}

function DrawingPreview({ slot, image }: { slot: Slot; image: Blob }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const next = URL.createObjectURL(image)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [image])
  return (
    <svg className="drawing-preview" viewBox={THUMBS[slot].join(' ')} role="img" aria-label={text.drawings.preview}>
      {url && <image href={url} width="400" height="860" />}
    </svg>
  )
}
