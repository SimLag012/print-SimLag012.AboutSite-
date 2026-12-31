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

- `src/i18n/en.js`, `it.js`, `es.js`, `fr.js`, `de.js`: every text of the site, one file per language with the same keys. The build stops when a text is missing in one of them.
- `src/data/site.js`: address of the site, name, links and skills. While `email` is empty, the site shows no address.
- `src/data/projects.js`: the projects, in display order. Add a link only if visitors can open it without an account.
- `personal: { why, hardest, proud }` in a project of `src/i18n/`: the owner's own words. It is optional; when one language has it, all need it.
- `src/data/homelab.js`: the order of the services of the homelab.
- `src/data/rhodes.json`, `src/data/forecast.json`: generated from saved AfterFire results and from the engine of MetaShape. Do not edit them by hand.
- `src/assets/body/`, `src/assets/stoneks/cave.bin`: gzip files with the figures of MetaShape and the blocks of the STONEK'S cave. Tools in the notes make them.
- `src/play/`: what a visitor can do at each project. `src/world/play.js` is the side of the glass.
- `src/index.css`: the colours of every room are at the top, one line per project slug.
- `src/assets/stills/<slug>.webp`: frames of the glass for the still page. A missing frame leaves the plain room colour.
- `src/assets/projects/`: project screenshots as 1600 x 1000 WebP, with the important content away from the edges. A project without one has `image: null`. `homelab.svg` is the source of `homelab-<language>.webp`, with its words translated.
- `public/og.jpg`: the 1200 x 630 image shown when the site is shared.

If the domain changes, update it in `src/data/site.js` and `public/robots.txt`.

## Languages

English has no prefix, the others are at `/it`, `/es`, `/fr` and `/de`. Every page opens in the language of the device, or in the one picked at the foot of the page, and in English when there is no match. Search engines read each address as it is.
To add a language: a text file and a `homelab-<language>.webp`, a line in `src/i18n/locales.js`, and its code in the script of `index.html`. The build writes the pages, the `hreflang` links and `sitemap.xml`.

## Credits

The map in the AfterFire screenshot uses imagery from Esri, Vantor, Earthstar Geographics and the GIS User Community.
The photos of Rhodes are NASA HLS scenes from the GIBS service and contain modified Copernicus Sentinel data 2023-2024. The figures and coloured cells come from the public demo of AfterFire.
The font is Geologica. Its license is in `src/assets/fonts/`.
