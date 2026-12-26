import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from './App'
import Head from './components/Head'
import { notFound, routes } from './routes'

export const pages = [...routes, notFound].map((route) => ({
  file: route.path === '/' ? 'index.html' : `${route.path.slice(1)}.html`,
  room: route.project?.slug ?? 'arrival',
  head: renderToStaticMarkup(<Head {...route} />),
  body: renderToString(<App initialPath={route.path} />),
}))
