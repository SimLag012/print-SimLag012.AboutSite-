// The people of the cave. `line` is what they say in the game, word for word and in English in every language; without one, only the name is shown.
// Places and people are named under `cave` in src/i18n/. No names of real people.
// `at` is the middle of their head in the map, `faces` the side from which the visitor meets them, in degrees (0 is +z, 90 is +x), and the order is the order in which "Say hello" goes round.
export const PLACES = [
  {
    id: 'cave',
    people: [
      { id: 'pickaxes', at: [262.5, 5.5, 95.3], faces: 180 },
      { id: 'hammer', at: [360, 5.5, 45], faces: -63 },
      { id: 'pawn', at: [329.7, 5.6, 22.6], faces: -90, line: 'Good morning there, want to sell something?' },
    ],
  },
  {
    id: 'market',
    people: [
      { id: 'tools', at: [429, 9.6, -69], faces: -93, line: 'Listen, don’t tell anyone but, l ordered too much equipment for the construction.' },
      { id: 'fruit', at: [395.1, 7.5, -56.5], faces: 178, line: 'Do ya want to STARVE to death or somethin’? We need to eat to live.' },
      { id: 'lights', at: [386.5, 7.5, -88.6], faces: 37, line: 'uuhh, cuz you need light for da caves, and i mean alot.' },
      { id: 'rocks', at: [403.3, 8.9, -93.8], faces: -7 },
    ],
  },
  {
    id: 'site',
    people: [
      { id: 'count', at: [163.2, 5.9, 11.6], faces: 90, line: 'Some of our stocks are a lot higher than usual.' },
      { id: 'heights', at: [209.8, 5.5, -12.3], faces: 95, line: "That’s easy to explain! I'm extremely afraid of heights." },
      { id: 'break', at: [150.5, 5.5, 32.7], faces: 180, line: 'This is like, my 6th break today.' },
      { id: 'head', at: [189.5, 5.9, 26.3], faces: 90 },
      { id: 'welder', at: [205.8, 4.8, 2.3], faces: 35 },
      { id: 'wheelbarrow', at: [172.8, 5.8, -12.2], faces: 125 },
      { id: 'asleep', at: [149.3, 13.6, 38.5], faces: 165 },
      { id: 'ladder', at: [206.4, 17.3, -19.7], faces: 20 },
    ],
  },
  {
    id: 'house',
    people: [
      { id: 'oldMan', at: [451, 42.2, 56], faces: -90, line: 'Oh, me? Well, I can say that I’m just an old man reading in his humble house…' },
      { id: 'fisher', at: [387.8, 9.6, 23.7], faces: 90 },
    ],
  },
  { id: 'cart', people: [] },
]
