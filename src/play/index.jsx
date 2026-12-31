import { useI18n } from '../i18n'
import AfterFire from './AfterFire'
import Homelab from './Homelab'
import MetaShape from './MetaShape'
import Stoneks from './Stoneks'
import UrbanAnalyzer from './UrbanAnalyzer'

const PLAYS = {
  afterfire: AfterFire,
  metashape: MetaShape,
  homelab: Homelab,
  'urban-analyzer': UrbanAnalyzer,
  stoneks: Stoneks,
}

export default function Play({ slug }) {
  const Component = PLAYS[slug], { t } = useI18n()
  return <Component slug={slug} cue={t.cues[slug]} />
}
