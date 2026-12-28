import { phone, useInstallOffer } from '../install.ts'
import { text } from '../text.ts'
import { Dialog } from './Dialog.tsx'

/** Explains how to put the app on the home screen. `later` names the button that goes on without it. */
export function InstallDialog({ later, onClose }: { later: string; onClose: () => void }) {
  const install = useInstallOffer()
  const device = phone()
  return (
    <Dialog title={text.install.title} onClose={onClose}>
      <div className="form">
        <p>{text.install.why}</p>
        {install && (
          <button type="button" className="primary" onClick={install}>
            {text.install.now}
          </button>
        )}
        {!install && device !== 'iphone' && <Steps title={text.install.android} steps={text.install.androidSteps} />}
        {!install && device !== 'android' && <Steps title={text.install.iphone} steps={text.install.iphoneSteps} />}
        {device === 'iphone' && <p className="hint">{text.install.iphoneEmpty}</p>}
        <button type="button" onClick={onClose}>
          {later}
        </button>
      </div>
    </Dialog>
  )
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <section>
      <h3>{title}</h3>
      <ol>
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  )
}
