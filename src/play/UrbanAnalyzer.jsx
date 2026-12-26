import { useEffect, useRef, useState } from 'react'
import { Rows } from '../components/ProjectParts'
import { CHANNELS, EXAMPLES, readReport } from '../data/reports'
import { FLIGHT, FLIGHT_STAGES } from '../world/pace'
import { effect, remember } from './bus'
import Glass from './Glass'
import { calm, usePlay } from './usePlay'

// The same place always lights the same building. These blocks are tall enough to be seen.
const BUILDINGS = [10, 16, 0, 26, 23, 11, 27, 34, 35]
const buildingOf = (place) => BUILDINGS[[...place].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % BUILDINGS.length]
const SAMPLE = readReport(EXAMPLES[0])
const STAGES = ['idle', 'sent', 'backend', 'building']

export default function UrbanAnalyzer({ slug, cue }) {
  const [text, setText] = useState(EXAMPLES[0])
  const [channel, setChannel] = useState(CHANNELS[0])
  const [report, setReport] = useState(null)
  const [stage, setStage] = useState(0)
  const [lit, setLit] = useState([])
  const button = useRef(null), played = useRef(false), example = useRef(0)
  const busy = stage === 1 || stage === 2

  const send = (index) => {
    if (busy || !text.trim()) return
    const read = readReport(text), building = index ?? buildingOf(read.place ?? text)
    const flying = !calm()
    setReport({ ...read, channel, building, flying })
    if (!flying) return arrive(building)
    setStage(1)
    const box = button.current.getBoundingClientRect()
    effect('fly', slug, { x: box.left + box.width / 2, y: box.top + box.height / 2, index: building })
  }
  const arrive = (building) => {
    setStage(3)
    setLit((all) => (all.includes(building) ? all : [...all, building]))
    if (played.current) remember('reports', lit.length + 1)
    if (text === EXAMPLES[example.current]) {
      example.current = (example.current + 1) % EXAMPLES.length
      setText(EXAMPLES[example.current])
    }
  }
  const latest = useRef(null)
  useEffect(() => { latest.current = arrive })

  useEffect(() => {
    if (!report?.flying) return
    const timers = [
      setTimeout(() => setStage(2), FLIGHT * FLIGHT_STAGES.arrive * 1000),
      setTimeout(() => latest.current(report.building), FLIGHT * 1000),
    ]
    return () => timers.forEach(clearTimeout)
  }, [report])

  usePlay(slug, { lit }, {
    onTap: ({ index }) => { played.current = true; send(index) },
    onStory: (share) => { if (!played.current && share > 0.6 && !lit.length) send() },
  })

  const submit = (event) => {
    event.preventDefault()
    played.current = true
    send()
  }
  const known = (value) => value ?? 'Not found'

  return (
    <>
      <Glass cue={cue} quiet={busy} onCue={() => { played.current = true; send() }} />
      <form className={`play report ${STAGES[stage]}`} onSubmit={submit}>
        <fieldset className="channels">
          <legend className="visually-hidden">Channel</legend>
          {CHANNELS.map((name) => (
            <label key={name}>
              <input type="radio" name="channel" value={name} checked={channel === name} onChange={() => setChannel(name)} />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
        <div className="message">
          <textarea aria-label="Report" rows="2" maxLength="140" value={text} onChange={(event) => setText(event.target.value)} />
          <button ref={button} type="submit" disabled={busy}>Send</button>
        </div>
        <dl className="read" aria-live="polite">
          <div><dt>Backend</dt><dd>{report && stage > 0 ? `Received from ${report.channel}` : 'Waiting for a report'}</dd></div>
          {report && stage > 1 && (
            <>
              <div><dt>Place</dt><dd>{known(report.place)}</dd></div>
              <div><dt>Type</dt><dd>{known(report.type)}</dd></div>
              <div><dt>Description</dt><dd>{report.description}</dd></div>
            </>
          )}
        </dl>
        <p className="note">Demo with invented reports and simple keyword rules, all in your browser. The prototype used Google Gemini.</p>
      </form>
      <div className="told">
        <Rows items={[['Message', EXAMPLES[0], CHANNELS[0]], ['Place', SAMPLE.place], ['Type', SAMPLE.type]]} />
        <p className="note">An invented report, to show what the prototype took from a message.</p>
      </div>
    </>
  )
}
