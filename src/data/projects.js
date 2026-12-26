// Projects in display order. `summary` says what it does in at most 120 characters, `part` says what I did.
// `personal` holds the owner's own words: why it exists, the hardest part, what they are proud of. Empty ones are not shown.
// `links` lists only pages that a visitor can open without an account.
import afterfireImage from '../assets/projects/afterfire.webp';
import homelabImage from '../assets/projects/homelab.webp';
import metashapeImage from '../assets/projects/metashape.webp';
import stoneksImage from '../assets/projects/stoneks.webp';

// Shown at the stop, next to the cave, and on the project page. Nicknames only.
export const STONEKS_CREDIT = 'GoldenAlex made most of the map and the graphics, Aletisk the small details, such as chairs and props.'

export const projects = [
  {
    slug: 'afterfire',
    title: 'AfterFire',
    kind: 'Team project, NASA Space Apps Challenge',
    year: '2026',
    summary: 'Uses NASA satellite data to show where a wildfire burned, and what the vegetation did next.',
    part: 'I worked on the backend, the satellite data analysis and the fire explorer.',
    role: 'I was on the team Ash Happens and I am its main contributor by number of commits. I worked on the FastAPI backend, the satellite data analysis and the fire explorer.',
    personal: { why: '', hardest: '', proud: '' },
    tech: ['Python', 'FastAPI', 'React', 'TypeScript', 'Leaflet', 'PostGIS', 'Docker'],
    links: [
      { label: 'Live demo', href: 'https://afterfire-public-demo.vercel.app', type: 'demo' },
      { label: 'Source code', href: 'https://github.com/SimLag012/AfterFire', type: 'github' },
    ],
    image: {
      src: afterfireImage,
      alt: 'Satellite map near Rhodes, Greece, split by a divider: vegetation before the July 2023 fire on the left and after it on the right.',
      width: 1600,
      height: 1000,
      credit: 'Basemap: Esri, Vantor, Earthstar Geographics and the GIS User Community',
    },
    details: {
      overview: [
        'AfterFire is a web app about what comes after a wildfire: where satellites detected it, and what happened to the vegetation in the following months.',
        'Fire detections and vegetation measurements come from different NASA products, and their grids and dates do not match. The app puts them on one map, so you can follow a single fire from start to aftermath.',
        'The online demo is a read-only copy with five saved fires. To run new analyses, install the full application from the repository. AfterFire is an independent project, not a NASA service.',
      ],
      highlights: [
        { title: 'Find a fire', text: 'Filter MODIS and VIIRS detections by date and sensor, and open the events they form.' },
        { title: 'Compare before and after', text: 'Move a divider between two dated vegetation maps of the same ground.' },
        { title: 'Follow the recovery', text: 'Charts compare vegetation after the fire with the same season in earlier years.' },
        { title: 'Check for repeated fires', text: 'See which areas were mapped as burned more than once.' },
      ],
      stack: [
        { name: 'Frontend', text: 'React and TypeScript, with Leaflet maps and Recharts.' },
        { name: 'API', text: 'FastAPI with SQLite, or PostgreSQL and PostGIS.' },
        { name: 'Analysis', text: 'A Python worker that reads data from NASA services and Google Earth Engine.' },
        { name: 'Demo', text: 'A static export of saved results, hosted on Vercel.' },
      ],
    },
  },
  {
    slug: 'metashape',
    title: 'MetaShape',
    kind: 'Desktop app, in development',
    year: '2026',
    summary: 'A desktop app for learning how diet and activity could change body weight, day by day.',
    part: 'I designed and built it on my own.',
    role: 'I designed and built it on my own.',
    personal: { why: '', hardest: '', proud: '' },
    tech: ['Python', 'PySide6', 'SQLite', 'Ollama', 'Google Gemini'],
    links: [{ label: 'Project page', href: 'https://metashape-simulator.vercel.app', type: 'page' }],
    image: {
      src: metashapeImage,
      alt: 'MetaShape forecast for an invented profile, with weight, fat mass and lean mass charts over 120 days.',
      width: 1600,
      height: 1000,
    },
    details: {
      overview: [
        'MetaShape turns published metabolism formulas into something you can play with. Enter a profile, a diet and an activity level, then drag through the forecast day by day.',
        'It is a school project, not a medical tool. The results are rough estimates and can be wrong for a real person. The source code is private.',
      ],
      highlights: [
        { title: 'Daily forecast', text: 'Simulates up to 365 days and shows weight, fat mass, lean mass and energy use.' },
        { title: 'Clear limits', text: 'Refuses to forecast where the model does not apply, for example under 18 or in pregnancy.' },
        { title: 'Optional AI', text: 'Can read a written description of a diet, using a local model or Google Gemini. Everything else works without AI.' },
        { title: 'Reports', text: 'Exports results to PDF, DOCX, HTML and TXT.' },
      ],
      stack: [
        { name: 'Simulation', text: 'Python, based on the Hall et al. (2011) model of body weight change.' },
        { name: 'Interface', text: 'PySide6 (Qt), in English, Italian and Japanese.' },
        { name: 'Storage', text: 'SQLite on the user’s computer.' },
        { name: 'AI', text: 'Ollama for local models, or the Gemini API.' },
      ],
    },
  },
  {
    slug: 'homelab',
    title: 'Homelab',
    kind: 'Personal project, ongoing',
    year: '',
    summary: 'A Debian server at home that runs my own services and connects my hardware projects.',
    part: 'It runs my media, task and password services. Ad blocking for the whole network is planned.',
    role: 'It is my server and I run it. The project is ongoing.',
    personal: { why: '', hardest: '', proud: '' },
    tech: ['Debian', 'Docker', 'Linux', 'Raspberry Pi', 'ESP32'],
    links: [],
    image: {
      src: homelabImage,
      alt: 'Diagram of the homelab. A Debian server with Docker connects to Jellyfin, Vikunja, Bitwarden, a VPN, a Raspberry Pi and an ESP32 camera. Ad blocking is dashed and marked as planned.',
      width: 1600,
      height: 1000,
    },
    details: {
      overview: [
        'The homelab does two jobs: it runs my own services, and it is the bridge between my hardware projects.',
        'On the hardware side it links to a Raspberry Pi, which I use for my own operating system, and to an ESP32 camera.',
      ],
      highlights: [
        { title: 'Media', text: 'Jellyfin.' },
        { title: 'Tasks', text: 'Vikunja.' },
        { title: 'Passwords', text: 'Bitwarden, self-hosted.' },
        { title: 'Remote access', text: 'Over a VPN.' },
        { title: 'Planned', text: 'Ad blocking for the whole network. It is not running yet.' },
      ],
      stack: [
        { name: 'Server', text: 'Debian Linux, with Docker.' },
        { name: 'Hardware', text: 'Raspberry Pi and ESP32.' },
      ],
    },
  },
  {
    slug: 'urban-analyzer',
    title: 'Urban Analyzer',
    kind: 'Hackathon project, 2nd place',
    year: '2025',
    summary: 'A prototype that maps Catania’s city data and uses AI to sort reports from residents.',
    part: 'I built the reports side: I connected the channels outside the app to the backend.',
    role: 'I was a junior developer in the eight-person team Richard Feynman. I built the reports side: I took the channels outside the app, such as Telegram, and integrated them into the backend.',
    personal: { why: '', hardest: '', proud: '' },
    tech: ['Python', 'FastAPI', 'SvelteKit', 'PostGIS', 'Google Gemini', 'Docker'],
    links: [
      {
        label: 'News article (Italian)',
        href: 'https://www.cataniatoday.it/cronaca/catania-hackathon-2025-vincitori.html',
        type: 'article',
      },
    ],
    image: null,
    details: {
      overview: [
        'We started Urban Analyzer for the GreenMindAI hackathon in Catania in May 2025, and it came second. The aim was to help the city use its own map data together with reports from residents.',
        'The source code is not public.',
      ],
      highlights: [
        { title: 'City map', text: 'An interactive map to explore city data layers and send reports.' },
        { title: 'Location searches', text: 'Answers practical questions, such as which waste bins are nearby.' },
        { title: 'Report sorting', text: 'Turns messages from Telegram, email and a form into a location, a problem type and a description.' },
      ],
      stack: [
        { name: 'Frontend', text: 'SvelteKit.' },
        { name: 'API', text: 'FastAPI with a PostGIS database.' },
        { name: 'Data import', text: 'Loads GeoPackage files into PostGIS.' },
        { name: 'Reports', text: 'A Python service that extracts the details with Google Gemini.' },
      ],
    },
  },
  {
    slug: 'stoneks',
    title: 'STONEK’S',
    kind: 'Roblox game, alpha',
    year: 'started around 2025',
    summary: 'An unfinished Roblox alpha about mining. Break rocks with a timing minigame, find minerals with mutations, sell, upgrade.',
    part: 'I wrote all the code, in Luau.',
    role: `I wrote all the code, in Luau. ${STONEKS_CREDIT}`,
    personal: { why: '', hardest: '', proud: '' },
    tech: ['Luau', 'Roblox'],
    links: [],
    image: {
      src: stoneksImage,
      alt: 'The market of STONEK’S from above: striped stalls and a fire at the bottom of a grey brick cave, with a lake behind them.',
      width: 1600,
      height: 1000,
    },
    details: {
      overview: [
        'STONEK’S is set in a huge cave built from bricks. It is an unfinished alpha, and there is no public link at the moment.',
      ],
      highlights: [
        { title: 'Mining', text: 'A small timing minigame decides whether the stone breaks.' },
        { title: 'Minerals', text: 'They come with rarities and mutations.' },
        { title: 'Selling', text: 'The pawn shop buys what you find, and better pickaxes cost money.' },
        { title: 'Quests', text: 'Characters in the cave hand out small quests.' },
      ],
      stack: [],
    },
  },
];
