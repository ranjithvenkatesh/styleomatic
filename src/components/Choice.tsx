import type { CSSProperties, ReactNode } from 'react'

interface Option<T> {
  value: T
  label: string
  /** Shown instead of the label. */
  content?: ReactNode
  swatch?: string
}

/** Pick one of a few options. Works as a radio group for screen readers and keyboards. */
export function Choice<T extends string>(props: {
  name: string
  legend: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  const { name, legend, options, value, onChange, className = 'chips' } = props
  return (
    <fieldset className={className}>
      <legend>{legend}</legend>
      <div className="options">
        {options.map((o) => (
          <label key={o.value} className={o.swatch ? 'option swatch' : 'option'} title={o.label}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} aria-label={o.label} />
            <span className="face" style={(o.swatch ? { '--swatch': o.swatch } : undefined) as CSSProperties | undefined}>
              {o.swatch ? null : (o.content ?? o.label)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
