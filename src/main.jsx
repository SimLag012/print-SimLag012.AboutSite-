import { LOCALES, splitPath } from './i18n/locales'

// The build renders every page to HTML. React takes over only when the 3D scene runs;
// the still page works as plain HTML and never downloads React or three.js.
const root = document.getElementById('root')
const { classList } = document.documentElement

if (import.meta.env.DEV || classList.contains('scene')) {
  const { pathname } = window.location, { locale } = splitPath(pathname)
  document.documentElement.lang = locale
  Promise.all([import('react-dom/client'), import('./App'), import('./i18n'), LOCALES[locale].load()])
    .then(([{ createRoot, hydrateRoot }, { default: App }, { createI18n }, { default: text }]) => {
      const app = <App i18n={createI18n(locale, text)} initialPath={pathname} />
      if (import.meta.env.DEV) createRoot(root).render(app)
      else hydrateRoot(root, app)
    })
    .catch(() => classList.remove('scene'))
}
