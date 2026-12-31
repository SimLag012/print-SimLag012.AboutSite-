import { SITE } from '../data/site'
import { useI18n } from '../i18n'

export default function Header() {
  const { t, to } = useI18n()
  return (
    <header className="site-header">
      <div className="wrap">
        <a className="site-name" href={to('/')}>{SITE.name}</a>
        <nav className="pages" aria-label={t.nav.main}>
          <a href={to('/#work')}>{t.nav.work}</a>
          <a href={to('/#about')}>{t.nav.about}</a>
          <a href={to('/#contact')}>{t.nav.contact}</a>
          <a className="away" href={SITE.githubUrl}>GitHub</a>
          <a className="away" href={SITE.linkedinUrl}>LinkedIn</a>
        </nav>
      </div>
    </header>
  )
}
