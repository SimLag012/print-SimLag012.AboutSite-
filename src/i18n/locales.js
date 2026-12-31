// The languages of the site. English has no prefix, so the addresses that were shared before still work.
// `tag` decides how dates and numbers are written.
export const LOCALES = {
  en: { name: 'English', tag: 'en-GB', load: () => import('./en') },
  it: { name: 'Italiano', tag: 'it-IT', load: () => import('./it') },
  es: { name: 'Español', tag: 'es-ES', load: () => import('./es') },
  fr: { name: 'Français', tag: 'fr-FR', load: () => import('./fr') },
  de: { name: 'Deutsch', tag: 'de-DE', load: () => import('./de') },
}
export const DEFAULT = 'en'

/** '/work/homelab' in Italian is '/it/work/homelab', and home is '/it'. */
export const localPath = (locale, path) => (locale === DEFAULT ? path : `/${locale}${path.replace(/^\/(?=#|$)/, '')}`)

/** The language of an address, and the address without it. */
export function splitPath(pathname) {
  const [, first] = pathname.split('/')
  const locale = first !== DEFAULT && Object.hasOwn(LOCALES, first) ? first : DEFAULT
  return { locale, path: locale === DEFAULT ? pathname : pathname.slice(first.length + 1) || '/' }
}
