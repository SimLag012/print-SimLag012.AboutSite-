import { Figure, Links, Meta, Personal, Rows } from '../components/ProjectParts'
import { projects } from '../data/projects'

const toRows = (items) => items.map(({ title, name, text }) => [title ?? name, text])

export default function Project({ project, leaving, onLeft }) {
  const { overview, highlights, stack } = project.details
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  return (
    <article className={leaving ? 'project leaving' : 'project'} data-room={project.slug} inert={leaving}
      onAnimationEnd={({ target, currentTarget }) => { if (leaving && target === currentTarget) onLeft() }}>
      <header className="wrap project-header">
        <p className="back"><a href="/#work" data-close>Back to all work</a></p>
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
          <h2>Overview</h2>
          <div className="prose">{overview.map((text) => <p key={text}>{text}</p>)}</div>
        </section>
        <section className="split">
          <h2>My part</h2>
          <p className="prose">{project.role}</p>
        </section>
        {highlights.length > 0 && (
          <section className="split"><h2>What it does</h2><Rows items={toRows(highlights)} /></section>
        )}
        {stack.length > 0 && (
          <section className="split"><h2>How it is built</h2><Rows items={toRows(stack)} /></section>
        )}
      </div>

      <nav className="next" data-room={next.slug} aria-label="Next project">
        <a className="wrap" href={`/work/${next.slug}`}><span>Next</span> {next.title}</a>
      </nav>
    </article>
  )
}
