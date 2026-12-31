import { createContext, useContext } from 'react'
import { localizeProjects } from '../data/projects'
import { SITE } from '../data/site'
import { LOCALES, localPath } from './locales'

/** Everything a page needs in one language: its texts, projects and routes, and how dates and numbers are written. */
export function createI18n(locale, t) {
  const { tag } = LOCALES[locale]
  const to = (path) => localPath(locale, path)
  const projects = localizeProjects(locale, t)
  const routes = [
    { path: '/', home: true, title: `${SITE.name}, ${t.site.role}`, description: `${SITE.name}, ${t.site.role}, ${t.site.location}. ${t.site.intro}` },
    ...projects.map((project) => ({ path: `/work/${project.slug}`, title: `${project.title} | ${SITE.name}`, description: project.summary, project })),
  ].map((route) => ({ ...route, url: to(route.path) }))
  const notFound = { path: '/404', url: '/404', title: `${t.notFound.title} | ${SITE.name}`, description: t.notFound.description, noindex: true }
  const list = new Intl.ListFormat(tag, { type: 'conjunction' })

  return {
    locale, t, to, projects, routes, notFound,
    findRoute: (pathname) => routes.find(({ url }) => url === pathname) ?? notFound,
    number: (value, digits = 0) => value.toLocaleString(tag, { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    /** `date` is YYYY-MM-DD. */
    date: (date, month = 'long') => new Date(date + 'T00:00:00Z').toLocaleDateString(tag, { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }),
    list: (items) => list.format(items),
  }
}

export const I18n = createContext(null)
export const useI18n = () => useContext(I18n)
