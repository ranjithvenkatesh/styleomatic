import type { AccountProblem } from '../../accounts/protocol.ts'
import type { SyncState } from '../sync.ts'
import type { BackupProblem } from '../backup/backup.ts'
import type { FeedbackProblem } from '../../feedback/check.ts'
import type { StyleNote } from '../domain/note.ts'
import type { Family, Name, Occasion, Season, Slot } from '../domain/types.ts'
import type { DrawingProblem } from '../own/canvas.ts'

/** The German text. en.ts must have the same entries, which the type check makes sure of. */

const list = (items: Name[]) => {
  const names = items.map((n) => n.de)
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`
}

const day = (at: Date) => at.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })

const counted = (looks: number, drawings: number) =>
  `${looks} ${looks === 1 ? 'Look' : 'Looks'} und ${drawings} ${drawings === 1 ? 'Zeichnung' : 'Zeichnungen'}`

const families: Record<Family, string> = {
  red: 'Rot', orange: 'Orange', yellow: 'Gelb', green: 'Grün', blue: 'Blau', purple: 'Lila',
  pink: 'Rosa', brown: 'Braun', beige: 'Beige', white: 'Weiß', grey: 'Grau', black: 'Schwarz',
}

const seasons: Record<Season, string> = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' }

export const de = {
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
    restore: 'Ich habe schon eine Sicherung',
    label: (view: 'front' | 'back'): string => (view === 'front' ? 'Dein Avatar von vorn' : 'Dein Avatar von hinten'),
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
    wearLabel: (name: string) => `Diesen nehmen: „${name}“`,
  },

  drawings: {
    own: 'Selbst zeichnen',
    title: (slot: string) => `Eigene Zeichnung: ${slot}`,
    stepTemplate: '1. Lade die Vorlage herunter und male in deiner Zeichen-App darauf. Bleib innerhalb der gestrichelten Linie.',
    template: 'Vorlage herunterladen',
    templateFile: (slot: string) => `Styleomatic-Vorlage-${slot.replace(/[^\p{L}]+/gu, '-')}.png`,
    stepPick: '2. Speichere dein Bild als PNG oder JPEG und wähle es hier aus. Weiß am Rand wird durchsichtig.',
    pick: 'Bild auswählen',
    pickOther: 'Anderes Bild auswählen',
    working: 'Einen Moment …',
    private: 'Deine Zeichnung bleibt auf diesem Gerät. Niemand sonst sieht sie.',
    privateAccount: 'Deine Zeichnung wird auch in deinem Konto gespeichert. Niemand sonst sieht sie in der App.',
    preview: 'So sieht deine Zeichnung aus',
    defaultName: 'Meine Zeichnung',
    fromBehind: 'Auch von hinten zu sehen',
    add: 'Anziehen',
    added: (name: string) => `„${name}“ ist gespeichert.`,
    rename: 'Zeichnung umbenennen',
    removeDetail: 'In gespeicherten Looks bleibt der Platz dann leer.',
    saveFailed: 'Die Zeichnung konnte nicht gespeichert werden.',
    problems: {
      type: 'Diese Datei geht hier nicht. Nimm ein Bild als PNG, JPEG oder WebP.',
      size: 'Dieses Bild ist zu groß. Es darf höchstens 10 MB haben.',
      broken: 'Dieses Bild lässt sich nicht öffnen. Speichere es noch einmal und versuche es wieder.',
      empty: 'Innerhalb der gestrichelten Linie ist nichts zu sehen. Male auf der Vorlage und lass das Bild gleich groß.',
    } satisfies Record<DrawingProblem, string>,
  },

  install: {
    title: 'Erst die App installieren?',
    why: 'Auf dem Startbildschirm ist Styleomatic schneller da, geht auch ohne Internet und deine Looks bleiben sicherer erhalten.',
    now: 'App installieren',
    android: 'Android (Chrome)',
    androidSteps: ['Tippe oben rechts auf die drei Punkte.', 'Tippe auf „Zum Startbildschirm hinzufügen“ oder „App installieren“.'],
    iphone: 'iPhone (Safari)',
    iphoneSteps: [
      'Tippe auf das Teilen-Symbol, das Quadrat mit dem Pfeil. Auf manchen iPhones findest du es hinter den drei Punkten.',
      'Tippe auf „Zum Home-Bildschirm“.',
      'Öffne Styleomatic über das neue Symbol.',
    ],
    iphoneEmpty:
      'Die installierte App fängt auf dem iPhone leer an. Installiere sie am besten, bevor du Looks speicherst. Schon gespeicherte Looks nimmst du mit einer Sicherung mit.',
    later: 'Später, erst speichern',
  },

  update: {
    title: 'Neue Version',
    message: 'Es gibt eine neue Version. Dein Look bleibt erhalten.',
    action: 'Jetzt aktualisieren',
  },

  settings: {
    title: 'Einstellungen',
    backup: 'Sicherung',
    backupWhy: 'Eine Datei mit deinen Looks, Zeichnungen und deinem Avatar. Damit nimmst du alles auf ein neues Handy mit.',
    backupFile: (at: Date) => `Styleomatic-Sicherung-${at.toISOString().slice(0, 10)}.zip`,
    lastBackup: (at: Date) => `Letzte Sicherung: ${day(at)}`,
    noBackup: 'Noch keine Sicherung.',
    export: 'Sicherung herunterladen',
    import: 'Sicherung laden',
    importAsk: 'Alles durch die Sicherung ersetzen?',
    importDetail: (at: Date, looks: number, drawings: number) =>
      `Die Sicherung ist vom ${day(at)} und enthält ${counted(looks, drawings)}. Was jetzt in der App ist, wird gelöscht.`,
    importAction: 'Ersetzen',
    imported: 'Deine Sicherung ist geladen.',
    importFailed: 'Das hat nicht geklappt. Es wurde nichts geändert.',
    remind: 'Magst du deine Looks mal wieder sichern? Dann sind sie auch nach einem Handywechsel noch da.',
    remindGo: 'Zur Sicherung',
    remindLater: 'Später',
    install: 'App installieren',
    installWhy: 'So startest du Styleomatic vom Startbildschirm, auch ohne Internet.',
    installHow: 'So geht es',
    data: 'Deine Daten',
    dataWhere: (looks: number, drawings: number) => `Alles liegt nur auf diesem Gerät: ${counted(looks, drawings)}.`,
    deleteAll: 'Alles löschen',
    deleteAsk: 'Wirklich alles löschen?',
    deleteDetail: 'Looks, Zeichnungen und dein Avatar werden gelöscht. Das lässt sich nicht rückgängig machen.',
    deleteAction: 'Ja, alles löschen',
    deleted: 'Alles ist gelöscht.',
    deleteFailed: 'Das Löschen hat nicht geklappt. Schließe andere Fenster von Styleomatic und versuche es noch einmal.',
    language: 'Sprache',
    problems: {
      broken: 'Diese Sicherung ist beschädigt. Es wurde nichts geändert.',
      foreign: 'Das ist keine Sicherung von Styleomatic. Es wurde nichts geändert.',
      newer: 'Diese Sicherung stammt aus einer neueren Version. Aktualisiere erst die App. Es wurde nichts geändert.',
      size: 'Diese Datei ist zu groß. Es wurde nichts geändert.',
    } satisfies Record<BackupProblem, string>,
  },

  account: {
    title: 'Konto',
    why: 'Mit einem Konto hast du deine Looks, Zeichnungen und deinen Avatar auf all deinen Geräten. Die App geht auch ohne.',
    register: 'Konto anlegen',
    signIn: 'Anmelden',
    have: 'Ich habe schon ein Konto',
    parents: 'Bist du unter 16? Dann brauchst du die Zustimmung eines Elternteils, um ein Konto anzulegen.',
    email: 'E-Mail',
    emailHint: 'Dorthin schicken wir dir einen Link. Damit wählst du dein Passwort.',
    forgotHint: 'Dorthin schicken wir dir einen Link. Damit wählst du ein neues Passwort.',
    stored: 'Mit dem Konto werden deine E-Mail-Adresse, Looks, Zeichnungen und dein Avatar auf unserem Server gespeichert.',
    password: 'Passwort',
    passwordHint: (min: number) => `Mindestens ${min} Zeichen.`,
    forgot: 'Passwort vergessen?',
    newPassword: 'Neues Passwort',
    savePassword: 'Passwort speichern',
    sendLink: 'Link schicken',
    working: 'Einen Moment …',
    sentTitle: 'Schau in deine E-Mails',
    sent: (email: string) => `Eine E-Mail mit einem Link ist unterwegs an ${email}. Öffne ihn und wähle ein Passwort. Danach kannst du dich hier anmelden.`,
    sentHint: 'Nach ein paar Minuten ist nichts da? Schau auch im Spam nach. Nur der neueste Link funktioniert.',
    otherAccount: (email: string) => `Auf diesem Gerät ist ${email} angemeldet. Melde dieses Konto erst ab und öffne den Link dann noch einmal.`,
    toApp: 'Zur App',
    welcome: 'Du bist angemeldet. Deine Looks werden jetzt im Konto gespeichert.',
    signedInAs: (email: string) => `Angemeldet als ${email}`,
    states: {
      saving: 'Wird im Konto gespeichert …',
      saved: 'Alles ist im Konto gespeichert.',
      waiting: 'Noch nicht alles ist im Konto. Das wird nachgeholt, sobald du Internet hast.',
      full: 'Dein Konto ist voll. Lösche Zeichnungen, die du nicht mehr brauchst.',
    } satisfies Record<SyncState, string>,
    ended: 'Du bist nicht mehr angemeldet. Melde dich wieder an, damit deine Looks im Konto gespeichert werden.',
    signOut: 'Abmelden',
    signOutAsk: 'Abmelden?',
    signOutDetail: 'Deine Looks bleiben im Konto und verschwinden von diesem Gerät.',
    signOutLoses: 'Alles verschwindet von diesem Gerät. Was noch nicht im Konto ist, geht verloren.',
    signedOut: 'Du bist abgemeldet.',
    signOutFailed: 'Das Abmelden hat nicht geklappt, weil noch nicht alles im Konto ist. Prüfe deine Internetverbindung.',
    dataWhere: (looks: number, drawings: number) => `Alles liegt auf diesem Gerät und in deinem Konto: ${counted(looks, drawings)}.`,
    deleteDetail:
      'Dein Konto und alles darin wird gelöscht, auf diesem Gerät und auf dem Server. Das lässt sich nicht rückgängig machen.',
    deleteFailed: 'Das Löschen hat nicht geklappt. Prüfe deine Internetverbindung und versuche es noch einmal.',
    signInFirst: 'Melde dich erst wieder an. Dann kannst du dein Konto löschen.',
    problems: {
      email: 'Diese E-Mail-Adresse stimmt nicht ganz. Schau noch einmal nach.',
      password: 'Dein Passwort braucht mindestens 10 Zeichen.',
      wrong: 'E-Mail-Adresse oder Passwort stimmt nicht.',
      link: 'Dieser Link wurde schon benutzt oder ist abgelaufen. Lass dir einen neuen schicken.',
      busy: 'Das waren gerade zu viele Versuche. Versuche es später noch einmal.',
      full: 'Dein Konto ist voll.',
      signedOut: 'Melde dich noch einmal an.',
      failed: 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuche es später noch einmal.',
    } satisfies Record<AccountProblem, string>,
  },

  feedback: {
    title: 'Feedback',
    why: 'Fehlt dir etwas oder klappt etwas nicht? Schreib es uns.',
    open: 'Feedback geben',
    public: 'Deine Nachricht kann jeder im Internet auf GitHub lesen. Schreib nichts Privates hinein, auch nicht über andere.',
    name: 'Name',
    nameHint: 'Dein Vorname oder ein Spitzname reicht.',
    email: 'E-Mail',
    emailHint: 'Dorthin schicken wir dir den Link zu deinem Feedback. Name und E-Mail werden nicht veröffentlicht.',
    message: 'Deine Nachricht',
    send: 'Abschicken',
    sending: 'Wird gesendet …',
    thanks: 'Danke für dein Feedback!',
    emailed: (email: string) => `Wir haben den Link an ${email} geschickt.`,
    notEmailed: 'Dein Feedback ist angekommen, aber die E-Mail ließ sich nicht verschicken. Merk dir am besten den Link.',
    link: (n: number) => `Dein Feedback ansehen (Nr. ${n})`,
    problems: {
      name: 'Bitte nimm für den Namen nur Buchstaben und Zahlen.',
      email: 'Diese E-Mail-Adresse stimmt nicht ganz. Schau noch einmal nach.',
      message: 'Schreib bitte eine Nachricht mit höchstens 2000 Zeichen.',
      contact: 'In deiner Nachricht steht eine E-Mail-Adresse oder Telefonnummer. Nimm sie heraus, denn die Nachricht ist öffentlich.',
      busy: 'Gerade kommt sehr viel Feedback an. Versuche es später noch einmal.',
      failed: 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuche es später noch einmal.',
    } satisfies Record<FeedbackProblem, string>,
  },

  note(note: StyleNote): string {
    switch (note.kind) {
      case 'echo':
        return `${families[note.family]} taucht mehrmals auf: ${list(note.items)}. Das hält den Look zusammen.`
      case 'accent':
        return `Ruhige Farben und ein Akzent in ${families[note.family]}: So fällt dieses Teil besonders auf (${note.item.de}).`
      case 'calm':
        return 'Alle Farben sind ruhig. So lassen sich die Teile leicht mit anderen mischen.'
      case 'layers':
        return `Zwei Lagen: ${list(note.items)}. Offen getragen sieht man beide.`
      case 'season':
        return `Alle Teile passen zur selben Jahreszeit: ${seasons[note.season]}.`
    }
  },
}
