import { useSyncExternalStore } from 'react'
import { useI18n } from '../i18n'
import { onVisit, visitCounts } from '../play/bus'

const DEEDS = ['fire', 'months', 'day', 'services', 'reports', 'light']
const NOTHING = {}

/** What this visitor did on the way here. Absent for whoever only scrolled. */
export default function Visit() {
  const { t, list } = useI18n()
  const counts = useSyncExternalStore(onVisit, visitCounts, () => NOTHING)
  const told = DEEDS.filter((what) => counts[what]).map((what) => t.visit[what](counts[what]))
  if (!told.length) return null
  return <p className="visit lead">{t.visit.sentence(list(told))}</p>
}
