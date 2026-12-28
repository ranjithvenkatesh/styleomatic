export const MAX_FILE = 10 * 1024 * 1024

export type ImageType = 'image/png' | 'image/jpeg' | 'image/webp'

/** Look at the first bytes. A file's name and stated type can be wrong. */
export function imageType(bytes: Uint8Array): ImageType | undefined {
  const starts = (at: number, ...values: number[]) => values.every((v, i) => bytes[at + i] === v)
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (starts(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  return undefined
}
