// Projects in display order: what is the same in every language. The texts are under `projects` in src/i18n/.
// `links` lists only pages that a visitor can open without an account. An address can differ by language.
import afterfireImage from '../assets/projects/afterfire.webp'
import metashapeImage from '../assets/projects/metashape.webp'
import stoneksImage from '../assets/projects/stoneks.webp'

// The diagram of the homelab has words in it, so there is one per language.
const homelabImages = import.meta.glob('../assets/projects/homelab-*.webp', { eager: true, import: 'default' })

const PROJECTS = [
  {
    slug: 'afterfire',
    title: 'AfterFire',
    tech: ['Python', 'FastAPI', 'React', 'TypeScript', 'Leaflet', 'PostGIS', 'Docker'],
    links: [
      { type: 'demo', href: 'https://afterfire-public-demo.vercel.app' },
      { type: 'github', href: 'https://github.com/SimLag012/AfterFire' },
    ],
    image: () => afterfireImage,
  },
  {
    slug: 'metashape',
    title: 'MetaShape',
    tech: ['Python', 'PySide6', 'SQLite', 'Ollama', 'Google Gemini'],
    links: [{ type: 'page', href: 'https://metashape-simulator.vercel.app', it: 'https://metashape-simulator.vercel.app/it' }],
    image: () => metashapeImage,
  },
  {
    slug: 'homelab',
    title: 'Homelab',
    tech: ['Debian', 'Docker', 'Linux', 'Raspberry Pi', 'ESP32'],
    links: [],
    image: (locale) => homelabImages[`../assets/projects/homelab-${locale}.webp`],
  },
  {
    slug: 'urban-analyzer',
    title: 'Urban Analyzer',
    tech: ['Python', 'FastAPI', 'SvelteKit', 'PostGIS', 'Google Gemini', 'Docker'],
    links: [{ type: 'article', href: 'https://www.cataniatoday.it/cronaca/catania-hackathon-2025-vincitori.html' }],
  },
  {
    slug: 'stoneks',
    title: 'STONEK’S',
    tech: ['Luau', 'Roblox'],
    links: [],
    image: () => stoneksImage,
  },
]

export const localizeProjects = (locale, t) => PROJECTS.map(({ slug, title, tech, links, image }) => ({
  slug,
  title,
  tech,
  ...t.projects[slug],
  links: links.map((link) => ({ label: t.project.links[link.type], href: link[locale] ?? link.href })),
  image: image ? { src: image(locale), alt: t.projects[slug].alt, credit: t.projects[slug].credit, width: 1600, height: 1000 } : null,
}))
