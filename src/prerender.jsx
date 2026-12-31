import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from './App'
import Head from './components/Head'
import { ORIGIN } from './data/site'
import { createI18n } from './i18n'
import { DEFAULT, LOCALES, localPath } from './i18n/locales'

const codes = Object.keys(LOCALES)
const texts = Object.fromEntries(await Promise.all(codes.map(async (locale) => [locale, (await LOCALES[locale].load()).default])))

/** Where a text differs from the English one in shape: a missing or extra key, a list of another length, an empty text. */
function differences(reference, text, at = '') {
  if (typeof reference !== typeof text || Array.isArray(reference) !== Array.isArray(text)) return [at]
  if (typeof reference === 'string') return Boolean(reference) === Boolean(text) ? [] : [at]
  if (typeof reference !== 'object') return []
  return [...new Set([...Object.keys(reference), ...Object.keys(text)])].flatMap((key) => differences(reference[key], text[key], at ? `${at}.${key}` : key))
}
const problems = codes.flatMap((locale) => differences(texts[DEFAULT], texts[locale]).map((at) => `${locale}: ${at}`))
if (problems.length) throw new Error(`Texts that do not match src/i18n/${DEFAULT}.js:\n${problems.join('\n')}`)

export const pages = codes.flatMap((locale) => {
  const i18n = createI18n(locale, texts[locale])
  // The host serves one error page for every address, in English.
  return [...i18n.routes, ...(locale === DEFAULT ? [i18n.notFound] : [])].map((route) => ({
    locale,
    file: route.url === '/' ? 'index.html' : `${route.url.slice(1)}.html`,
    room: route.project?.slug ?? 'arrival',
    head: renderToStaticMarkup(<Head i18n={i18n} route={route} />),
    body: renderToString(<App i18n={i18n} initialPath={route.url} />),
  }))
})

const { routes } = createI18n(DEFAULT, texts[DEFAULT])
export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${codes.flatMap((locale) => routes.map(({ path }) => `  <url>
    <loc>${ORIGIN}${localPath(locale, path)}</loc>
${codes.map((other) => `    <xhtml:link rel="alternate" hreflang="${other}" href="${ORIGIN}${localPath(other, path)}"/>`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}${path}"/>
  </url>`)).join('\n')}
</urlset>
`
