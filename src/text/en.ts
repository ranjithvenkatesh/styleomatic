import type { Family, Name, Season } from '../domain/types.ts'
import type { Text } from '../text.ts'

/** The English text. British spelling, because that is what schools in Germany teach. */

const list = (items: Name[]) => {
  const names = items.map((n) => n.en)
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

const day = (at: Date) => at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const counted = (looks: number, drawings: number) =>
  `${looks} ${looks === 1 ? 'look' : 'looks'} and ${drawings} ${drawings === 1 ? 'drawing' : 'drawings'}`

const families: Record<Family, string> = {
  red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple',
  pink: 'Pink', brown: 'Brown', beige: 'Beige', white: 'White', grey: 'Grey', black: 'Black',
}

const seasons: Record<Season, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' }

export const en: Text = {
  appName: 'Styleomatic',
  loading: 'One moment …',
  loadFailed: 'That did not work. Check your internet connection and try again.',
  tryAgain: 'Try again',
  storageFailed: 'Your browser is not allowing anything to be saved right now. You can keep styling, but your looks will be lost.',
  saveFailed: 'The look could not be saved.',
  cancel: 'Cancel',
  close: 'Close',
  back: 'Back',

  slots: {
    hair: 'Hair', shawl: 'Scarf', accessories: 'Accessories', top: 'Top',
    bottoms: 'Trousers & skirt', socks: 'Socks', shoes: 'Shoes',
  },
  families,
  seasons,
  occasions: { school: 'School', party: 'Party', family: 'Family', leisure: 'Free time' },

  avatar: {
    title: 'Your avatar',
    intro: 'Pick what suits you. You can change it at any time.',
    shape: 'Body shape',
    skin: 'Skin tone',
    face: 'Face',
    done: 'Continue',
    change: 'Change avatar',
    restore: 'I already have a backup',
    label: (view) => (view === 'front' ? 'Your avatar from the front' : 'Your avatar from the back'),
  },

  start: {
    title: 'Start a look',
    blank: 'Start empty',
    blankHint: 'Just your avatar',
    shuffled: 'Surprise me',
    shuffledHint: 'A mixed look',
    resume: 'Keep styling',
    resumeHint: 'Where you left off',
    ready: 'Ready-made looks',
    saved: 'My looks',
  },

  editor: {
    title: 'Mix',
    newLook: 'New look',
    undo: 'Undo',
    redo: 'Redo',
    shuffle: 'Shuffle',
    turn: 'Turn around',
    checkOut: 'View look',
    slots: 'Categories',
    items: (slot) => `${slot}: choices`,
    colours: (item) => `Colour: ${item}`,
    none: 'None',
    lock: (slot) => `Lock ${slot}`,
    locked: (slot) => `${slot} is locked`,
    lockShort: 'Lock',
    lockedShort: 'Locked',
    full: 'You can wear up to four accessories. Take one off first.',
    hairHidden: 'Your hair is covered right now.',
    swipeHint: 'Swipe over the avatar or tap an item.',
  },

  filter: {
    open: 'Filter',
    active: 'Filter on',
    colour: 'Colour',
    season: 'Season',
    occasion: 'Occasion',
    all: 'All',
    clear: 'Clear filter',
    empty: 'Nothing here matches.',
  },

  preview: {
    title: 'Your look',
    edit: 'Keep mixing',
    turn: 'Turn around',
    backgrounds: 'Background',
    plain: 'Plain',
    noteShow: 'Show style note',
    noteHide: 'Hide style note',
  },

  save: {
    action: 'Save',
    title: 'Save look',
    name: 'Name',
    defaultName: (n) => `Look ${n}`,
    occasion: 'Occasion',
    update: 'Save changes',
    asNew: 'Save as a new look',
    done: (name) => `“${name}” is saved.`,
  },

  looks: {
    title: 'My looks',
    empty: 'Your saved looks will appear here.',
    open: 'Open',
    rename: 'Rename',
    copy: 'Copy',
    copyName: (name) => `${name} (copy)`,
    remove: 'Delete',
    removeAsk: (name) => `Really delete “${name}”?`,
    more: (name) => `Look “${name}”`,
    pick: (name) => `Compare “${name}”`,
    pickShort: 'Compare',
    compareHint: 'Choose two looks to compare.',
    compare: 'Compare two looks',
  },

  compare: {
    title: 'Compare',
    turn: 'Turn both around',
    wear: 'Take this one',
    wearLabel: (name) => `Take this one: “${name}”`,
  },

  drawings: {
    own: 'Draw your own',
    title: (slot) => `Your own drawing: ${slot}`,
    stepTemplate: '1. Download the template and draw on it in your drawing app. Stay inside the dashed line.',
    template: 'Download template',
    templateFile: (slot) => `Styleomatic-template-${slot.replace(/[^\p{L}]+/gu, '-')}.png`,
    stepPick: '2. Save your picture as a PNG or JPEG and choose it here. White around the edge becomes transparent.',
    pick: 'Choose picture',
    pickOther: 'Choose another picture',
    working: 'One moment …',
    private: 'Your drawing stays on this device. Nobody else sees it.',
    privateAccount: 'Your drawing is also saved in your account. Nobody else sees it in the app.',
    preview: 'This is what your drawing looks like',
    defaultName: 'My drawing',
    fromBehind: 'Also visible from the back',
    add: 'Put on',
    added: (name) => `“${name}” is saved.`,
    rename: 'Rename drawing',
    removeDetail: 'Saved looks that use it will have an empty spot there.',
    saveFailed: 'The drawing could not be saved.',
    problems: {
      type: 'This file does not work here. Use a PNG, JPEG or WebP picture.',
      size: 'This picture is too big. The limit is 10 MB.',
      broken: 'This picture cannot be opened. Save it once more and try again.',
      empty: 'There is nothing to see inside the dashed line. Draw on the template and keep the picture the same size.',
    },
  },

  install: {
    title: 'Install the app first?',
    why: 'On your home screen, Styleomatic opens faster, works without internet and keeps your looks safer.',
    now: 'Install app',
    android: 'Android (Chrome)',
    androidSteps: ['Tap the three dots at the top right.', 'Tap “Add to Home screen” or “Install app”.'],
    iphone: 'iPhone (Safari)',
    iphoneSteps: [
      'Tap the share icon, the square with the arrow. On some iPhones it is behind the three dots.',
      'Tap “Add to Home Screen”.',
      'Open Styleomatic with the new icon.',
    ],
    iphoneEmpty:
      'On an iPhone, the installed app starts empty. It is best to install it before you save looks. You can bring looks you have already saved with a backup.',
    later: 'Later, save first',
  },

  update: {
    title: 'New version',
    message: 'There is a new version. Your look will be kept.',
    action: 'Update now',
  },

  settings: {
    title: 'Settings',
    backup: 'Backup',
    backupWhy: 'One file with your looks, drawings and avatar. Use it to take everything to a new phone.',
    backupFile: (at) => `Styleomatic-backup-${at.toISOString().slice(0, 10)}.zip`,
    lastBackup: (at) => `Last backup: ${day(at)}`,
    noBackup: 'No backup yet.',
    export: 'Download backup',
    import: 'Load backup',
    importAsk: 'Replace everything with the backup?',
    importDetail: (at, looks, drawings) =>
      `The backup is from ${day(at)} and contains ${counted(looks, drawings)}. Everything in the app now will be deleted.`,
    importAction: 'Replace',
    imported: 'Your backup is loaded.',
    importFailed: 'That did not work. Nothing was changed.',
    remind: 'Would you like to back up your looks again? Then you will still have them after changing phones.',
    remindGo: 'Go to backup',
    remindLater: 'Later',
    install: 'Install app',
    installWhy: 'Then you can open Styleomatic from your home screen, even without internet.',
    installHow: 'Show me how',
    data: 'Your data',
    dataWhere: (looks, drawings) => `Everything is only on this device: ${counted(looks, drawings)}.`,
    deleteAll: 'Delete everything',
    deleteAsk: 'Really delete everything?',
    deleteDetail: 'Your looks, drawings and avatar will be deleted. This cannot be undone.',
    deleteAction: 'Yes, delete everything',
    deleted: 'Everything is deleted.',
    deleteFailed: 'Deleting did not work. Close other Styleomatic windows and try again.',
    language: 'Language',
    problems: {
      broken: 'This backup is damaged. Nothing was changed.',
      foreign: 'This is not a Styleomatic backup. Nothing was changed.',
      newer: 'This backup comes from a newer version. Update the app first. Nothing was changed.',
      size: 'This file is too big. Nothing was changed.',
    },
  },

  account: {
    title: 'Account',
    why: 'With an account you have your looks, drawings and avatar on all your devices. The app also works without one.',
    register: 'Create account',
    signIn: 'Sign in',
    have: 'I already have an account',
    parents: 'Are you under 16? Then you need a parent’s consent to create an account.',
    email: 'Email',
    emailHint: 'We will send you a link there. Use it to choose your password.',
    forgotHint: 'We will send you a link there. Use it to choose a new password.',
    stored: 'With an account, your email address, looks, drawings and avatar are saved on our server.',
    password: 'Password',
    passwordHint: (min) => `At least ${min} characters.`,
    forgot: 'Forgotten your password?',
    newPassword: 'New password',
    savePassword: 'Save password',
    sendLink: 'Send link',
    working: 'One moment …',
    sentTitle: 'Check your email',
    sent: (email) => `An email with a link is on its way to ${email}. Open it and choose a password. Then you can sign in here.`,
    sentHint: 'Nothing there after a few minutes? Check your spam folder too. Only the newest link works.',
    otherAccount: (email) => `${email} is signed in on this device. Sign out of that account first, then open the link again.`,
    toApp: 'Go to the app',
    welcome: 'You are signed in. Your looks are now saved in your account.',
    signedInAs: (email) => `Signed in as ${email}`,
    states: {
      saving: 'Saving to your account …',
      saved: 'Everything is saved in your account.',
      waiting: 'Not everything is in your account yet. The rest follows as soon as you have internet.',
      full: 'Your account is full. Delete drawings you no longer need.',
    },
    ended: 'You are no longer signed in. Sign in again so that your looks are saved in your account.',
    signOut: 'Sign out',
    signOutAsk: 'Sign out?',
    signOutDetail: 'Your looks stay in your account and disappear from this device.',
    signOutLoses: 'Everything disappears from this device. Anything that is not in your account yet will be lost.',
    signedOut: 'You are signed out.',
    signOutFailed: 'Signing out did not work, because not everything is in your account yet. Check your internet connection.',
    dataWhere: (looks, drawings) => `Everything is on this device and in your account: ${counted(looks, drawings)}.`,
    deleteDetail: 'Your account and everything in it will be deleted, on this device and on the server. This cannot be undone.',
    deleteFailed: 'Deleting did not work. Check your internet connection and try again.',
    signInFirst: 'Sign in again first. Then you can delete your account.',
    problems: {
      email: 'This email address does not look right. Please check it.',
      password: 'Your password needs at least 10 characters.',
      wrong: 'The email address or password is not right.',
      link: 'This link has been used or has expired. Get a new one.',
      busy: 'Those were too many tries. Try again later.',
      full: 'Your account is full.',
      signedOut: 'Sign in once more.',
      failed: 'That did not work. Check your internet connection and try again later.',
    },
  },

  feedback: {
    title: 'Feedback',
    why: 'Is something missing or not working? Write to us.',
    open: 'Give feedback',
    public: 'Anyone on the internet can read your message on GitHub. Do not write anything private, about yourself or others.',
    name: 'Name',
    nameHint: 'Your first name or a nickname is enough.',
    email: 'Email',
    emailHint: 'We will send you the link to your feedback there. Your name and email are not published.',
    message: 'Your message',
    send: 'Send',
    sending: 'Sending …',
    thanks: 'Thank you for your feedback!',
    emailed: (email) => `We have sent the link to ${email}.`,
    notEmailed: 'Your feedback has arrived, but the email could not be sent. It is best to keep the link.',
    link: (n) => `View your feedback (no. ${n})`,
    problems: {
      name: 'Please use only letters and numbers for the name.',
      email: 'This email address does not look right. Please check it.',
      message: 'Please write a message of up to 2000 characters.',
      contact: 'Your message contains an email address or phone number. Take it out, because the message is public.',
      busy: 'We are getting a lot of feedback right now. Try again later.',
      failed: 'That did not work. Check your internet connection and try again later.',
    },
  },

  note(note) {
    switch (note.kind) {
      case 'echo':
        return `${families[note.family]} appears more than once: ${list(note.items)}. That ties the look together.`
      case 'accent':
        return `Calm colours and one accent in ${families[note.family].toLowerCase()}: that makes this item stand out (${note.item.en}).`
      case 'calm':
        return 'All the colours are calm. That makes the pieces easy to mix with others.'
      case 'layers':
        return `Two layers: ${list(note.items)}. Worn open, you can see both.`
      case 'season':
        return `All the pieces suit the same season: ${seasons[note.season].toLowerCase()}.`
    }
  },
}
