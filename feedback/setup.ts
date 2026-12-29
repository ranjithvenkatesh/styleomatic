import { createServer, type RequestListener } from 'node:http'
import nodemailer, { type SendMailOptions } from 'nodemailer'

/** What the feedback service and the account service need to start. */

const missing: string[] = []
export const setting = (name: string) => {
  const value = process.env[name]
  if (!value) missing.push(name)
  return value ?? ''
}

/** Call after reading every setting. */
export function finish(file: string) {
  if (!missing.length) return
  console.error(`Missing in ${file}: ${missing.join(', ')}`)
  process.exit(1)
}

export function mailer(): (mail: SendMailOptions) => Promise<void> {
  const from = setting('MAIL_FROM')
  const port = Number(process.env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host: setting('SMTP_HOST'),
    port,
    // Port 465 is encrypted from the start. Every other port has to switch to encryption first.
    secure: port === 465,
    requireTLS: true,
    auth: { user: setting('SMTP_USER'), pass: setting('SMTP_PASSWORD') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  })
  return async (mail) => void (await transport.sendMail({ from, ...mail }))
}

export const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`)

export function serve(handle: (...args: Parameters<RequestListener>) => Promise<void>, port: number) {
  const server = createServer((request, response) => {
    handle(request, response).catch(() => response.destroy())
  })
  server.listen(port, () => console.log('ready'))
  process.on('SIGTERM', () => server.close(() => process.exit(0)))
}
