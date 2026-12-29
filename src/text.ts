import { useSyncExternalStore } from 'react'
import { LANGUAGES, type Language, type Name } from './domain/types.ts'
import { de } from './text/de.ts'
import { en } from './text/en.ts'

/**
 * All interface text, in the chosen language. Names of items, colours and
 * backgrounds are in catalogue/catalogue.json. To add a language, add it to
 * LANGUAGES and translate both.
 */

export type Text = typeof de

const TEXTS: Record<Language, Text> = { de, en }
/** Other apps can share this browser storage, so the name must stay unique. */
const KEY = 'styleomatic-language'

const isLanguage = (v: unknown): v is Language => LANGUAGES.includes(v as Language)

/** The first language of the device that the app speaks. German if there is none, because the app is made for Germany. */
export const pickLanguage = (wanted: readonly string[]): Language =>
  wanted.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'de'

export let language: Language = 'de'
/** Read it while rendering, never at the top of a file: it changes with the language. */
export let text: Text = de

/** The name of something in the catalogue. */
export const nameOf = ({ name }: { name: Name }) => name[language]

const listeners = new Set<() => void>()

function use(next: Language) {
  language = next
  text = TEXTS[next]
  document.documentElement.lang = next
  for (const notify of listeners) notify()
}

/** Kept outside the database, because text is needed before that is open. */
export function startLanguage() {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    // Storage is switched off. The language of the device is used.
  }
  use(isLanguage(saved) ? saved : pickLanguage(navigator.languages))
}

export function setLanguage(next: Language) {
  use(next)
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // Then the choice lasts until the app is closed.
  }
}

/** Forget the choice. The language on the screen stays until the next start. */
export function forgetLanguage() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored.
  }
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

/** Used once, at the top of the app, so everything is drawn again in the new language. */
export const useLanguage = () => useSyncExternalStore(subscribe, () => language)
