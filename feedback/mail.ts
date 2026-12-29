import type { Feedback } from './check.ts'
import type { Issue } from './github.ts'

const TEXTS: Record<Feedback['language'], (name: string, issue: Issue) => { subject: string; text: string }> = {
  de: (name, issue) => ({
    subject: `Dein Feedback zu Styleomatic (Nr. ${issue.number})`,
    text: `Hallo ${name},

danke für dein Feedback zu Styleomatic! Hier kannst du sehen, wie es damit weitergeht:

${issue.url}

Die Seite ist öffentlich. Dein Name und deine E-Mail-Adresse stehen dort nicht.

Du hast uns gar nichts geschrieben? Dann hat jemand deine Adresse eingetippt. Du musst nichts tun und bekommst keine weiteren E-Mails dazu.
`,
  }),
  en: (name, issue) => ({
    subject: `Your feedback on Styleomatic (no. ${issue.number})`,
    text: `Hello ${name},

thank you for your feedback on Styleomatic! Here you can see what happens with it:

${issue.url}

The page is public. Your name and email address are not on it.

You did not write to us? Then someone typed in your address. You do not need to do anything, and you will get no more emails about this.
`,
  }),
}

/**
 * The message itself is not repeated here. Anyone can type in someone else's
 * address, and that person should not receive a stranger's text.
 */
export const mailFor = ({ name, email, language }: Feedback, issue: Issue) => ({
  to: { name: '', address: email },
  ...TEXTS[language](name, issue),
})
