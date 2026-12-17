/** Padlet-style anonymous aliases. Must stay in sync with backend/pseudonyms.py */

const ADJECTIVES = [
  'Amber', 'Brave', 'Bright', 'Calm', 'Cheerful', 'Clever', 'Cosmic', 'Cozy',
  'Dapper', 'Daring', 'Dreamy', 'Eager', 'Gentle', 'Gleaming', 'Happy', 'Jolly',
  'Lucky', 'Merry', 'Mighty', 'Nimble', 'Peppy', 'Playful', 'Polar', 'Quick',
  'Quiet', 'Radiant', 'Rusty', 'Sunny', 'Swift', 'Tiny', 'Velvet', 'Witty',
] as const

const NOUNS = [
  'Alpaca', 'Badger', 'Beaver', 'Bluebird', 'Cactus', 'Chipmunk', 'Clover', 'Crane',
  'Dolphin', 'Dragon', 'Falcon', 'Fern', 'Firefly', 'Fox', 'Gecko', 'Heron',
  'Ibex', 'Jaguar', 'Koala', 'Llama', 'Maple', 'Narwhal', 'Otter', 'Owl',
  'Panda', 'Penguin', 'Puffin', 'Quail', 'Raven', 'Seal', 'Sparrow', 'Turtle',
] as const

function fnv1a(seed: string): number {
  let value = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index)
    value = Math.imul(value, 16777619) >>> 0
  }
  return value >>> 0
}

/** Deterministic adjective+noun alias for a browser participant id. */
export function cutePseudonym(seed: string): string {
  const value = fnv1a(seed || 'guest')
  const adjective = ADJECTIVES[value % ADJECTIVES.length]
  const noun = NOUNS[Math.floor(value / ADJECTIVES.length) % NOUNS.length]
  return `${adjective} ${noun}`
}
