import { text } from '../text.ts'
import { Dialog } from './Dialog.tsx'

interface Props {
  title: string
  detail?: string
  action: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ title, detail, action, onConfirm, onClose }: Props) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="form">
        {detail && <p>{detail}</p>}
        <button
          type="button"
          className="primary"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {action}
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          {text.cancel}
        </button>
      </div>
    </Dialog>
  )
}
