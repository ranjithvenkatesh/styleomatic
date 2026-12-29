import { createIssue } from './github.ts'
import { createHandler } from './handler.ts'
import { mailFor } from './mail.ts'
import { finish, log, mailer, serve, setting } from './setup.ts'

const repo = setting('GITHUB_REPO')
const token = setting('GITHUB_TOKEN')
const sendMail = mailer()
finish('feedback.env')

const handle = createHandler({
  createIssue: (message) => createIssue(message, repo, token),
  sendMail: (feedback, issue) => sendMail(mailFor(feedback, issue)),
  log,
  perDay: 50,
})

serve(handle, 8081)
