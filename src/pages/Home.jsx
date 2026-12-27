import portrait from '../assets/portrait.webp'
import { Figure, Links, Meta, Rows, Still } from '../components/ProjectParts'
import { projects } from '../data/projects'
import { ABOUT, AWARDS, SITE, SKILLS } from '../data/site'
import Play from '../play'

// data-range is where a section starts on the camera path, from 0 to 1. data-room picks its colours.
const WORK = { from: 0.18, length: 0.57 }

function Work({ project, index }) {
  const { slug, title, summary, part } = project
  return (
    <article
      id={slug}
      className="work"
      data-room={slug}
      data-range={WORK.from + (index / projects.length) * WORK.length}
    >
      <Still room={slug} />
      <div className="wrap pane">
        <div className="head">
          <Meta project={project} />
          <h3><a href={`/work/${slug}`}>{title}</a></h3>
        </div>
        <p className="lead">{summary}</p>
        <Play slug={slug} />
        <div className="foot">
          <p>{part}</p>
          <Links project={project} details />
        </div>
        <Figure project={project} link />
      </div>
    </article>
  )
}

export default function Home({ inert }) {
  return (
    <div className="home" inert={inert}>
      <section id="intro" className="intro" data-room="arrival" data-range="0">
        <Still room="arrival" eager />
        <div className="wrap pane">
          <h1>{SITE.name.split(' ').map((word) => <span key={word}>{word} </span>)}</h1>
          <div className="text">
            <p className="lead">{SITE.role}</p>
            <p>{SITE.intro}</p>
          </div>
        </div>
      </section>

      <section id="work" aria-labelledby="work-title">
        <h2 id="work-title" className="visually-hidden">Work</h2>
        {projects.map((project, i) => <Work key={project.slug} project={project} index={i} />)}
      </section>

      <section id="about" className="about" data-room="about" data-range="0.75" aria-labelledby="about-title">
        <div className="wrap pane">
          <h2 id="about-title">About</h2>
          <div className="portrait"><img src={portrait} alt={`Portrait of ${SITE.name}`} width="480" height="480" loading="lazy" /></div>
          <div className="prose lead">
            {ABOUT.map((text) => <p key={text}>{text}</p>)}
          </div>
          <div className="view" />
        </div>
      </section>

      <section id="skills" className="facts" data-room="about" data-range="0.825" aria-label="Skills and awards">
        <div className="wrap pane">
          <div>
            <h3>What I work with</h3>
            <Rows items={SKILLS.map(({ group, items }) => [group, items.join(', ')])} />
          </div>
          <div>
            <h3>Awards</h3>
            <Rows items={AWARDS.map(({ title, detail, date }) => [date, title, detail])} />
          </div>
          <div className="view" />
        </div>
      </section>
    </div>
  )
}
