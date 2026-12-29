import { createServer } from 'node:http'
import nodemailer from 'nodemailer'
import { createIssue } from './github.ts'
import { createHandler } from './handler.ts'
import { mailFor } from './mail.ts'

const missing: string[] = []
const setting = (name: string) => {
  const value = process.env[name]
  if (!value) missing.push(name)
  return value ?? ''
}

const repo = setting('GITHUB_REPO')
const token = setting('GITHUB_TOKEN')
const host = setting('SMTP_HOST')
const user = setting('SMTP_USER')
const pass = setting('SMTP_PASSWORD')
const from = setting('MAIL_FROM')
const port = Number(process.env.SMTP_PORT || 587)

if (missing.length) {
  console.error(`Missing in feedback.env: ${missing.join(', ')}`)
  process.exit(1)
}

const mailer = nodemailer.createTransport({
  host,
  port,
  // Port 465 is encrypted from the start. Every other port has to switch to encryption first.
  secure: port === 465,
  requireTLS: true,
  auth: { user, pass },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
})

const handle = createHandler({
  createIssue: (message) => createIssue(message, repo, token),
  sendMail: async (feedback, issue) => void (await mailer.sendMail({ from, ...mailFor(feedback, issue) })),
  log: (line) => console.log(`${new Date().toISOString()} ${line}`),
  perDay: 50,
})

const server = createServer((request, response) => {
  handle(request, response).catch(() => response.destroy())
})
server.listen(8081, () => console.log('ready'))
process.on('SIGTERM', () => server.close(() => process.exit(0)))
