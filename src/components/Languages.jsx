import { useI18n } from '../i18n'
import { LOCALES, localPath } from '../i18n/locales'

/** Links to this page in the other languages. index.html remembers the choice and keeps the place on the home page. */
export default function Languages({ path }) {
  const { locale, t } = useI18n()
  return (
    <nav className="languages" aria-label={t.nav.languages}>
      {Object.entries(LOCALES).map(([code, { name }]) => (
        <a key={code} href={localPath(code, path)} lang={code} hrefLang={code} data-language={code} title={name} aria-label={`${code.toUpperCase()}, ${name}`} aria-current={code === locale ? 'true' : undefined}>{code.toUpperCase()}</a>
      ))}
    </nav>
  )
}
