import { useEffect, useState } from 'react'
import { accountsReady } from '../account.ts'
import { BackupError, readBackup, type Backup } from '../backup/backup.ts'
import { AccountDialog } from '../components/AccountDialog.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { FeedbackDialog } from '../components/FeedbackDialog.tsx'
import { FileButton } from '../components/FileButton.tsx'
import { IconButton } from '../components/Icon.tsx'
import { InstallDialog } from '../components/InstallDialog.tsx'
import { LanguageChoice } from '../components/LanguageChoice.tsx'
import { feedbackReady } from '../feedback.ts'
import { isInstalled } from '../install.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

export function SettingsScreen({ studio }: { studio: Studio }) {
  const { looks, drawings, lastBackup, account } = studio
  const [found, setFound] = useState<Backup>()
  const [problem, setProblem] = useState<string>()
  const [asking, setAsking] = useState<'install' | 'delete' | 'feedback' | 'register' | 'signIn' | 'signOut'>()
  const [busy, setBusy] = useState(false)
  const [canSend, setCanSend] = useState(false)
  const [canRegister, setCanRegister] = useState(false)
  useEffect(() => {
    void feedbackReady().then(setCanSend)
    void accountsReady().then(setCanRegister)
  }, [])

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
        <LanguageChoice />
      </section>

      {account ? (
        <section>
          <h2>{text.account.title}</h2>
          <p>{text.account.signedInAs(account.email)}</p>
          <p>{account.signedOut ? text.account.ended : text.account.states[studio.syncState]}</p>
          <div className="row">
            {account.signedOut && (
              <button type="button" className="primary" onClick={() => setAsking('signIn')}>
                {text.account.signIn}
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => setAsking('signOut')}>
              {text.account.signOut}
            </button>
          </div>
        </section>
      ) : (
        canRegister && (
          <section>
            <h2>{text.account.title}</h2>
            <p>{text.account.why}</p>
            <div className="row">
              <button type="button" className="primary" onClick={() => setAsking('register')}>
                {text.account.register}
              </button>
              <button type="button" onClick={() => setAsking('signIn')}>
                {text.account.signIn}
              </button>
            </div>
          </section>
        )
      )}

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

      {canSend && (
        <section>
          <h2>{text.feedback.title}</h2>
          <p>{text.feedback.why}</p>
          <button type="button" onClick={() => setAsking('feedback')}>
            {text.feedback.open}
          </button>
        </section>
      )}

      <section>
        <h2>{text.settings.data}</h2>
        <p>{(account ? text.account.dataWhere : text.settings.dataWhere)(looks.length, drawings.length)}</p>
        <button type="button" onClick={() => setAsking('delete')}>
          {text.settings.deleteAll}
        </button>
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
          detail={account ? text.account.deleteDetail : text.settings.deleteDetail}
          action={text.settings.deleteAction}
          onConfirm={() => void work(studio.deleteEverything)}
          onClose={() => setAsking(undefined)}
        />
      )}
      {asking === 'signOut' && (
        <ConfirmDialog
          title={text.account.signOutAsk}
          detail={account?.signedOut ? text.account.signOutLoses : text.account.signOutDetail}
          action={text.account.signOut}
          onConfirm={() => void work(studio.signOut)}
          onClose={() => setAsking(undefined)}
        />
      )}
      {(asking === 'register' || asking === 'signIn') && (
        <AccountDialog
          register={asking === 'register'}
          email={account?.email}
          onSignedIn={(session) => void studio.signIn(session)}
          onClose={() => setAsking(undefined)}
        />
      )}
      {asking === 'feedback' && <FeedbackDialog onClose={() => setAsking(undefined)} />}
      {asking === 'install' && <InstallDialog later={text.close} onClose={() => setAsking(undefined)} />}
    </main>
  )
}
