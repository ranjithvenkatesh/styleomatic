import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fitPoint, unfitX, unfitY, type Point } from '../../src/domain/fit.ts'
import { SHAPES, VIEWS, type Shape } from '../../src/domain/types.ts'
import { catalogue, ROOT } from './helpers.ts'

/** Fit an SVG path made of M, L, Q and Z, splitting long edges so they bend with the body. */
function fitPath(shape: Shape, d: string): string {
  const out: string[] = []
  let cur: Point = [0, 0]
  let start: Point = [0, 0]
  const text = (...points: Point[]) => points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' ')
  for (const [, command, args] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const v = (args!.match(/-?[\d.]+/g) ?? []).map(Number)
    if (command === 'M') {
      cur = start = [v[0]!, v[1]!]
      out.push('M' + text(fitPoint(shape, ...cur)))
    } else if (command === 'Z') {
      out.push('Z')
      cur = start
    } else {
      const size = command === 'L' ? 2 : 4
      for (let i = 0; i < v.length; i += size) {
        const end: Point = [v[i + size - 2]!, v[i + size - 1]!]
        const control: Point = command === 'L' ? [(cur[0] + end[0]) / 2, (cur[1] + end[1]) / 2] : [v[i]!, v[i + 1]!]
        const from = cur
        const at = (t: number): Point => {
          const k = (j: 0 | 1) => (1 - t) ** 2 * from[j] + 2 * t * (1 - t) * control[j] + t * t * end[j]
          return fitPoint(shape, k(0), k(1))
        }
        const parts = Math.max(1, Math.min(6, Math.floor(Math.hypot(end[0] - from[0], end[1] - from[1]) / 40) + 1))
        for (let p = 0; p < parts; p++) {
          const [a, m, b] = [at(p / parts), at((p + 0.5) / parts), at((p + 1) / parts)]
          out.push('Q' + text([2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2], b))
        }
        cur = end
      }
    }
  }
  return out.join('')
}


const DRAWINGS = `${ROOT}catalogue/drawings/`
const paths = (item: string, shape: Shape, view: string) =>
  [...readFileSync(`${DRAWINGS}${item}_${shape}_${view}.svg`, 'utf8').matchAll(/ d="([^"]+)"/g)].map((m) => m[1]!)
const numbers = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map(Number)

describe('fitting', () => {
  // Hair and scarves are left out: they follow the body only partly in the Python version.
  const items = catalogue.items.filter((i) => ['top', 'bottoms', 'socks', 'shoes'].includes(i.slot))

  it('has drawings to compare', () => {
    expect(items.length).toBeGreaterThan(20)
    expect(readdirSync(DRAWINGS).length).toBeGreaterThan(700)
  })

  it.each(SHAPES.filter((s) => s !== 'a'))('matches the Python version for shape %s', (shape) => {
    let compared = 0
    let worst = 0
    for (const item of items)
      for (const view of VIEWS) {
        const expected = paths(item.id, shape, view)
        paths(item.id, 'a', view).forEach((d, i) => {
          const [mine, theirs] = [numbers(fitPath(shape, d)), numbers(expected[i]!)]
          expect(mine.length, `${item.id} ${view} path ${i}`).toBe(theirs.length)
          mine.forEach((v, k) => (worst = Math.max(worst, Math.abs(v - theirs[k]!))))
          compared++
        })
      }
    expect(compared).toBeGreaterThan(200)
    // The committed drawings are rounded to 0.1.
    expect(worst).toBeLessThan(0.35)
  })

  it.each(SHAPES)('can be undone for shape %s', (shape) => {
    for (let y = 20; y < 850; y += 13)
      for (let x = 20; x < 400; x += 17) {
        const [fx, fy] = fitPoint(shape, x, y)
        const sourceY = unfitY(shape, fy)
        expect(sourceY).toBeCloseTo(y, 6)
        expect(unfitX(shape, sourceY)(fx)).toBeCloseTo(x, 6)
      }
  })
})
