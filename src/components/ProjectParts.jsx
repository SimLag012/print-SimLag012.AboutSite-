import { stills } from '../data/stills'

/** The glass as a picture. The still page shows it; the 3D scene hides it and never downloads it. */
export function Still({ room, eager = false }) {
  if (!stills[room]) return null
  return <img className="still" src={stills[room]} alt="" width="1600" height="1000" loading={eager ? 'eager' : 'lazy'} decoding="async" />
}

export function Figure({ project, link = false }) {
  const { image } = project
  if (!image) return null
  const picture = (
    <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
  )
  return (
    <figure className="figure">
      {/* The title already links to the page, so the picture stays out of the tab order. */}
      {link ? <a href={`/work/${project.slug}`} tabIndex={-1}>{picture}</a> : picture}
      {image.credit && <figcaption className="note">{image.credit}</figcaption>}
    </figure>
  )
}

export function Links({ project, details = false }) {
  if (!details && !project.links.length) return null
  return (
    <ul className="links">
      {details && <li><a href={`/work/${project.slug}`}>More about {project.title}</a></li>}
      {project.links.map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}
    </ul>
  )
}

const QUESTIONS = { why: 'Why I made it', hardest: 'The hardest part', proud: 'What I am proud of' }

/** The owner's own words. Nothing is rendered until they are written in src/data/projects.js. */
export function Personal({ project }) {
  const answers = Object.entries(QUESTIONS).filter(([key]) => project.personal[key])
  if (!answers.length) return null
  return (
    <dl className="wrap personal">
      {answers.map(([key, question]) => (
        <div key={key}>
          <dt>{question}</dt>
          <dd>{project.personal[key]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Meta({ project }) {
  return (
    <div className="meta note">
      <p>{[project.kind, project.year].filter(Boolean).join(', ')}</p>
      <p>{project.tech.join(', ')}</p>
    </div>
  )
}

export function Rows({ items }) {
  return (
    <dl className="rows">
      {items.map(([name, text, detail]) => (
        <div key={name + text}>
          <dt>{name}</dt>
          <dd>{text}{detail && <small>{detail}</small>}</dd>
        </div>
      ))}
    </dl>
  )
}
