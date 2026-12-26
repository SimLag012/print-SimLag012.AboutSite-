// The people of the cave. `line` is what they say in the game, word for word; without one, only `name` is shown. No names of real people.
// `at` is the middle of their head in the map, `faces` the side from which the visitor meets them, in degrees (0 is +z, 90 is +x), and the order is the order in which "Say hello" goes round.
export const PLACES = [
  {
    name: 'Cave',
    people: [
      { name: 'The pickaxe seller', at: [262.5, 5.5, 95.3], faces: 180 },
      { name: 'A worker who lost a hammer', at: [360, 5.5, 45], faces: -63 },
      { name: 'The pawn dealer', at: [329.7, 5.6, 22.6], faces: -90, line: 'Good morning there, want to sell something?' },
    ],
  },
  {
    name: 'Market',
    people: [
      { name: 'The tool seller', at: [429, 9.6, -69], faces: -93, line: 'Listen, don’t tell anyone but, l ordered too much equipment for the construction.' },
      { name: 'The fruit seller', at: [395.1, 7.5, -56.5], faces: 178, line: 'Do ya want to STARVE to death or somethin’? We need to eat to live.' },
      { name: 'The light seller', at: [386.5, 7.5, -88.6], faces: 37, line: 'uuhh, cuz you need light for da caves, and i mean alot.' },
      { name: 'The rock seller', at: [403.3, 8.9, -93.8], faces: -7 },
    ],
  },
  {
    name: 'Building site',
    people: [
      { name: 'The worker who keeps count', at: [163.2, 5.9, 11.6], faces: 90, line: 'Some of our stocks are a lot higher than usual.' },
      { name: 'A worker looking up', at: [209.8, 5.5, -12.3], faces: 95, line: "That’s easy to explain! I'm extremely afraid of heights." },
      { name: 'A worker on a break', at: [150.5, 5.5, 32.7], faces: 180, line: 'This is like, my 6th break today.' },
      { name: 'The head worker', at: [189.5, 5.9, 26.3], faces: 90 },
      { name: 'The welder', at: [205.8, 4.8, 2.3], faces: 35 },
      { name: 'A worker with a full wheelbarrow', at: [172.8, 5.8, -12.2], faces: 125 },
      { name: 'A worker asleep on the wood', at: [149.3, 13.6, 38.5], faces: 165 },
      { name: 'A worker on the ladder', at: [206.4, 17.3, -19.7], faces: 20 },
    ],
  },
  {
    name: 'Old Man’s house',
    people: [
      { name: 'The Old Man', at: [451, 42.2, 56], faces: -90, line: 'Oh, me? Well, I can say that I’m just an old man reading in his humble house…' },
      { name: 'The fisher', at: [387.8, 9.6, 23.7], faces: 90 },
    ],
  },
  { name: 'Ride a cart', people: [] },
]
