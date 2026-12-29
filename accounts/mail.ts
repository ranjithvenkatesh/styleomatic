import type { CodeRequest } from './protocol.ts'
import { CODE_MINUTES } from './store.ts'

interface Texts {
  code: (code: string) => { subject: string; text: string }
  /** Someone tried to sign in with an address that has no account. */
  unknown: { subject: string; text: string }
}

const TEXTS: Record<CodeRequest['language'], Texts> = {
  de: {
    code: (code) => ({
      subject: 'Dein Code für Styleomatic',
      text: `Hallo,

dein Code für Styleomatic ist:

${code}

Gib ihn in der App ein. Er gilt ${CODE_MINUTES} Minuten. Verrate ihn niemandem.

Du wolltest dich gar nicht anmelden? Dann hat jemand deine Adresse eingetippt. Du musst nichts tun.
`,
    }),
    unknown: {
      subject: 'Kein Konto bei Styleomatic',
      text: `Hallo,

jemand wollte sich mit dieser Adresse bei Styleomatic anmelden. Zu ihr gibt es aber kein Konto.

Warst du das? Dann nimm die Adresse, mit der du dein Konto angelegt hast, oder tippe in der App auf „Konto anlegen“.

Wenn nicht, musst du nichts tun.
`,
    },
  },
  en: {
    code: (code) => ({
      subject: 'Your code for Styleomatic',
      text: `Hello,

your code for Styleomatic is:

${code}

Type it into the app. It works for ${CODE_MINUTES} minutes. Do not tell it to anyone.

You did not want to sign in? Then someone typed in your address. You do not need to do anything.
`,
    }),
    unknown: {
      subject: 'No account at Styleomatic',
      text: `Hello,

someone wanted to sign in to Styleomatic with this address. It does not have an account.

Was it you? Then use the address you created your account with, or tap “Create account” in the app.

If not, you do not need to do anything.
`,
    },
  },
}

export const mailFor = ({ email, language }: CodeRequest, code: string | undefined) => ({
  to: { name: '', address: email },
  ...(code ? TEXTS[language].code(`${code.slice(0, 4)} ${code.slice(4)}`) : TEXTS[language].unknown),
})
