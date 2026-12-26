import { projects } from './data/projects'
import { SITE } from './data/site'

export const routes = [
  {
    path: '/',
    title: `${SITE.name}, ${SITE.role}`,
    description: `${SITE.name}, ${SITE.role} in ${SITE.location}. ${SITE.intro}`,
  },
  ...projects.map((project) => ({
    path: `/work/${project.slug}`,
    title: `${project.title} | ${SITE.name}`,
    description: project.summary,
    project,
  })),
]

export const notFound = {
  path: '/404',
  title: `Page not found | ${SITE.name}`,
  description: 'This page does not exist.',
  noindex: true,
}

export const findRoute = (path) => routes.find((route) => route.path === path) ?? notFound
