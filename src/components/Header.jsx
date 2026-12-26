import { SITE } from '../data/site'

export default function Header() {
  return (
    <header className="site-header">
      <div className="wrap">
        <a className="site-name" href="/">{SITE.name}</a>
        <nav aria-label="Main">
          <a href="/#work">Work</a>
          <a href="/#about">About</a>
          <a href="/#contact">Contact</a>
          <a href={SITE.githubUrl}>GitHub</a>
          <a href={SITE.linkedinUrl}>LinkedIn</a>
        </nav>
      </div>
    </header>
  )
}
