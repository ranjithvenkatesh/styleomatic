import { finish, log, mailer, serve } from '../feedback/setup.ts'
import { createHandler } from './handler.ts'
import { mailFor } from './mail.ts'
import { openStore } from './store.ts'

const sendMail = mailer()
finish('accounts.env')

const store = openStore(process.env.DATABASE || '/data/accounts.db')
setInterval(store.tidy, 60 * 60 * 1000).unref()

serve(createHandler({ store, sendMail: (request, code) => sendMail(mailFor(request, code)), log, mailsPerDay: 300 }), 8082)
