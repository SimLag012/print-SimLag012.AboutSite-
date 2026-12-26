import { useState } from 'react'
import Footer from './components/Footer'
import Header from './components/Header'
import Stage from './components/Stage'
import { useSceneRouter } from './hooks/useSceneRouter'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import Project from './pages/Project'
import { findRoute } from './routes'

/*
  Without the scene, each URL is its own page. With the scene, Home stays mounted because its
  scroll position drives the camera, and a project opens on top of it.
*/
export default function App({ initialPath }) {
  const { path, scene, leaveScene } = useSceneRouter(initialPath)
  const route = findRoute(path)
  const covered = scene && Boolean(route.project)
  // A closed project stays until it has gone back into its glass.
  const [shown, setShown] = useState(route.project)
  if (route.project && route.project !== shown) setShown(route.project)
  const project = route.project ?? (scene ? shown : null)

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {scene && <Stage slug={route.project?.slug} onFail={leaveScene} />}
      <Header />
      <main id="main">
        {(scene || route.path === '/') && <Home inert={covered} />}
        {project && <Project key={project.slug} project={project} leaving={!route.project} onLeft={() => setShown(null)} />}
        {route.noindex && <NotFound />}
      </main>
      <Footer inert={covered} />
    </>
  )
}
