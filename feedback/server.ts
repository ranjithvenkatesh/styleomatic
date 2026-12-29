import { createIssue } from './github.ts'
import { createHandler } from './handler.ts'
import { mailFor } from './mail.ts'
import { finish, log, mailer, secret, serve, setting } from './setup.ts'

const repo = setting('GITHUB_REPO')
const token = secret('github-token.enc')
const sendMail = mailer()
finish()

const handle = createHandler({
  createIssue: (message) => createIssue(message, repo, token),
  sendMail: (feedback, issue) => sendMail(mailFor(feedback, issue)),
  log,
  perDay: 50,
})

serve(handle, 8081)
