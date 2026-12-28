import { describe, expect, it } from 'vitest'
import { SHAPES } from '../../src/domain/types.ts'
import { imageType } from '../../src/own/file-type.ts'
import { backOf, bridge, clearPaper, coverage, dust, familyOf, fitPixels, GUIDE, mainColour, trim, type Pixels } from '../../src/own/pixels.ts'

type Rgb = readonly [number, number, number]
const WHITE: Rgb = [255, 255, 255]
const RED: Rgb = [200, 30, 30]

function sheet(width: number, height: number, colourAt: (x: number, y: number) => Rgb): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...colourAt(x, y), 255], (y * width + x) * 4)
  return { width, height, data }
}
const at = (p: Pixels, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)]
const inside = (x: number, y: number, from: number, to: number) => x >= from && x < to && y >= from && y < to

describe('cleaning a drawing', () => {
  it('clears white from the edges but keeps white inside an outline', () => {
    const p = sheet(40, 40, (x, y) => (inside(x, y, 10, 30) && !inside(x, y, 14, 26) ? RED : WHITE))
    clearPaper(p)
    expect(at(p, 2, 2)[3]).toBe(0)
    expect(at(p, 10, 10)).toEqual([...RED, 255])
    expect(at(p, 20, 20)).toEqual([255, 255, 255, 255])
  })

  it('clears template lines around the drawing and whitens them inside it', () => {
    const guides = new Uint8Array(60 * 60)
    const p = sheet(60, 60, (x, y) => {
      if (x === 5 || x === 30) {
        guides[y * 60 + x] = 1
        if (!inside(x, y, 10, 14) && (x === 5 || inside(x, y, 14, 46))) return GUIDE
      }
      return inside(x, y, 10, 50) && !inside(x, y, 14, 46) ? RED : WHITE
    })
    clearPaper(p, guides)
    expect(at(p, 5, 30)[3]).toBe(0)
    expect(at(p, 30, 30)).toEqual([255, 255, 255, 255])
  })

  it('keeps light blue that a teen painted where the template has no line', () => {
    const p = sheet(30, 30, (x, y) => (inside(x, y, 10, 20) ? GUIDE : WHITE))
    clearPaper(p, new Uint8Array(900))
    expect(at(p, 15, 15)).toEqual([...GUIDE, 255])
  })

  it('removes specks but keeps small details', () => {
    const p = sheet(60, 60, (x, y) => ((x === 5 && y < 9) || inside(x, y, 20, 30) ? RED : WHITE))
    clearPaper(p)
    dust(p)
    expect(at(p, 5, 5)[3]).toBe(0)
    expect(at(p, 25, 25)).toEqual([...RED, 255])
  })

  it('cuts away everything outside the mask', () => {
    const p = sheet(10, 10, () => RED)
    trim(p, Uint8Array.from({ length: 100 }, (_, i) => (i % 10 < 5 ? 255 : 0)))
    expect(at(p, 4, 4)[3]).toBe(255)
    expect(at(p, 5, 4)[3]).toBe(0)
    expect(coverage(p)).toBeCloseTo(0.5)
  })

  it('closes narrow gaps in a mask and leaves wide ones', () => {
    const mask = Uint8Array.from('1100011000000011', (c) => Number(c) * 255)
    bridge(mask, 16, 4)
    expect([...mask].map((v) => v / 255).join('')).toBe('1111111000000011')
  })

  it('finds the main colour, not the outline', () => {
    expect(mainColour(sheet(20, 20, (x) => (x < 11 ? [10, 10, 10] : RED)))).toBe('#c81e1e')
    expect(mainColour(sheet(20, 20, () => [10, 10, 10]))).toBe('#0a0a0a')
  })

  it.each([
    ['#c81e1e', 'red'], ['#f08a24', 'orange'], ['#f5d13b', 'yellow'], ['#3f8f4f', 'green'], ['#2f5fa8', 'blue'], ['#7a4fb5', 'purple'],
    ['#e85fa5', 'pink'], ['#6b4326', 'brown'], ['#e3d0ae', 'beige'], ['#fcfcfc', 'white'], ['#8a8a8a', 'grey'], ['#111114', 'black'],
  ])('sorts %s under %s', (hex, family) => expect(familyOf(hex)).toBe(family))
})

describe('fitting a drawing', () => {
  // A quarter of the real size, so it stays quick.
  const shirt = sheet(200, 430, (x, y) => (x >= 65 && x < 135 && y >= 105 && y < 190 ? RED : WHITE))
  clearPaper(shirt)
  const widthAt = (p: Pixels, y: number) => Array.from({ length: p.width }, (_, x) => at(p, x, y)[3]!).filter((a) => a > 127).length

  it('changes nothing for shape a, and makes wide shapes wider', () => {
    expect(widthAt(fitPixels(shirt, 'a'), 165)).toBe(widthAt(shirt, 165))
    expect(widthAt(fitPixels(shirt, 'e'), 165)).toBeGreaterThan(widthAt(shirt, 165) * 1.2)
    expect(widthAt(fitPixels(shirt, 'b'), 165)).toBeLessThan(widthAt(shirt, 165))
  })

  it.each(SHAPES)('keeps its colour on shape %s', (shape) => expect(at(fitPixels(shirt, shape), 100, 150)).toEqual([...RED, 255]))

  it('makes a plain, mirrored back view', () => {
    const p = sheet(40, 40, (x, y) => (inside(x, y, 6, 20) ? (x < 12 ? RED : [20, 90, 200]) : WHITE))
    clearPaper(p)
    const back = backOf(p, '#1450c8', false)
    expect(at(back, 26, 13)).toEqual([20, 80, 200, 255])
    expect(at(back, 13, 13)[3]).toBe(0)
  })

  it('closes the space for the face behind hair', () => {
    const p = sheet(60, 60, (x, y) => (inside(x, y, 10, 50) && !inside(x, y, 20, 40) ? RED : WHITE))
    for (let y = 20; y < 40; y++) for (let x = 20; x < 40; x++) p.data[(y * 60 + x) * 4 + 3] = 0
    expect(at(backOf(p, '#c81e1e', true), 30, 30)[3]).toBe(255)
    expect(at(backOf(p, '#c81e1e', false), 30, 30)[3]).toBe(0)
  })
})

describe('file types', () => {
  it('goes by the contents, not by the name', () => {
    expect(imageType(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
    expect(imageType(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(imageType(new TextEncoder().encode('RIFF1234WEBPVP8 '))).toBe('image/webp')
    for (const other of ['<svg xmlns=', 'GIF89a', '', 'RIFF1234WAVE']) expect(imageType(new TextEncoder().encode(other))).toBeUndefined()
  })
})
