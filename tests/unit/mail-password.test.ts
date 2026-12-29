import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { readPassword } from '../../feedback/mail-password.ts'

const PASSWORD = ' gehe1m & "schön" \\ $x\''

// The same OpenSSL commands as in the README.
function encrypt(input = PASSWORD): [file: string, key: string] {
  const file = join(mkdtempSync(join(tmpdir(), 'styleomatic-')), 'mail-password.enc')
  const key = execFileSync('openssl', ['rand', '-hex', '32'], { encoding: 'utf8' }).trim()
  execFileSync('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-a', '-pass', 'env:MAIL_KEY', '-out', file], {
    input,
    env: { ...process.env, MAIL_KEY: key },
  })
  return [file, key]
}

it('reads a password encrypted with OpenSSL', () => {
  expect(readPassword(...encrypt())).toBe(PASSWORD)
  expect(readPassword(...encrypt(`${PASSWORD}\n`)), 'without the line end that echo adds').toBe(PASSWORD)
  expect(readPassword(...encrypt('x'.repeat(200))), 'over several lines').toBe('x'.repeat(200))
})

it('gives nothing away without the right key and file', () => {
  const [file, key] = encrypt()
  const [, otherKey] = encrypt()
  let wrong = ''
  try {
    wrong = readPassword(file, otherKey)
  } catch {
    // Usually it cannot be decrypted at all.
  }
  expect(wrong).not.toBe(PASSWORD)
  expect(() => readPassword(`${file}-none`, key)).toThrow()
  writeFileSync(file, PASSWORD)
  expect(() => readPassword(file, key)).toThrow('not a file made by openssl')
})
