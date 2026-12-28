import { text } from '../text.ts'

const page = (name: string) => `${import.meta.env.BASE_URL}legal/${name}`

/** The pages themselves are kept on the server, because they hold contact details. */
export function LegalLinks() {
  return (
    <nav className="legal" aria-label={text.settings.legal}>
      <a href={page('impressum')}>{text.settings.impressum}</a>
      <a href={page('datenschutz')}>{text.settings.privacy}</a>
    </nav>
  )
}
