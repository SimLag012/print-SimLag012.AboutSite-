import { useEffect, useRef, useState } from 'react'
import cart from '../assets/stoneks/cart.webp'
import cave from '../assets/stoneks/cave.webp'
import house from '../assets/stoneks/house.webp'
import market from '../assets/stoneks/market.webp'
import minigame from '../assets/stoneks/minigame.webp'
import site from '../assets/stoneks/site.webp'
import { PLACES } from '../data/cave-people'
import { useI18n } from '../i18n'
import { LIGHT } from '../world/pace'
import { effect, remember, sendGoals } from './bus'
import Glass from './Glass'
import { calm, usePlay } from './usePlay'

const pictures = [cave, market, site, house, cart] // in the order of PLACES
const HITS = 3 // good ones, until the light comes out
const ZONE = 0.3 // width of the good part of the bar; every miss makes it wider, and the third blow always counts
const STEP = 0.6 // radians that one press of a key or of the button turns the head

export default function Stoneks({ slug, cue }) {
  const { t: { cave: t } } = useI18n()
  const [hits, setHits] = useState(0)
  const [misses, setMisses] = useState(0)
  const [awake, setAwake] = useState(false)
  const [place, setPlace] = useState(0)
  const [person, setPerson] = useState(null) // who the visitor talks to, a number in this place
  const marker = useRef(null), turn = useRef(0), look = useRef({ turn: 0, tilt: 0 })
  const zone = ZONE * (1 + misses), light = hits === HITS

  useEffect(() => {
    if (!light) return undefined
    const waking = setTimeout(() => setAwake(true), calm() ? 0 : LIGHT.wake * 1000)
    return () => clearTimeout(waking)
  }, [light])

  const lookTo = (turned, tilt) => {
    look.current = { turn: turned, tilt: Math.min(Math.max(tilt, -0.5), 0.6) }
    sendGoals(slug, { look: look.current })
  }
  const lookAside = (by) => lookTo(look.current.turn + by, look.current.tilt)
  const goTo = (next) => {
    setPlace(next)
    setPerson(null)
    lookTo(0, 0)
  }
  const greet = (next) => {
    setPerson(next)
    lookTo(0, 0)
  }
  const strike = (index) => {
    if (light) return
    const at = marker.current.getAnimations()[0]?.effect.getComputedTiming().progress ?? 0.5
    const good = calm() || misses > 1 || Math.abs(at - 0.5) < zone / 2
    effect('knock', slug, { index, chip: good })
    setMisses(good ? 0 : misses + 1)
    if (!good) return
    setHits(hits + 1)
    if (hits + 1 === HITS) remember('light', 1)
  }
  const strikeNext = () => {
    strike([3, 5, 1, 4, 2, 6, 0][turn.current % 7])
    turn.current += 1
  }
  usePlay(slug, { charge: hits / HITS, light, places: pictures, place, person }, {
    onTap: ({ index, person: met }) => (awake ? greet(met) : strike(index)),
    onDrag: awake ? (across, down) => lookTo(look.current.turn + across * 2.2, look.current.tilt + down * 1.6) : undefined,
    // Whoever only scrolls sees the light on the way out.
    onStory: (share) => { if (share > 0.72 && !hits && !misses) setHits(HITS) },
  })

  let story = `${t.before} ${t.aim}`
  if (hits) story = hits === 1 ? t.first : t.second
  if (misses) story = t.miss
  if (light) story = t.light
  if (awake) story = t.after
  const { people } = PLACES[place], met = person === null ? null : people[person]
  if (awake && !people.length) story = t.ride

  return (
    <>
      <Glass cue={awake ? t.look : cue} gone={light && !awake} onCue={awake ? () => lookAside(-STEP) : strikeNext}
        onKeyDown={({ key }) => { if (awake && /^Arrow(Left|Right)$/.test(key)) lookAside(key === 'ArrowLeft' ? STEP : -STEP) }} />
      <div className="play mine">
        <p className="story" aria-live="polite"><span key={met?.id ?? story} className="new">{met ? <><b>{t.people[met.id]}</b>{met.line && <q lang="en">{met.line}</q>}</> : story}</span></p>
        {awake ? (
          <ul className="places">
            {PLACES.map(({ id }, i) => (
              <li key={id}><button type="button" aria-pressed={place === i} onClick={() => goTo(i)}>{t.places[id]}</button></li>
            ))}
            {people.length > 0 && <li><button type="button" className="hello" onClick={() => greet(((person ?? -1) + 1) % people.length)}>{t.hello}</button></li>}
          </ul>
        ) : (
          <div className={light ? 'timing over' : 'timing'} style={{ '--zone': zone }} aria-hidden="true"><i ref={marker} /></div>
        )}
        <p className="note">{t.credit}</p>
      </div>
      <div className="told">
        <p>{t.before} {t.light} {t.after}</p>
        <img src={minigame} alt={t.minigame} width="900" height="563" loading="lazy" decoding="async" />
        <p className="note">{t.credit}</p>
      </div>
    </>
  )
}
