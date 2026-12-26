import { useId, useRef, useState } from 'react'
import data from '../data/forecast.json'
import { remember } from './bus'
import Glass from './Glass'
import Range from './Range'
import { usePlay } from './usePlay'

const { person, balance, step, days, rows } = data
const every = rows.flatMap(({ fat }) => fat)
const [least, most] = [Math.min(...every), Math.max(...every)]
const weights = rows.flatMap(({ weight }) => weight)
const [low, high] = [Math.min(...weights) - 1, Math.max(...weights) + 1]
const START = rows.findIndex(({ change }) => change === -300)

const at = (series, day) => {
  const i = Math.min(Math.floor(day / step), series.length - 2)
  return series[i] + (series[i + 1] - series[i]) * (day / step - i)
}
const CHART = { width: 440, height: 170 }
const x = (day) => (day / days) * CHART.width
const y = (weight) => CHART.height - ((weight - low) / (high - low)) * CHART.height
const curve = ({ weight }) => weight.map((value, i) => `${i ? 'L' : 'M'}${x(i * step).toFixed(1)} ${y(value).toFixed(1)}`).join('')

function Year({ plan, day, children }) {
  return (
    <div className="year">
      <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} preserveAspectRatio="none" aria-hidden="true">
        {rows.map((other) => <path key={other.change} className="usual" d={curve(other)} />)}
        <path className="value" d={curve(plan)} />
        <path className="now" d={`M${x(day)} 0V${CHART.height}`} />
      </svg>
      {children}
    </div>
  )
}

const LABEL = 'An illustration from the entered measures, not a prediction of how a person will look.'

const Source = ({ figure }) => (
  <p className="note">
    Real output of MetaShape’s engine for an invented adult ({person.weight} kg, {person.height} cm, {person.age} years). Not medical advice.{figure && ` ${LABEL}`}
  </p>
)

// The formula that MetaShape uses when no body fat is entered (Deurenberg and others, 1991).
const fatShare = ({ sex, age, height, weight }) => 1.2 * weight / (height / 100) ** 2 + 0.23 * age - (sex === 'male' ? 16.2 : 5.4)
const limits = (height) => [18, 38].map((index) => Math.round(index * (height / 100) ** 2)) // kilograms that the model can show well

function Choice({ label, options, value, onChange }) {
  const name = useId()
  return (
    <fieldset className="channels">
      <legend className="visually-hidden">{label}</legend>
      {options.map(([id, label]) => (
        <label key={id}><input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} /><span>{label}</span></label>
      ))}
    </fieldset>
  )
}

function Measures({ body, onChange }) {
  const { sex, height, weight } = body, [least, most] = limits(height)
  const change = (next) => {
    const now = { ...body, ...next }, [low, high] = limits(now.height)
    onChange({ ...now, weight: Math.min(Math.max(now.weight, low), high) })
  }
  return (
    <div className="figure-of">
      <Choice label="Sex" options={[['female', 'Woman'], ['male', 'Man']]} value={sex} onChange={(next) => change({ sex: next })} />
      <label className="dial">
        <span>Height <b>{height} cm</b></span>
        <Range label="Height" text={`${height} centimetres`} min="150" max="200" value={height} onChange={(next) => change({ height: next })} />
      </label>
      <label className="dial">
        <span>Weight <b>{weight} kg</b></span>
        <Range label="Weight" text={`${weight} kilograms`} min={least} max={most} value={weight} onChange={(next) => change({ weight: next })} />
      </label>
      <p className="note">{LABEL} Adults only, shown at {body.age} years, with body fat from a formula.</p>
    </div>
  )
}

export default function MetaShape({ slug, cue }) {
  const [row, setRow] = useState(START)
  const [day, setDay] = useState(0)
  const [figure, setFigure] = useState(false) // the realistic body has arrived
  const [mode, setMode] = useState('year')
  const [body, setBody] = useState({ sex: 'female', age: person.age, height: 168, weight: 66 })
  const [turn, setTurn] = useState(0)
  const played = useRef(false)
  const plan = rows[row]
  const weight = at(plan.weight, day), fat = at(plan.fat, day)

  const touch = (next) => {
    played.current = true
    const whole = Math.round(Math.min(Math.max(next, 0), days))
    setDay(whole)
    remember('day', whole)
  }

  const trying = mode === 'body'
  const shown = trying ? { ...body, fat: fatShare(body) } : { sex: 'male', age: person.age, height: person.height, weight, fat: fat / weight * 100 }

  // The soft volume only uses `full`, the body uses `person`.
  usePlay(slug, { full: (fat - least) / (most - least), person: { ...shown, turn: trying ? turn : 0 } }, {
    onBody: () => setFigure(true),
    onDrag: (share) => (trying ? setTurn(turn + share * 5) : touch(day + share * days * 1.4)),
    onTap: () => {},
    onStory: (share) => { if (!played.current) setDay(Math.round(Math.min(Math.max((share - 0.15) / 0.75, 0), 1) * days)) },
  })

  const energy = `${(balance + plan.change).toLocaleString('en')} kcal a day`
  const compared = plan.change === 0 ? 'as much as this body uses' : `${Math.abs(plan.change)} ${plan.change < 0 ? 'less' : 'more'} than this body uses at first`

  return (
    <>
      <Glass cue={trying ? 'Turn the figure' : cue} onCue={() => (trying ? setTurn(turn + Math.PI / 4) : touch(day >= days ? 0 : day + 30))} />
      <div className="play forecast">
        {figure && <Choice label="What to look at" options={[['year', 'A year'], ['body', 'Your measures']]} value={mode} onChange={setMode} />}
        {trying ? <Measures body={body} onChange={setBody} /> : (<>
        <p className="readout" aria-live="off">
          <span>Day <b>{day}</b></span>
          <span><b>{weight.toFixed(1)}</b> kg</span>
          <span className="value">fat <b>{fat.toFixed(1)}</b> kg</span>
        </p>
        <Year plan={plan} day={day}>
          <Range label="Day of the forecast" text={`Day ${day}: ${weight.toFixed(1)} kilograms, of which ${fat.toFixed(1)} fat`} min="0" max={days} value={day} onChange={touch} />
        </Year>
        <label className="dial">
          <span>Eat <b>{energy}</b>, {compared}</span>
          <Range label="Energy eaten per day" text={`${energy}, ${compared}`} min="0" max={rows.length - 1} value={row} onChange={(next) => { played.current = true; setRow(next) }} />
        </label>
        <Source figure={figure} />
        </>)}
      </div>
      <div className="told">
        <p>{Math.abs(rows[START].change)} kcal a day less than this body uses at first: from {person.weight} kg to {rows[START].weight.at(-1)} kg in {days} days.</p>
        <Year plan={rows[START]} day={days} />
        <Source />
      </div>
    </>
  )
}
