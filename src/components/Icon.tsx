const PATHS = {
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  shuffle: 'M3 7h3c5 0 7 10 12 10h3m0 0-3-3m3 3-3 3M3 17h3c2 0 3.500-1.500 4.700-3.300M13.300 10.300C14.500 8.500 16 7 18 7h3m0 0-3-3m3 3-3 3',
  turn: 'M20 12c0 2.200-3.600 4-8 4s-8-1.800-8-4 3.600-4 8-4c2.600 0 5 .6 6.500 1.600M19 5v5h-5',
  back: 'm15 5-7 7 7 7',
  filter: 'M4 6h16M7 12h10M10 18h4',
  locked: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
  unlocked: 'M7 11V8a5 5 0 0 1 9.600-2M5 11h14v9H5z',
  none: 'M5.600 5.600l12.800 12.800M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  settings: 'M4 7h9M17 7h3M15 4.800v4.400M4 17h3M11 17h9M9 14.800v4.400',
  pencil: 'm4 20 1-4L16.500 4.500l3 3L8 19zM14 7l3 3',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21c0-4 3-6.500 7-6.500s7 2.500 7 6.500',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function IconButton({ name, label, ...rest }: { name: IconName; label: string } & React.ComponentProps<'button'>) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} {...rest}>
      <Icon name={name} />
    </button>
  )
}
