// The Urban Analyzer demo: a few keyword rules that stand in for the AI model of the prototype.
// The invented reports and the keywords are under `reports` in src/i18n/.
const PLACE = /(?<!\p{L})(?:[Vv]ia|[Vv]iale|[Pp]iazza|[Cc]orso|[Ll]argo|[Vv]icolo)(?:\s+(?:[A-ZÀ-Ý][\wà-ÿ']*|di|del|della|dei))+/u

const find = (text, words) => text.search(new RegExp(`(?<!\\p{L})(?:${words.replaceAll('*', '\\p{L}*').replaceAll(' ', '|')})(?!\\p{L})`, 'iu'))

/** Place, type (a key of `types`) and description of a report. A field that the rules cannot find is null. */
export function readReport(text, words) {
  // The first word that matches decides: "water on the road" is a leak.
  const found = Object.keys(words).map((type) => ({ type, at: find(text, words[type]) })).filter(({ at }) => at >= 0)
  return {
    place: text.match(PLACE)?.[0].replace(/\s+(di|del|della|dei)$/, '') ?? null,
    type: found.sort((a, b) => a.at - b.at)[0]?.type ?? null,
    description: text.trim().replace(/\s+/g, ' '),
  }
}
