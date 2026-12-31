import { Figure, Links, Meta, Personal, Rows } from '../components/ProjectParts'
import { useI18n } from '../i18n'

export default function Project({ project, leaving, onLeft }) {
  const { t, to, projects } = useI18n()
  const { overview, highlights, stack } = project
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  return (
    <article className={leaving ? 'project leaving' : 'project'} data-room={project.slug} inert={leaving}
      onAnimationEnd={({ target, currentTarget }) => { if (leaving && target === currentTarget) onLeft() }}>
      <header className="wrap project-header">
        <p className="back"><a href={to('/#work')} data-close>{t.project.back}</a></p>
        <h1 tabIndex={-1}>{project.title}</h1>
        <Meta project={project} />
        <div className="text">
          <p className="lead">{project.summary}</p>
          <Links project={project} />
        </div>
      </header>

      {project.image && <div className="wrap plate"><Figure project={project} /></div>}

      <Personal project={project} />

      <div className="wrap project-body">
        <section className="split">
          <h2>{t.project.overview}</h2>
          <div className="prose">{overview.map((text) => <p key={text}>{text}</p>)}</div>
        </section>
        <section className="split">
          <h2>{t.project.part}</h2>
          <p className="prose">{project.role}</p>
        </section>
        {highlights.length > 0 && (
          <section className="split"><h2>{t.project.highlights}</h2><Rows items={highlights} /></section>
        )}
        {stack.length > 0 && (
          <section className="split"><h2>{t.project.stack}</h2><Rows items={stack} /></section>
        )}
      </div>

      <nav className="next" data-room={next.slug} aria-label={t.project.nextLabel}>
        <a className="wrap" href={to(`/work/${next.slug}`)}><span>{t.project.next}</span> {next.title}</a>
      </nav>
    </article>
  )
}
