// Public identity, contact links, skills and awards shown on the site.
export const SITE = {
  name: 'Simone Laganà',
  role: 'AI Specialist & Backend Developer',
  location: 'Catania, Italy',
  intro: 'I am a student. I build backends, data tools and apps that use AI models, and I run a server at home.',
  githubUrl: 'https://github.com/SimLag012',
  linkedinUrl: 'https://www.linkedin.com/in/simone-lagana',
  // Leave empty to publish no address.
  email: '',
};

export const SKILLS = [
  { group: 'Languages', items: ['Python', 'TypeScript', 'Luau', 'QML'] },
  { group: 'Backend and data', items: ['FastAPI', 'PostgreSQL', 'PostGIS', 'SQLite'] },
  { group: 'Interfaces', items: ['React', 'PySide6', 'Leaflet'] },
  { group: 'AI', items: ['Ollama', 'Google Gemini', 'MCP servers'] },
  { group: 'Systems', items: ['Linux', 'Docker', 'Git'] },
];

export const AWARDS = [
  {
    title: '2nd place, GreenMindAI Hackathon',
    detail: 'Catania, with Team Richard Feynman',
    date: 'May 2025',
  },
  {
    title: '1st place, Problem Solving Olympics (OPS)',
    detail: 'Cesena, with Team Stellar',
    date: 'April 2025',
  },
];

export const ABOUT = [
  'I study at I.I.S. Marconi - Mangano in Catania and write mostly Python. My main project is AfterFire, built with a team for the NASA Space Apps Challenge 2026.',
  'I also build MCP servers, which let AI assistants use other software, and tools that run AI models on my own computer.',
];
