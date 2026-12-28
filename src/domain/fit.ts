import type { Shape } from './types.ts'

/**
 * Fits a drawing made for body shape a to the other shapes. This is the same
 * maths as illustrations/draw.py, and a unit test compares the two.
 */

const HEIGHTS = [100, 150, 185, 215, 270, 330, 400, 470, 600, 700, 760, 800]
const FLOOR = 824

interface Body {
  /** Width factor at each of HEIGHTS. */
  w: number[]
  arm: number
  torso: number
  leg: number
}

const BODIES: Record<Shape, Body> = {
  a: { w: Array(12).fill(1), arm: 1, torso: 1, leg: 1 },
  b: { w: [0.98, 0.97, 0.93, 0.93, 0.9, 0.9, 0.89, 0.87, 0.88, 0.92, 0.96, 1], arm: 0.88, torso: 1.04, leg: 1.07 },
  c: { w: [1.01, 1.04, 1.18, 1.2, 1.2, 1.16, 1.04, 1.06, 1.08, 1.08, 1.04, 1], arm: 1.22, torso: 1.03, leg: 1.02 },
  d: { w: [1.01, 1.03, 1.02, 1.02, 1.05, 1.12, 1.26, 1.27, 1.2, 1.12, 1.05, 1], arm: 1.08, torso: 0.98, leg: 0.98 },
  e: { w: [1.03, 1.1, 1.16, 1.2, 1.36, 1.52, 1.46, 1.42, 1.32, 1.2, 1.08, 1], arm: 1.32, torso: 1, leg: 0.97 },
  f: { w: [1, 1, 0.95, 0.95, 0.97, 1, 1, 1, 1, 1, 1, 1], arm: 0.96, torso: 0.88, leg: 0.84 },
}

/** Smooth steps between the given points. */
function interpolate(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]!) return ys[0]!
  for (let i = 1; i < xs.length; i++) {
    if (x > xs[i]!) continue
    const k = (1 - Math.cos((Math.PI * (x - xs[i - 1]!)) / (xs[i]! - xs[i - 1]!))) / 2
    return ys[i - 1]! + (ys[i]! - ys[i - 1]!) * k
  }
  return ys.at(-1)!
}

const height = (y: number, s: Body) =>
  Math.min(y, 185) +
  Math.max(0, Math.min(y, 400) - 185) * s.torso +
  Math.max(0, Math.min(y, 760) - 400) * s.leg +
  Math.max(0, y - 760)

/** How widths change at one height: the gap between the legs stays, then the body, then the arms. */
function row(y: number, s: Body) {
  return {
    gap: interpolate([410, 480, 600, 760], [0, 4, 8, 12], y),
    armAt: interpolate([150, 200, 300, 380, 440, 480], [200, 50, 50, 54, 64, 200], y),
    w: interpolate(HEIGHTS, s.w, y),
  }
}

export type Point = [number, number]

/** Where a point drawn for shape a goes on another shape. */
export function fitPoint(shape: Shape, x: number, y: number): Point {
  const s = BODIES[shape]
  const m = Math.abs(x - 200)
  const { gap, armAt, w } = row(y, s)
  const n = m <= gap ? m : gap + (Math.min(m, armAt) - gap) * w + Math.max(0, m - armAt) * s.arm
  return [200 + Math.sign(x - 200) * n, height(y, s) + FLOOR - height(FLOOR, s)]
}

/** The height on shape a that ends up at this height. */
export function unfitY(shape: Shape, y: number): number {
  const s = BODIES[shape]
  const h = y - FLOOR + height(FLOOR, s)
  const waist = height(400, s)
  const ankle = height(760, s)
  if (h <= 185) return h
  if (h <= waist) return 185 + (h - 185) / s.torso
  if (h <= ankle) return 400 + (h - waist) / s.leg
  return 760 + h - ankle
}

/** For one height on shape a: turns a fitted x back into the x that was drawn. */
export function unfitX(shape: Shape, sourceY: number): (x: number) => number {
  const s = BODIES[shape]
  const { gap, armAt, w } = row(sourceY, s)
  const arm = gap + (armAt - gap) * w
  return (x) => {
    const n = Math.abs(x - 200)
    const m = n <= gap ? n : n <= arm ? gap + (n - gap) / w : armAt + (n - arm) / s.arm
    return 200 + Math.sign(x - 200) * m
  }
}
