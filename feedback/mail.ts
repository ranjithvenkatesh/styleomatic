import type { Feedback } from './check.ts'
import type { Issue } from './github.ts'

/**
 * The message itself is not repeated here. Anyone can type in someone else's
 * address, and that person should not receive a stranger's text.
 */
export const mailFor = ({ name, email }: Feedback, issue: Issue) => ({
  to: { name: '', address: email },
  subject: `Dein Feedback zu Styleomatic (Nr. ${issue.number})`,
  text: `Hallo ${name},

danke für dein Feedback zu Styleomatic! Hier kannst du sehen, wie es damit weitergeht:

${issue.url}

Die Seite ist öffentlich. Dein Name und deine E-Mail-Adresse stehen dort nicht.

Du hast uns gar nichts geschrieben? Dann hat jemand deine Adresse eingetippt. Du musst nichts tun und bekommst keine weiteren E-Mails dazu.
`,
})
