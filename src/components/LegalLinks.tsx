import { text } from '../text.ts'

const page = (name: string) => `${import.meta.env.BASE_URL}legal/${name}`

/** The pages themselves are kept on the server, because they hold contact details. */
export function LegalLinks({ newTab = false }: { newTab?: boolean }) {
  const target = newTab ? '_blank' : undefined
  return (
    <nav className="legal" aria-label={text.settings.legal}>
      <a href={page('impressum')} target={target}>{text.settings.impressum}</a>
      <a href={page('datenschutz')} target={target}>{text.settings.privacy}</a>
    </nav>
  )
}
