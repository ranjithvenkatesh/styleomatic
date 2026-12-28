import { unfitX, unfitY } from '../domain/fit.ts'
import type { Family, Shape } from '../domain/types.ts'

/** Work on plain pixels, so it can be tested without a browser. */
export interface Pixels {
  width: number
  height: number
  /** Red, green, blue and opacity, 0 to 255. */
  data: Uint8ClampedArray
}

export const WIDTH = 800
export const HEIGHT = 1720
/** Light blue lines of the template. They count as empty paper. */
export const GUIDE = [178, 220, 250] as const

const WHITE = 232
/** JPEG files change colours a little, most of all next to lines. */
const LOSS = 30
/** Smaller loose bits are leftovers of the paper, not part of a drawing. */
const SPECK = 60

/** Is this colour a mix of white paper and a guide line? */
function isGuide(r: number, g: number, b: number, loss = LOSS): boolean {
  const t = Math.min(1, Math.max(0, (255 - r) / (255 - GUIDE[0])))
  const off = (v: number, guide: number) => Math.abs(v - (255 + (guide - 255) * t))
  return off(r, GUIDE[0]) < loss && off(g, GUIDE[1]) < loss && off(b, GUIDE[2]) < loss
}

/** Template lines inside a white area of the drawing become white. In a coloured area they are left alone. */
function whitenGuides({ width, data }: Pixels, guides: Uint8Array, empty: Uint8Array): void {
  const REACH = 9
  const white = (p: number) => p >= 0 && p < guides.length && !empty[p] && Math.min(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!) >= WHITE
  for (let p = 0; p < guides.length; p++) {
    const i = p * 4
    if (!guides[p] || empty[p] || !isGuide(data[i]!, data[i + 1]!, data[i + 2]!, LOSS / 2)) continue
    if ([-REACH, REACH, -REACH * width, REACH * width].some((by) => white(p + by))) data.fill(255, i, i + 3)
  }
}

/**
 * Make the paper around a drawing transparent, starting at the edges. White
 * inside an outline stays. `guides` marks where the template has lines.
 */
export function clearPaper(image: Pixels, guides?: Uint8Array): void {
  const { width, height, data } = image
  const empty = new Uint8Array(width * height)
  const isPaper = (p: number) => {
    const i = p * 4
    if (data[i + 3]! < 16) return true
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
    return Math.min(r, g, b) >= WHITE || (guides?.[p] === 1 && isGuide(r, g, b))
  }
  const queue: number[] = []
  const visit = (p: number) => {
    if (empty[p] || !isPaper(p)) return
    empty[p] = 1
    queue.push(p)
  }
  for (let x = 0; x < width; x++) {
    visit(x)
    visit((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    visit(y * width)
    visit(y * width + width - 1)
  }
  while (queue.length > 0) {
    const p = queue.pop()!
    const x = p % width
    if (x > 0) visit(p - 1)
    if (x < width - 1) visit(p + 1)
    if (p >= width) visit(p - width)
    if (p < width * (height - 1)) visit(p + width)
  }
  if (guides) whitenGuides(image, guides, empty)
  for (let p = 0; p < empty.length; p++) {
    const i = p * 4
    if (empty[p]) {
      data[i + 3] = 0
      continue
    }
    // Pixels at the rim are part paper. Fade them, so no white edge is left.
    const x = p % width
    const rim = (x > 0 && empty[p - 1]) || (x < width - 1 && empty[p + 1]) || empty[p - width] || empty[p + width]
    const light = Math.min(data[i]!, data[i + 1]!, data[i + 2]!)
    if (rim && light > 150) data[i + 3] = Math.round((data[i + 3]! * (255 - light)) / 105)
  }
}

/** Remove tiny loose bits, which would show up as dust on the avatar. */
export function dust({ width, data }: Pixels): void {
  const seen = new Uint8Array(data.length / 4)
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4 + 3] === 0) continue
    seen[start] = 1
    const part = [start]
    for (let i = 0; i < part.length; i++) {
      const p = part[i]!
      const x = p % width
      for (const next of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (next < 0 || next >= seen.length || seen[next] || data[next * 4 + 3] === 0) continue
        seen[next] = 1
        part.push(next)
      }
    }
    if (part.length < SPECK) for (const p of part) data[p * 4 + 3] = 0
  }
}

/** Fill narrow gaps in a mask, such as the one between sleeve and body, so they do not slit a drawing. */
export function bridge(mask: Uint8Array, width: number, gap = 48): void {
  for (let row = 0; row < mask.length; row += width) {
    let last = -1
    for (let x = 0; x < width; x++) {
      if (mask[row + x] !== 255) continue
      if (last >= 0 && x - last > 1 && x - last <= gap) mask.fill(255, row + last, row + x)
      last = x
    }
  }
}

/** Cut away everything outside the slot's outline. `mask` holds 0 to 255 per pixel. */
export function trim(image: Pixels, mask: Uint8Array | Uint8ClampedArray): void {
  for (let p = 0; p < mask.length; p++) image.data[p * 4 + 3] = Math.round((image.data[p * 4 + 3]! * mask[p]!) / 255)
}

/** Share of the picture that is drawn on, 0 to 1. */
export function coverage(image: Pixels): number {
  let n = 0
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i]! > 127) n++
  return (n * 4) / image.data.length
}

/** The colour that covers most of the drawing. Dark outlines count only if there is little else. */
export function mainColour(image: Pixels): string {
  const { data } = image
  const bins = new Map<number, [n: number, r: number, g: number, b: number]>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 200) continue
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bin = bins.get(key) ?? [0, 0, 0, 0]
    bin[0]++
    bin[1] += r
    bin[2] += g
    bin[3] += b
    bins.set(key, bin)
  }
  const score = ([n, r, g, b]: number[]) => (Math.max(r!, g!, b!) / n! < 60 ? n! * 0.3 : n!)
  const best = [...bins.values()].sort((a, b) => score(b) - score(a))[0] ?? [1, 128, 128, 128]
  return '#' + [1, 2, 3].map((k) => Math.round(best[k]! / best[0]).toString(16).padStart(2, '0')).join('')
}

export function familyOf(hex: string): Family {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)]
  const light = (max + min) / 510
  const spread = max - min
  if (light < 0.16) return 'black'
  if (light > 0.93) return 'white'
  if (spread < 28) return 'grey'
  const hue = 60 * (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4)
  if (hue >= 15 && hue < 50) {
    if (light < 0.42) return 'brown'
    if (spread < 90) return light > 0.65 ? 'beige' : 'brown'
  }
  if (hue < 15 || hue >= 345) return light > 0.75 ? 'pink' : 'red'
  if (hue < 40) return 'orange'
  if (hue < 68) return 'yellow'
  if (hue < 170) return 'green'
  if (hue < 250) return 'blue'
  return hue < 295 ? 'purple' : 'pink'
}

/** Stretch a drawing made for shape a to another shape. */
export function fitPixels(image: Pixels, shape: Shape): Pixels {
  const { width, height, data } = image
  const out = new Uint8ClampedArray(data.length)
  const scale = width / 400
  for (let y = 0; y < height; y++) {
    const sourceY = unfitY(shape, (y + 0.5) / scale)
    const back = unfitX(shape, sourceY)
    const v = sourceY * scale - 0.5
    const y0 = Math.floor(v)
    if (y0 < 0 || y0 >= height - 1) continue
    const fy = v - y0
    for (let x = 0; x < width; x++) {
      const u = back((x + 0.5) / scale) * scale - 0.5
      const x0 = Math.floor(u)
      if (x0 < 0 || x0 >= width - 1) continue
      const fx = u - x0
      const i = (y0 * width + x0) * 4
      const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]
      const at = [i, i + 4, i + width * 4, i + width * 4 + 4]
      let [r, g, b, a] = [0, 0, 0, 0]
      for (let k = 0; k < 4; k++) {
        const share = w[k]! * data[at[k]! + 3]!
        a += share
        r += share * data[at[k]!]!
        g += share * data[at[k]! + 1]!
        b += share * data[at[k]! + 2]!
      }
      if (a < 1) continue
      const o = (y * width + x) * 4
      out[o] = r / a
      out[o + 1] = g / a
      out[o + 2] = b / a
      out[o + 3] = a
    }
  }
  return { width, height, data: out }
}

/**
 * The back view: the drawing's own outline, mirrored and filled with its main
 * colour. `solid` closes the space for the face, for hair and shawls.
 */
export function backOf(image: Pixels, colour: string, solid: boolean): Pixels {
  const { width, height, data } = image
  const alpha = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y++) {
    let [first, last] = [width, -1]
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3]!
      alpha[y * width + width - 1 - x] = a
      if (a > 127) {
        first = Math.min(first, width - 1 - x)
        last = Math.max(last, width - 1 - x)
      }
    }
    if (solid) for (let x = first; x <= last; x++) alpha[y * width + x] = 255
  }
  const rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16))
  const out = new Uint8ClampedArray(data.length)
  const LINE = 4
  const seen = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && alpha[y * width + x]! > 127
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = y * width + x
      if (alpha[p] === 0) continue
      const inside = seen(x - LINE, y) && seen(x + LINE, y) && seen(x, y - LINE) && seen(x, y + LINE)
      for (let k = 0; k < 3; k++) out[p * 4 + k] = rgb[k]! * (inside ? 1 : 0.62)
      out[p * 4 + 3] = alpha[p]!
    }
  return { width, height, data: out }
}
