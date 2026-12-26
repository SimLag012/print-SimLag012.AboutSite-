// The build renders every page to HTML. React takes over only when the 3D scene runs;
// the still page works as plain HTML and never downloads React or three.js.
const root = document.getElementById('root')
const { classList } = document.documentElement

if (import.meta.env.DEV || classList.contains('scene')) {
  Promise.all([import('react-dom/client'), import('./App')])
    .then(([{ createRoot, hydrateRoot }, { default: App }]) => {
      const app = <App initialPath={window.location.pathname} />
      if (import.meta.env.DEV) createRoot(root).render(app)
      else hydrateRoot(root, app)
    })
    .catch(() => classList.remove('scene'))
}
