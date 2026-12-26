import { SITE } from '../data/site'
import { Still } from './ProjectParts'
import Visit from './Visit'

export default function Footer({ inert }) {
  return (
    <footer id="contact" className="contact" data-room="contact" data-range="0.9" inert={inert}>
      <Still room="contact" />
      <div className="wrap pane">
        <h2>Contact</h2>
        <Visit />
        <ul className="contact-links">
          {SITE.email && <li><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>}
          <li><a href={SITE.linkedinUrl}>LinkedIn</a></li>
          <li><a href={SITE.githubUrl}>GitHub</a></li>
        </ul>
        <p className="note">
          {SITE.name}, {SITE.location}
          <a className="view-still" href="/?view=still">Still version</a>
          <a className="view-scene" href="/?view=scene">3D version</a>
        </p>
      </div>
    </footer>
  )
}
