import { SITE } from '../data/site'
import { useI18n } from '../i18n'
import Languages from './Languages'
import { Still } from './ProjectParts'
import Visit from './Visit'

export default function Footer({ path, inert }) {
  const { t, to } = useI18n()
  return (
    <footer id="contact" className="contact" data-room="contact" data-range="0.9" inert={inert}>
      <Still room="contact" />
      <div className="wrap pane">
        <h2>{t.nav.contact}</h2>
        <Visit />
        <ul className="contact-links">
          {SITE.email && <li><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>}
          <li><a href={SITE.linkedinUrl}>LinkedIn</a></li>
          <li><a href={SITE.githubUrl}>GitHub</a></li>
        </ul>
        <p className="note">
          {SITE.name}, {t.site.location}
          <a className="view-still" href={to('/') + '?view=still'}>{t.contact.still}</a>
          <a className="view-scene" href={to('/') + '?view=scene'}>{t.contact.scene}</a>
        </p>
        <Languages path={path} />
      </div>
    </footer>
  )
}
