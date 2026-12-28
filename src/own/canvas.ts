import { drawing, loadBundle } from '../drawings.ts'
import type { Slot } from '../domain/types.ts'
import { imageType, MAX_FILE } from './file-type.ts'
import { bridge, clearPaper, coverage, dust, GUIDE, HEIGHT, mainColour, trim, WIDTH, type Pixels } from './pixels.ts'

export type DrawingProblem = 'type' | 'size' | 'broken' | 'empty'

export class DrawingError extends Error {
  readonly problem: DrawingProblem
  constructor(problem: DrawingProblem) {
    super(problem)
    this.problem = problem
  }
}

/** A small file can unpack to an enormous picture. */
const MAX_PIXELS = 60_000_000

function context(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  return canvas.getContext('2d', { willReadFrequently: true })!
}

const read = (ctx: CanvasRenderingContext2D): Pixels => ctx.getImageData(0, 0, WIDTH, HEIGHT)

const toPng = (ctx: CanvasRenderingContext2D) =>
  new Promise<Blob>((resolve, reject) =>
    ctx.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The browser could not make a PNG'))), 'image/png'),
  )

export function pixelsToPng(image: Pixels): Promise<Blob> {
  const ctx = context()
  const target = ctx.createImageData(WIDTH, HEIGHT)
  target.data.set(image.data)
  ctx.putImageData(target, 0, 0)
  return toPng(ctx)
}

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = url
    })
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Redraw a picture at the app's size. Only pixels survive, so hidden data such as a location is gone. */
async function redraw(blob: Blob, paper: boolean): Promise<{ ctx: CanvasRenderingContext2D; sameShape: boolean }> {
  let image: HTMLImageElement
  try {
    image = await loadImage(blob)
  } catch {
    throw new DrawingError('broken')
  }
  const [w, h] = [image.naturalWidth, image.naturalHeight]
  if (w === 0 || h === 0) throw new DrawingError('broken')
  if (w * h > MAX_PIXELS) throw new DrawingError('size')
  const ctx = context()
  if (paper) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
  }
  const scale = Math.min(WIDTH / w, HEIGHT / h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, (WIDTH - w * scale) / 2, (HEIGHT - h * scale) / 2, w * scale, h * scale)
  return { ctx, sameShape: Math.abs(w / h / (WIDTH / HEIGHT) - 1) < 0.01 }
}

export async function readPng(blob: Blob): Promise<Pixels> {
  return read((await redraw(blob, false)).ctx)
}

/** Make a safe copy of a drawing from a backup file. */
export async function redrawPng(blob: Blob): Promise<Blob> {
  return toPng((await redraw(blob, false)).ctx)
}

async function maskPath(slot: Slot): Promise<Path2D> {
  await loadBundle('masks')
  return new Path2D(/ d="([^"]+)"/.exec(drawing('masks', `${slot}-front`)!)![1])
}

/** Light blue lines on a clear canvas: the avatar, and a stronger outline of the slot. */
async function guides(slot: Slot): Promise<CanvasRenderingContext2D> {
  const [outline] = await Promise.all([maskPath(slot), loadBundle('avatar')])
  const colour = `rgb(${GUIDE.join()})`
  const lines = (drawing('avatar', 'body-a-front')! + drawing('avatar', 'head-a-front')!)
    .replace(/<g clip-path[^>]*>.*?<\/g>/g, '')
    .replace(/ (fill|stroke)="[^"]*"/g, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 860" width="${WIDTH}" height="${HEIGHT}"><g fill="none" stroke="${colour}">${lines}</g></svg>`
  const ctx = context()
  ctx.drawImage(await loadImage(new Blob([svg], { type: 'image/svg+xml' })), 0, 0, WIDTH, HEIGHT)
  ctx.scale(WIDTH / 400, HEIGHT / 860)
  ctx.strokeStyle = colour
  ctx.lineWidth = 3
  ctx.setLineDash([9, 6])
  ctx.stroke(outline)
  return ctx
}

/** The outline to draw on: a PNG for body shape a, from the front. */
export async function makeTemplate(slot: Slot): Promise<Blob> {
  const lines = await guides(slot)
  const ctx = context()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.drawImage(lines.canvas, 0, 0)
  return toPng(ctx)
}

/** Where the template has lines, with some room for blur. */
async function guideArea(slot: Slot): Promise<Uint8Array> {
  const { data } = read(await guides(slot))
  const near = new Uint8Array(WIDTH * HEIGHT)
  const ROOM = 6
  for (let p = 0; p < near.length; p++) {
    if (data[p * 4 + 3] === 0) continue
    const [px, py] = [p % WIDTH, Math.floor(p / WIDTH)]
    for (let y = Math.max(0, py - ROOM); y <= Math.min(HEIGHT - 1, py + ROOM); y++)
      near.fill(1, y * WIDTH + Math.max(0, px - ROOM), y * WIDTH + Math.min(WIDTH, px + ROOM + 1))
  }
  return near
}

async function maskPixels(slot: Slot): Promise<Uint8Array> {
  const ctx = context()
  ctx.scale(WIDTH / 400, HEIGHT / 860)
  ctx.fill(await maskPath(slot), 'evenodd')
  const { data } = read(ctx)
  const mask = Uint8Array.from({ length: WIDTH * HEIGHT }, (_, p) => data[p * 4 + 3]!)
  bridge(mask, WIDTH)
  return mask
}

/** Check, clean and trim a file the teen chose. The original is never kept. */
export async function cleanDrawing(file: Blob, slot: Slot): Promise<{ image: Blob; colour: string }> {
  if (file.size > MAX_FILE) throw new DrawingError('size')
  const type = imageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
  if (!type) throw new DrawingError('type')

  const { ctx, sameShape } = await redraw(new Blob([file], { type }), true)
  const image = read(ctx)
  clearPaper(image, sameShape ? await guideArea(slot) : undefined)
  trim(image, await maskPixels(slot))
  dust(image)
  if (coverage(image) < 0.0005) throw new DrawingError('empty')
  return { image: await pixelsToPng(image), colour: mainColour(image) }
}
