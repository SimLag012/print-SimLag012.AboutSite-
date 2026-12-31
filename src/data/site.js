// Public identity, contact links and skills. The texts are in src/i18n/, one file per language.
export const ORIGIN = 'https://simlag012-about-site.vercel.app'

export const SITE = {
  name: 'Simone Laganà',
  githubUrl: 'https://github.com/SimLag012',
  linkedinUrl: 'https://www.linkedin.com/in/simone-lagana',
  // Leave empty to publish no address.
  email: '',
}

/** Groups are keys of `about.skills` in the texts. A function takes the texts. */
export const SKILLS = [
  { group: 'languages', items: ['Python', 'TypeScript', 'Luau', 'QML'] },
  { group: 'backend', items: ['FastAPI', 'PostgreSQL', 'PostGIS', 'SQLite'] },
  { group: 'interfaces', items: ['React', 'PySide6', 'Leaflet'] },
  { group: 'ai', items: ['Ollama', 'Google Gemini', (t) => t.about.mcp] },
  { group: 'systems', items: ['Linux', 'Docker', 'Git'] },
]
