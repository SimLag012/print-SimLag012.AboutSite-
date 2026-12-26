import AfterFire from './AfterFire'
import Homelab from './Homelab'
import MetaShape from './MetaShape'
import Stoneks from './Stoneks'
import UrbanAnalyzer from './UrbanAnalyzer'

// The cue is the invitation on the glass.
const PLAYS = {
  afterfire: [AfterFire, 'Light the leaf'],
  metashape: [MetaShape, 'Drag through the year'],
  homelab: [Homelab, 'Wake a slab'],
  'urban-analyzer': [UrbanAnalyzer, 'Send a report'],
  stoneks: [Stoneks, 'Strike the crystal'],
}

export default function Play({ slug }) {
  const [Component, cue] = PLAYS[slug]
  return <Component slug={slug} cue={cue} />
}
