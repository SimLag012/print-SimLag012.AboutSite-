// The Urban Analyzer demo: invented reports and a few keyword rules that stand in for the AI model of the prototype.
export const CHANNELS = ['Telegram', 'Email', 'Form']

export const EXAMPLES = [
  'The bins in Via Etnea have been full for three days.',
  'There is a deep hole in the road in Via Plebiscito, scooters keep swerving.',
  'The street light in Piazza Dante is broken, it is very dark at night.',
  'Water is leaking onto the pavement in Corso Italia since this morning.',
]

const TYPES = [
  ['Waste', /\b(bins?|rubbish|garbage|trash|waste|litter)\b/i],
  ['Road damage', /\b(potholes?|holes?|asphalt|road|pavement is broken)\b/i],
  ['Street lighting', /\b(lights?|lamps?|dark)\b/i],
  ['Water leak', /\b(water|leak\w*|flood\w*|pipes?)\b/i],
  ['Trees and parks', /\b(trees?|branch\w*|parks?|grass)\b/i],
  ['Noise', /\b(nois\w+|loud|music)\b/i],
]
const PLACE = /\b(?:[Vv]ia|[Vv]iale|[Pp]iazza|[Cc]orso|[Ll]argo|[Vv]icolo)(?:\s+(?:[A-ZÀ-Ý][\wà-ÿ']*|di|del|della|dei))+/u

/** Place, type and description of a report. A field that the rules cannot find is null. */
export function readReport(text) {
  // The first word that matches decides: "water on the road" is a leak.
  const found = TYPES.map(([type, words]) => ({ type, at: text.search(words) })).filter(({ at }) => at >= 0)
  const place = text.match(PLACE)?.[0].replace(/\s+(di|del|della|dei)$/, '') ?? null
  return {
    place,
    type: found.sort((a, b) => a.at - b.at)[0]?.type ?? null,
    description: text.trim().replace(/\s+/g, ' '),
  }
}
