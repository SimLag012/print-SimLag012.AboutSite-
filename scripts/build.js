// Builds the assets, then renders every route to its own HTML file in dist/.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

const dist = resolve('dist')
const ssrDir = resolve('node_modules/.prerender')

await build()
await build({ logLevel: 'warn', build: { ssr: 'src/prerender.jsx', outDir: ssrDir, copyPublicDir: false } })

const template = await readFile(resolve(dist, 'index.html'), 'utf8')
const { pages, sitemap } = await import(pathToFileURL(resolve(ssrDir, 'prerender.js')))

for (const { locale, file, room, head, body } of pages) {
  const target = resolve(dist, file)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, template
    .replace('<html lang="en"', `<html lang="${locale}"`)
    .replace('data-room="arrival"', `data-room="${room}"`)
    .replace('<!--head-->', () => head)
    .replace('<!--body-->', () => body))
}
await writeFile(resolve(dist, 'sitemap.xml'), sitemap)
await rm(ssrDir, { recursive: true })
console.log(`Rendered ${pages.length} pages: ${pages.map(({ file }) => file).join(', ')}`)
