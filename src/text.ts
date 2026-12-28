import type { StyleNote } from './domain/note.ts'
import type { Family, Occasion, Season, Slot } from './domain/types.ts'

/**
 * All interface text. Item, colour and background names are in
 * catalogue/catalogue.json. To add a language, translate both.
 */

const list = (names: string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`)

const families: Record<Family, string> = {
  red: 'Rot', orange: 'Orange', yellow: 'Gelb', green: 'Grün', blue: 'Blau', purple: 'Lila',
  pink: 'Rosa', brown: 'Braun', beige: 'Beige', white: 'Weiß', grey: 'Grau', black: 'Schwarz',
}

const seasons: Record<Season, string> = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' }

export const text = {
  appName: 'Styleomatic',
  loading: 'Einen Moment …',
  loadFailed: 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuche es noch einmal.',
  tryAgain: 'Noch einmal versuchen',
  storageFailed: 'Dein Browser lässt gerade kein Speichern zu. Du kannst weiter stylen, aber Looks bleiben nicht erhalten.',
  saveFailed: 'Der Look konnte nicht gespeichert werden.',
  cancel: 'Abbrechen',
  close: 'Schließen',
  back: 'Zurück',

  slots: {
    hair: 'Haare', shawl: 'Schal', accessories: 'Accessoires', top: 'Oberteil',
    bottoms: 'Hose & Rock', socks: 'Socken', shoes: 'Schuhe',
  } satisfies Record<Slot, string>,
  families,
  seasons,
  occasions: { school: 'Schule', party: 'Party', family: 'Familie', leisure: 'Freizeit' } satisfies Record<Occasion, string>,

  avatar: {
    title: 'Dein Avatar',
    intro: 'Such dir aus, was zu dir passt. Du kannst es jederzeit ändern.',
    shape: 'Figur',
    skin: 'Hautton',
    face: 'Gesicht',
    done: 'Weiter',
    change: 'Avatar ändern',
    label: (view: 'front' | 'back') => (view === 'front' ? 'Dein Avatar von vorn' : 'Dein Avatar von hinten'),
  },

  start: {
    title: 'Look starten',
    blank: 'Leer anfangen',
    blankHint: 'Nur dein Avatar',
    shuffled: 'Überrasch mich',
    shuffledHint: 'Ein gemischter Look',
    resume: 'Weiterstylen',
    resumeHint: 'Dein letzter Stand',
    ready: 'Fertige Looks',
    saved: 'Meine Looks',
  },

  editor: {
    title: 'Mixen',
    newLook: 'Neuer Look',
    undo: 'Rückgängig',
    redo: 'Wiederholen',
    shuffle: 'Mischen',
    turn: 'Umdrehen',
    checkOut: 'Look ansehen',
    slots: 'Bereiche',
    items: (slot: string) => `${slot}: Auswahl`,
    colours: (item: string) => `Farbe: ${item}`,
    none: 'Ohne',
    lock: (slot: string) => `${slot} festhalten`,
    locked: (slot: string) => `${slot} ist festgehalten`,
    lockShort: 'Festhalten',
    lockedShort: 'Festgehalten',
    full: 'Mehr als vier Accessoires gehen nicht. Nimm erst eins ab.',
    hairHidden: 'Deine Haare sind gerade bedeckt.',
    swipeHint: 'Wische über den Avatar oder tippe auf ein Teil.',
  },

  filter: {
    open: 'Filter',
    active: 'Filter an',
    colour: 'Farbe',
    season: 'Jahreszeit',
    occasion: 'Anlass',
    all: 'Alle',
    clear: 'Filter löschen',
    empty: 'Dazu gibt es hier nichts.',
  },

  preview: {
    title: 'Dein Look',
    edit: 'Weiter mixen',
    turn: 'Umdrehen',
    backgrounds: 'Hintergrund',
    plain: 'Schlicht',
    noteShow: 'Stilnotiz zeigen',
    noteHide: 'Stilnotiz ausblenden',
  },

  save: {
    action: 'Speichern',
    title: 'Look speichern',
    name: 'Name',
    defaultName: (n: number) => `Look ${n}`,
    occasion: 'Anlass',
    update: 'Änderungen speichern',
    asNew: 'Als neuen Look speichern',
    done: (name: string) => `„${name}“ ist gespeichert.`,
  },

  looks: {
    title: 'Meine Looks',
    empty: 'Hier landen deine gespeicherten Looks.',
    open: 'Öffnen',
    rename: 'Umbenennen',
    copy: 'Kopieren',
    copyName: (name: string) => `${name} (Kopie)`,
    remove: 'Löschen',
    removeAsk: (name: string) => `„${name}“ wirklich löschen?`,
    more: (name: string) => `Look „${name}“`,
    pick: (name: string) => `„${name}“ vergleichen`,
    pickShort: 'Vergleichen',
    compareHint: 'Wähle zwei Looks zum Vergleichen.',
    compare: 'Zwei Looks vergleichen',
  },

  compare: {
    title: 'Vergleichen',
    turn: 'Beide umdrehen',
    wear: 'Diesen nehmen',
    wearLabel: (name: string) => `„${name}“ nehmen`,
  },

  note(note: StyleNote): string {
    switch (note.kind) {
      case 'echo':
        return `${families[note.family]} taucht mehrmals auf: ${list(note.items)}. Das hält den Look zusammen.`
      case 'accent':
        return `Ruhige Farben und ein Akzent in ${families[note.family]}: So fällt dieses Teil besonders auf (${note.item}).`
      case 'calm':
        return 'Alle Farben sind ruhig. So lassen sich die Teile leicht mit anderen mischen.'
      case 'layers':
        return `Zwei Lagen: ${list(note.items)}. Offen getragen sieht man beide.`
      case 'season':
        return `Alle Teile passen zur selben Jahreszeit: ${seasons[note.season]}.`
    }
  },
}
