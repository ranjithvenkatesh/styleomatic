import { useState } from 'react'
import { BackupError, readBackup, type Backup } from '../backup/backup.ts'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { FileButton } from '../components/FileButton.tsx'
import { IconButton } from '../components/Icon.tsx'
import { InstallDialog } from '../components/InstallDialog.tsx'
import { LegalLinks } from '../components/LegalLinks.tsx'
import { isInstalled } from '../install.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

export function SettingsScreen({ studio }: { studio: Studio }) {
  const { looks, drawings, lastBackup } = studio
  const [found, setFound] = useState<Backup>()
  const [problem, setProblem] = useState<string>()
  const [asking, setAsking] = useState<'install' | 'delete'>()
  const [busy, setBusy] = useState(false)

  const work = async (job: () => Promise<void>) => {
    setBusy(true)
    setProblem(undefined)
    try {
      await job()
    } catch (error) {
      setProblem(text.settings.problems[error instanceof BackupError ? error.problem : 'broken'])
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="screen page settings-screen">
      <header className="bar">
        <IconButton name="back" label={text.back} onClick={() => go('start')} />
        <h1>{text.settings.title}</h1>
      </header>

      <section>
        <h2>{text.settings.backup}</h2>
        <p>{text.settings.backupWhy}</p>
        <p className="hint">{lastBackup ? text.settings.lastBackup(new Date(lastBackup)) : text.settings.noBackup}</p>
        <div className="row">
          <button type="button" className="primary" disabled={busy} onClick={() => void work(studio.exportBackup)}>
            {text.settings.export}
          </button>
          <FileButton
            label={text.settings.import}
            accept=".zip,application/zip"
            disabled={busy}
            onFile={(file) => void work(async () => setFound(readBackup(new Uint8Array(await file.arrayBuffer()))))}
          />
        </div>
        <p role="alert">{problem}</p>
      </section>

      {!isInstalled() && (
        <section>
          <h2>{text.settings.install}</h2>
          <p>{text.settings.installWhy}</p>
          <button type="button" onClick={() => setAsking('install')}>
            {text.settings.installHow}
          </button>
        </section>
      )}

      <section>
        <h2>{text.settings.data}</h2>
        <p>{text.settings.dataWhere(looks.length, drawings.length)}</p>
        <button type="button" onClick={() => setAsking('delete')}>
          {text.settings.deleteAll}
        </button>
      </section>

      <section>
        <h2>{text.settings.legal}</h2>
        <LegalLinks />
      </section>

      {found && (
        <ConfirmDialog
          title={text.settings.importAsk}
          detail={text.settings.importDetail(new Date(found.createdAt), found.looks.length, found.drawings.length)}
          action={text.settings.importAction}
          onConfirm={() => void work(() => studio.importBackup(found))}
          onClose={() => setFound(undefined)}
        />
      )}
      {asking === 'delete' && (
        <ConfirmDialog
          title={text.settings.deleteAsk}
          detail={text.settings.deleteDetail}
          action={text.settings.deleteAction}
          onConfirm={() => void studio.deleteEverything()}
          onClose={() => setAsking(undefined)}
        />
      )}
      {asking === 'install' && <InstallDialog later={text.close} onClose={() => setAsking(undefined)} />}
    </main>
  )
}
