import { useRef, useState } from 'react'
import { Rows } from '../components/ProjectParts'
import { SERVICES } from '../data/homelab'
import { useI18n } from '../i18n'
import { remember } from './bus'
import Glass from './Glass'
import { usePlay } from './usePlay'

const LAST = SERVICES.length - 1
const slabOf = (i) => LAST - i // the first service is the slab on top

export default function Homelab({ slug, cue }) {
  const { t: { services: t } } = useI18n()
  const names = SERVICES.map(({ id }) => t[id][0])
  const [awake, setAwake] = useState([])
  const [open, setOpen] = useState(-1)
  const played = useRef(false)

  const wake = (i) => {
    played.current = true
    setOpen(open === i ? -1 : i)
    const now = SERVICES[i].planned || awake.includes(i) ? awake : [...awake, i]
    setAwake(now)
    remember('services', now.length)
  }
  const running = SERVICES.filter(({ planned }) => !planned).length
  const nextAsleep = SERVICES.findIndex(({ planned }, i) => !planned && !awake.includes(i))

  usePlay(slug, { names, planned: slabOf(SERVICES.findIndex(({ planned }) => planned)), awake: awake.map(slabOf), open: open < 0 ? -1 : slabOf(open) }, {
    onTap: ({ index }) => wake(slabOf(index)),
    // Scrolling through the night wakes the slabs one after the other.
    onStory: (share) => {
      if (played.current) return
      const count = Math.round(Math.min(Math.max((share - 0.1) / 0.8, 0), 1) * running)
      if (count !== awake.length) setAwake(SERVICES.map((_, i) => i).slice(0, count))
    },
  })

  return (
    <>
      <Glass cue={awake.length < running ? cue : t.night} onCue={() => (nextAsleep < 0 ? (setAwake([]), setOpen(-1)) : wake(nextAsleep))} />
      <ul className="play services">
        {SERVICES.map(({ id, planned }, i) => (
          <li key={id} className={[awake.includes(i) && 'awake', open === i && 'open', planned && 'planned'].filter(Boolean).join(' ')}>
            <button type="button" aria-pressed={open === i} onClick={() => wake(i)}>
              <b>{t[id][0]}</b>
              <span>{t[id][1]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="told"><Rows items={SERVICES.map(({ id }) => t[id])} /></div>
    </>
  )
}
