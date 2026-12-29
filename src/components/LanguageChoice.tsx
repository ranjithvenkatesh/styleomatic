import type { Language } from '../domain/types.ts'
import { language, setLanguage, text } from '../text.ts'
import { Choice } from './Choice.tsx'

/** Each language is written in that language, so people find their own. */
const OPTIONS: { value: Language; label: string }[] = [
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
]

export const LanguageChoice = () => (
  <Choice name="language" legend={text.settings.language} value={language} onChange={setLanguage} options={OPTIONS} />
)
