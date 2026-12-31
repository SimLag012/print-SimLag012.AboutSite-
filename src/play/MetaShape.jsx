import { useId, useRef, useState } from 'react'
import data from '../data/forecast.json'
import { useI18n } from '../i18n'
import { remember } from './bus'
import Glass from './Glass'
import Range from './Range'
import { usePlay } from './usePlay'

const { person, balance, step, days, rows } = data
const every = rows.flatMap(({ fat }) => fat)
const [least, most] = [Math.min(...every), Math.max(...every)]
const weights = rows.flatMap(({ weight }) => weight)
const [low, high] = [Math.min(...weights) - 1, Math.max(...weights) + 1]
const START = rows.findIndex(({ change }) => change === -300), last = rows[START].weight.at(-1)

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

function Source({ figure }) {
  const { t: { body: t } } = useI18n()
  return <p className="note">{t.source(person.weight, person.height, person.age)}{figure && ` ${t.illustration}`}</p>
}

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
  const { t: { body: t } } = useI18n()
  const { sex, height, weight } = body, [least, most] = limits(height)
  const change = (next) => {
    const now = { ...body, ...next }, [low, high] = limits(now.height)
    onChange({ ...now, weight: Math.min(Math.max(now.weight, low), high) })
  }
  return (
    <div className="figure-of">
      <Choice label={t.sex} options={[['female', t.female], ['male', t.male]]} value={sex} onChange={(next) => change({ sex: next })} />
      <label className="dial">
        <span>{t.height} <b>{height} cm</b></span>
        <Range label={t.height} text={t.centimetres(height)} min="150" max="200" value={height} onChange={(next) => change({ height: next })} />
      </label>
      <label className="dial">
        <span>{t.weight} <b>{weight} kg</b></span>
        <Range label={t.weight} text={t.kilograms(weight)} min={least} max={most} value={weight} onChange={(next) => change({ weight: next })} />
      </label>
      <p className="note">{t.illustration} {t.adults(body.age)}</p>
    </div>
  )
}

export default function MetaShape({ slug, cue }) {
  const { t: { body: t }, number } = useI18n()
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

  const energy = t.energy(number(balance + plan.change))
  const compared = plan.change === 0 ? t.same : t[plan.change < 0 ? 'less' : 'more'](Math.abs(plan.change))

  return (
    <>
      <Glass cue={trying ? t.turn : cue} onCue={() => (trying ? setTurn(turn + Math.PI / 4) : touch(day >= days ? 0 : day + 30))} />
      <div className="play forecast">
        {figure && <Choice label={t.look} options={[['year', t.year], ['body', t.measures]]} value={mode} onChange={setMode} />}
        {trying ? <Measures body={body} onChange={setBody} /> : (<>
        <p className="readout" aria-live="off">
          <span>{t.day} <b>{day}</b></span>
          <span><b>{number(weight, 1)}</b> kg</span>
          <span className="value">{t.fat} <b>{number(fat, 1)}</b> kg</span>
        </p>
        <Year plan={plan} day={day}>
          <Range label={t.dayLabel} text={t.dayText(day, number(weight, 1), number(fat, 1))} min="0" max={days} value={day} onChange={touch} />
        </Year>
        <label className="dial">
          <span>{t.eat} <b>{energy}</b>, {compared}</span>
          <Range label={t.energyLabel} text={`${energy}, ${compared}`} min="0" max={rows.length - 1} value={row} onChange={(next) => { played.current = true; setRow(next) }} />
        </label>
        <Source figure={figure} />
        </>)}
      </div>
      <div className="told">
        <p>{t.told(Math.abs(rows[START].change), person.weight, number(last, Number.isInteger(last) ? 0 : 1), days)}</p>
        <Year plan={rows[START]} day={days} />
        <Source />
      </div>
    </>
  )
}
