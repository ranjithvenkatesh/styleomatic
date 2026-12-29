import type { LinkRequest } from './protocol.ts'
import { LINK_DAYS } from './store.ts'

type Text = (link: string) => { subject: string; text: string }

const TEXTS: Record<LinkRequest['language'], { register: Text; reset: Text }> = {
  de: {
    register: (link) => ({
      subject: 'Dein Konto bei Styleomatic',
      text: `Hallo,

öffne diesen Link, um ein Passwort zu wählen und dein Konto bei Styleomatic anzulegen:

${link}

Der Link funktioniert einmal und ${LINK_DAYS} Tage lang.

Du wolltest gar kein Konto? Dann hat jemand deine Adresse eingetippt. Du musst nichts tun.
`,
    }),
    reset: (link) => ({
      subject: 'Dein Konto bei Styleomatic',
      text: `Hallo,

mit dieser Adresse hast du schon ein Konto bei Styleomatic. Melde dich in der App mit deinem Passwort an.

Du hast es vergessen? Mit diesem Link wählst du ein neues:

${link}

Der Link funktioniert einmal und ${LINK_DAYS} Tage lang.

Du hast gar nicht danach gefragt? Dann musst du nichts tun.
`,
    }),
  },
  en: {
    register: (link) => ({
      subject: 'Your Styleomatic account',
      text: `Hello,

open this link to choose a password and create your Styleomatic account:

${link}

The link works once, within ${LINK_DAYS} days.

You did not want an account? Then someone typed in your address. You do not need to do anything.
`,
    }),
    reset: (link) => ({
      subject: 'Your Styleomatic account',
      text: `Hello,

you already have a Styleomatic account with this address. Sign in to the app with your password.

Have you forgotten it? Choose a new one with this link:

${link}

The link works once, within ${LINK_DAYS} days.

You did not ask for this? Then you do not need to do anything.
`,
    }),
  },
}

/** The token is after the #, so it never reaches a server log. */
export const mailFor = ({ email, language }: LinkRequest, { token, reset }: { token: string; reset: boolean }, publicUrl: string) => ({
  to: { name: '', address: email },
  ...TEXTS[language][reset ? 'reset' : 'register'](`${publicUrl.replace(/\/*$/, '/')}#/link/${token}`),
})
