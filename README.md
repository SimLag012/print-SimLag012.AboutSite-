# Personal site of Simone Laganà

The source of <https://simlag012-about-site.vercel.app>, built with React, Vite and three.js.
The build renders every page to static HTML. The 3D scene is a layer on top, and the text stays readable without it.

## Run it locally

You need Node.js 22.13 or later in the 22 series, or a newer release.

```sh
git clone https://github.com/SimLag012/print-SimLag012.AboutSite-.git
cd print-SimLag012.AboutSite-
npm ci
npm run dev
```

## Check and build

```sh
npm run lint
npm run build
npm run preview
```

The build goes to `dist/`, and `preview` serves it locally.

## Edit the content

- `src/data/site.js`: name, role, introduction, links, skills, awards and the About text. While `email` is empty, the site shows no address.
- `src/data/projects.js`: the projects, in display order. Add a link only if visitors can open it without an account.
- `personal` in `src/data/projects.js`: `why`, `hardest` and `proud` hold the owner's own words. An empty one is not shown.
- `src/data/homelab.js`, `src/data/reports.js`: the services of the homelab and the example reports of the Urban Analyzer demo.
- `src/data/rhodes.json`, `src/data/forecast.json`: generated from saved AfterFire results and from the engine of MetaShape. Do not edit them by hand.
- `src/assets/body/`, `src/assets/stoneks/cave.bin`: gzip files with the figures of MetaShape and the blocks of the STONEK'S cave. Tools in the notes make them.
- `src/play/`: what a visitor can do at each project. `src/world/play.js` is the side of the glass.
- `src/index.css`: the colours of every room are at the top, one line per project slug.
- `src/assets/stills/<slug>.webp`: frames of the glass for the still page. A missing frame leaves the plain room colour.
- `src/assets/projects/`: project screenshots as 1600 x 1000 WebP, with the important content away from the edges. A project without one has `image: null`. `homelab.svg` is the source of `homelab.webp`.
- `public/sitemap.xml`: add or remove a line when a project is added or removed.
- `public/og.jpg`: the 1200 x 630 image shown when the site is shared.

If the domain changes, update it in `src/components/Head.jsx`, `public/robots.txt` and `public/sitemap.xml`.

## Credits

The map in the AfterFire screenshot uses imagery from Esri, Vantor, Earthstar Geographics and the GIS User Community.
The photos of Rhodes are NASA HLS scenes from the GIBS service and contain modified Copernicus Sentinel data 2023-2024. The figures and coloured cells come from the public demo of AfterFire.
The font is Geologica. Its license is in `src/assets/fonts/`.
