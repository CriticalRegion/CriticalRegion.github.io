// The route, best project first. Move a line to move a room.
// file: js/places/<file>.js   way: js/ways/<way>.js, the journey OUT of this room into the next one.
// colour is the room's one main light. size is how big Dot is there, in metres, when it is a plain drop.
export const PLAN = [
  { id: 'roof',        file: 'roof',      way: 'race',      title: 'The roof',            colour: '#ff2a12', size: .22, shape: 'drop' },
  { id: 'aftershock',  file: 'blocks',    way: 'latch',     title: 'The twelve blocks',   colour: '#ff8a2a', size: .24, shape: 'light' },
  { id: 'voicevector', file: 'tower',     way: 'splash',    title: 'The tower',           colour: '#2f7bff', size: .26, shape: 'aircraft' },
  { id: 'callit',      file: 'stadium',   way: 'volley',    title: 'The stadium',         colour: '#f4f8ff', size: .28, shape: 'runner' },
  { id: 'clawback',    file: 'claw',      way: 'tubes',     title: 'The claw',            colour: '#8fdcff', size: .32, shape: 'claw' },
  { id: 'eeg',         file: 'sleeper',   way: 'trolley',   title: 'The sleeper',         colour: '#4fe0b8', size: .45, shape: 'wave' },
  { id: 'frontline',   file: 'desk',      way: 'glider',    title: 'The night desk',      colour: '#ffd9a0', size: .50, shape: 'hand' },
  { id: 'iris',        file: 'barber',    way: 'mirrors',   title: 'The all-night barber', colour: '#ffb48a', size: .55, shape: 'bottles' },
  { id: 'regime',      file: 'gate',      way: 'surf',      title: 'The flood gate',      colour: '#9fb2bf', size: .60, shape: 'wall' },
  { id: 'kinetic',     file: 'ring',      way: 'punch',     title: 'The ring',            colour: '#ff2418', size: .90, shape: 'fist' },
  { id: 'delay',       file: 'platform',  way: 'rail',      title: 'The last platform',   colour: '#ffb02e', size: 1.0, shape: 'rail' },
  { id: 'copilot',     file: 'sealed',    way: 'magnet',    title: 'The sealed room',     colour: '#ffffff', size: 1.1, shape: 'block' },
  { id: 'hnn',         file: 'loom',      way: 'silk',      title: 'The loom',            colour: '#9a6bff', size: 1.5, shape: 'sheet' },
  { id: 'aivshi',      file: 'booths',    way: 'toss',      title: 'The booths',          colour: '#ff5c9a', size: 1.7, shape: 'stranger' },
  { id: 'wealth',      file: 'coins',     way: 'drain',     title: 'The coin hall',       colour: '#e0a040', size: 2.2, shape: 'coins' },
  { id: 'redacted',    file: 'bunker',    way: 'rise',      title: 'Not on the map',      colour: '#b8d84a', size: 2.0, shape: 'puddle' },
  { id: 'home',        file: 'home',      way: null,        title: 'Home',                colour: '#ff7a30', size: 2.2, shape: 'person' },
];
// ?try=roof:surf plays js/ways/surf.js as the journey out of the roof, without changing the route. For whoever is making a new one.
if (typeof location !== 'undefined') for (const t of new URLSearchParams(location.search).getAll('try')) { const [id, way] = t.split(':'), p = PLAN.find(q => q.id === id); if (p && /^[a-z]+$/.test(way || '')) p.way = way; }
export const at = id => PLAN.findIndex(p => p.id === id);
