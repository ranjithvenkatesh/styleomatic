import { describe, expect, it } from 'vitest'
import { pickLanguage } from '../../src/text.ts'
import { de } from '../../src/text/de.ts'
import { en } from '../../src/text/en.ts'

describe('the first language', () => {
  it.each([
    [['en-GB', 'de'], 'en'],
    [['de-AT', 'en'], 'de'],
    [['tr-TR', 'EN-us', 'de'], 'en'],
    [['fr', 'es'], 'de'],
    [[], 'de'],
  ])('for %j is %s', (wanted, language) => expect(pickLanguage(wanted)).toBe(language))
})

/** Every text with its place, such as "looks.title". Texts with gaps are filled in. */
function texts(from: object, at = ''): [string, string][] {
  return Object.entries(from).flatMap(([key, value]): [string, string][] => {
    const here = at + key
    if (here === 'note') return []
    if (typeof value === 'string') return [[here, value]]
    if (typeof value === 'function') return [[here, /last|import|backupFile/.test(key) ? value(new Date(0), 1, 2) : key === 'dataWhere' ? value(1, 2) : value('x')]]
    return texts(value, `${here}.`)
  })
}

describe('the texts', () => {
  const [german, english] = [texts(de), texts(en)]

  it('are all there in both languages', () => {
    expect(english.map(([at]) => at)).toEqual(german.map(([at]) => at))
    for (const [at, words] of [...german, ...english]) expect(words.trim(), at).not.toBe('')
  })

  it('left no German in the English', () => {
    for (const [at, words] of english) expect(words, at).not.toMatch(/[äöüß„]|\b(und|der|die|das|dein|nicht|ist|ein|eine|mit)\b/i)
  })
})
