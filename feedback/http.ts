import type { IncomingMessage } from 'node:http'

/** The JSON in a request, or undefined if it is too long or damaged. */
export async function readJson(request: IncomingMessage, maxBytes: number): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of request as AsyncIterable<Buffer>) {
    size += part.length
    if (size > maxBytes) return undefined
    parts.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    return undefined
  }
}

/** Mail and network errors can quote the address, so only their code is logged. */
export const reason = (error: unknown) => {
  const { code, responseCode } = error as { code?: unknown; responseCode?: unknown }
  return [code, responseCode].filter((v) => typeof v === 'string' || typeof v === 'number').join(' ') || 'unknown error'
}
