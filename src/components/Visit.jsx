import { useSyncExternalStore } from 'react'
import { onVisit, visitCounts } from '../play/bus'

const some = (count, one, many) => `${count} ${count === 1 ? one : many}`
const TOLD = {
  fire: () => 'burned a leaf',
  months: () => 'stayed for the months after it',
  day: (day) => `moved a forecast to day ${day}`,
  services: (count) => `woke ${some(count, 'part', 'parts')} of my homelab`,
  reports: (count) => `lit ${some(count, 'building', 'buildings')}`,
  light: () => 'let the light out of a crystal',
}
const NOTHING = {}
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** What this visitor did on the way here. Absent for whoever only scrolled. */
export default function Visit() {
  const counts = useSyncExternalStore(onVisit, visitCounts, () => NOTHING)
  const told = Object.keys(TOLD).filter((what) => counts[what]).map((what) => TOLD[what](counts[what]))
  if (!told.length) return null
  return <p className="visit lead">On the way here you {list.format(told)}. Thank you for playing.</p>
}
