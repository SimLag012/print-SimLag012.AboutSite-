import { useEffect, useRef, useState } from 'react'
import data from '../data/rhodes.json'
import { BURN } from '../world/pace'
import { remember } from './bus'
import Glass from './Glass'
import Range from './Range'
import { calm, usePlay } from './usePlay'

import greenness from '../assets/rhodes/greenness.webp'

const files = import.meta.glob('../assets/rhodes/20*.webp', { eager: true, import: 'default' })
const photos = data.photos.map((date) => ({ date, src: files[`../assets/rhodes/${date}.webp`] }))
const [before, ...after] = photos
const { steps, outline, size: [width, height] } = data

const FIRST = steps.findIndex(({ date }) => date > data.start)
const LAST = steps.length - 1
const time = (date) => new Date(date + 'T00:00:00Z').getTime()
const day = (date, options = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(time(date)).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })

// Some dates have no usual value. The glass then uses the middle of its neighbours; the text says nothing.
const usualAt = (i) => steps[i].usual ?? (steps[i - 1].usual + steps[i + 1].usual) / 2
const lowest = Math.min(...steps.slice(FIRST).map(({ value }) => value))
/** How much of what the fire took is green again: 0 at the lowest measurement, 1 at the usual value of the season. */
const recovered = (i) => (steps[i].value - lowest) / (usualAt(i) - lowest)
const photoFor = (date) => after.reduce((best, photo) => (Math.abs(time(photo.date) - time(date)) < Math.abs(time(best.date) - time(date)) ? photo : best))

const CHART = { width: 440, height: 92, low: 0.2, high: 0.72 }
const span = time(steps[LAST].date) - time(steps[0].date)
const xOf = (date) => ((time(date) - time(steps[0].date)) / span) * CHART.width
const yOf = (value) => CHART.height - ((value - CHART.low) / (CHART.high - CHART.low)) * CHART.height
const pathOf = (key) => {
  let pen = 'M'
  return steps.map((step) => {
    if (step[key] === null) return ''
    const point = `${pen}${xOf(step.date).toFixed(1)} ${yOf(step[key]).toFixed(1)}`
    pen = 'L'
    return point
  }).join('')
}
const lines = { usual: pathOf('usual'), value: pathOf('value') }

/** AfterFire's own map of one date: a cell of 250 m is green where plants are green, brown where they are not. */
function Cells({ index }) {
  const [x, y, w, h] = data.cells, [columns, rows] = [59, 38]
  return (
    <svg className="cells" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <svg x={x} y={y} width={w} height={h} viewBox={`0 ${index * rows} ${columns} ${rows}`} preserveAspectRatio="none">
        <image href={greenness} width={columns} height={rows * steps.length} />
      </svg>
    </svg>
  )
}

function Map({ at, photo, cut, onCut, burnt }) {
  return (
    <div className="map" style={{ '--cut': `${cut}%` }}>
      <img src={before.src} alt={`Satellite photo of inland Rhodes on ${day(before.date)}, before the fire: green hills around a lake.`} width={width} height={height} loading="lazy" decoding="async" />
      {burnt && <Cells index={FIRST - 2} />}
      <div className="after">
        {after.map(({ date, src }) => (
          <img key={date} className={date === photo.date ? 'shown' : ''} src={src} alt={date === photo.date ? `The same place on ${day(date)}. A wide grey scar crosses the hills.` : ''} width={width} height={height} loading="lazy" decoding="async" />
        ))}
        {burnt && <Cells index={at} />}
      </div>
      <svg className="outline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d={outline} /></svg>
      <span className="tag">Photo {short(before.date)}</span>
      <span className="tag right">Photo {short(photo.date)}</span>
      <Range className="divider" label="Divider between the photo before the fire and the photo after it" text={`${cut}% before the fire`} min="0" max="100" value={cut} onChange={onCut} disabled={!burnt} />
      <i className="handle" />
    </div>
  )
}

function Year({ now, children }) {
  return (
    <div className="year">
      <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="usual" d={lines.usual} />
        <path className="value" d={lines.value} />
        {now && <path className="now" d={`M${xOf(now)} 0V${CHART.height}`} />}
      </svg>
      {children}
    </div>
  )
}

const Source = () => (
  <p className="note">
    Outline, colours and figures from AfterFire: {data.burnedKm2} km² burned, greenness as MODIS NDVI. Photos: NASA HLS, contains modified Copernicus Sentinel data.
  </p>
)

const short = (date) => day(date, { day: 'numeric', month: 'short', year: 'numeric' })
const say = ({ date, value, usual }) => `${day(date)}. Greenness ${value.toFixed(2)}${usual ? `, usual for the season ${usual.toFixed(2)}` : ''}.`

function Measured({ step: { date, value, usual } }) {
  return (
    <>
      {day(date)}. <span className="legend">Greenness {value.toFixed(2)}</span>
      {usual && <>, <span className="legend usual">usual for the season {usual.toFixed(2)}</span></>}.{' '}
    </>
  )
}

/** The still page: the same fire without the controls. */
function Told() {
  return (
    <div className="told">
      <div className="pair">
        {[before, after[0]].map(({ date, src }) => (
          <figure key={date}>
            <img src={src} alt={date === before.date ? 'Satellite photo of inland Rhodes: green hills around a lake.' : 'The same hills with a wide grey scar.'} width={width} height={height} loading="lazy" decoding="async" />
            <figcaption className="note">{day(date)}</figcaption>
          </figure>
        ))}
      </div>
      <p><Measured step={steps[FIRST]} /><Measured step={steps[LAST]} /></p>
      <Year />
      <Source />
    </div>
  )
}

export default function AfterFire({ slug, cue }) {
  const [fires, setFires] = useState([])
  const [done, setDone] = useState(false)
  const [at, setAt] = useState(FIRST)
  const [cut, setCut] = useState(50)
  const played = useRef(false), drift = useRef(0)
  const lit = fires.length > 0
  const step = steps[at]

  const ignite = (part) => {
    setFires((all) => (all.length < 3 ? [...all, part] : all))
    if (calm()) setDone(true)
  }
  const restart = () => {
    setFires([])
    setDone(false)
    setAt(FIRST)
    setCut(50)
  }
  const move = (next) => {
    played.current = true
    setAt(next)
    remember('months', next)
  }
  const light = (part) => {
    if (done) return
    played.current = true
    remember('fire', 1)
    ignite(part)
  }

  useEffect(() => {
    if (!lit || done) return
    const timer = setTimeout(() => setDone(true), BURN * 1000)
    return () => clearTimeout(timer)
  }, [lit, done])

  usePlay(slug, { fires, done, grow: done ? recovered(at) : 0 }, {
    onTap: light,
    onDrag: (share) => {
      if (!done) return
      drift.current += share * 1.6 * (LAST - FIRST)
      const whole = Math.trunc(drift.current)
      drift.current -= whole
      if (whole) move(Math.min(Math.max(at + whole, FIRST), LAST))
    },
    // Whoever only scrolls past still sees the fire and the year after it.
    onStory: (share) => {
      if (played.current) return
      if (share < 0.6 && lit) restart()
      else if (share >= 0.6 && !lit) ignite({ x: 0.75, y: 0.2 })
      else if (done) setAt(FIRST + Math.round(Math.min(Math.max((share - 0.72) / 0.24, 0), 1) * (LAST - FIRST)))
    },
  })

  const next = () => {
    if (!done) light({ x: 0.75, y: 0.2 })
    else if (at === LAST) restart()
    else move(Math.min(at + 3, LAST))
  }
  const invitation = !done ? cue : at === LAST ? 'Grow a new leaf' : 'Drag through the months'

  let story = `Rhodes, Greece. ${day(before.date)}, three days before the fire.`
  if (lit) story = `${day(data.start)}. NASA satellites pick up ${data.detections} points of fire in two days.`
  if (done) story = <><Measured step={step} />{at === LAST && 'Almost a year later, the green is not back.'}</>

  return (
    <>
      <Glass cue={invitation} quiet={lit && !done} onCue={next} />
      <div className={`play fire${lit ? ' lit' : ''}${done ? ' done' : ''}`}>
        <Map at={at} photo={photoFor(step.date)} cut={cut} onCut={setCut} burnt={done} />
        <p className="story" aria-live="polite"><span key={done ? 'done' : story} className="new">{story}</span></p>
        <Year now={step.date}>
          <Range label="Months after the fire" text={say(step)} min={FIRST} max={LAST} value={at} onChange={move} disabled={!done} style={{ '--from': `${(xOf(steps[FIRST].date) / CHART.width) * 100}%` }} />
        </Year>
        <Source />
      </div>
      <Told />
    </>
  )
}
