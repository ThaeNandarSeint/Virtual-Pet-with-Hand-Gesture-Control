export type SpeciesId = 'cat' | 'dog' | 'rabbit' | 'panda' | 'penguin';

export type QuirkId = 'spin' | 'hop' | 'dance' | 'yawn' | 'flop' | 'wiggle' | 'sneeze';

export interface Personality {
  /** one-line description shown in the picker */
  summary: string;
  traits: string[];
  /** multipliers on passive stat changes */
  hungerRate: number;
  energyDrain: number;
  happinessDecay: number;
  /** how much petting / attention is worth */
  affection: number;
  /** 0..1 – chance to *not* feel like playing when asked (cats!) */
  aloofness: number;
  /** petting speed (px/s) that startles the pet – lower = shyer */
  startleSpeed: number;
  /** movement speed multiplier */
  agility: number;
  /** below this energy the pet dozes off on its own */
  sleepThreshold: number;
  /** wanders to a new spot every N..2N seconds */
  wanderEvery: number;
  quirks: QuirkId[];
}

export interface SpeciesDef {
  id: SpeciesId;
  label: string;
  emoji: string;
  defaultName: string;
  personality: Personality;
  loves: string[];
  dislikes: string[];
  lines: {
    greet: string[];
    happy: string[];
    sad: string[];
    hungry: string[];
    bored: string[];
    notInterested: string[];
    sleepy: string[];
  };
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  cat: {
    id: 'cat',
    label: 'Cat',
    emoji: '🐱',
    defaultName: 'Mochi',
    personality: {
      summary: 'Independent, a bit lazy, playful when interested.',
      traits: ['Independent', 'Lazy', 'Curious'],
      hungerRate: 1,
      energyDrain: 1.1,
      happinessDecay: 0.8,
      affection: 0.9,
      aloofness: 0.3,
      startleSpeed: 1500,
      agility: 1.1,
      sleepThreshold: 25,
      wanderEvery: 10,
      quirks: ['spin', 'yawn', 'flop', 'wiggle'],
    },
    loves: ['fish', 'milk'],
    dislikes: ['carrot', 'bamboo', 'apple'],
    lines: {
      greet: ['Mrrp.', 'Oh. It\'s you. Hi.'],
      happy: ['Purrrr…', 'Acceptable.', 'Prrrt!'],
      sad: ['Hmph.', 'Nobody pets me…'],
      hungry: ['Feed me. Now.', 'My bowl is a void.'],
      bored: ['*knocks something off a table*'],
      notInterested: ['Not now, human.', '*licks paw instead*'],
      sleepy: ['*yaaawn*'],
    },
  },
  dog: {
    id: 'dog',
    label: 'Dog',
    emoji: '🐶',
    defaultName: 'Biscuit',
    personality: {
      summary: 'Loyal, energetic, loves attention.',
      traits: ['Loyal', 'Energetic', 'Clingy'],
      hungerRate: 1.2,
      energyDrain: 1,
      happinessDecay: 1.3,
      affection: 1.4,
      aloofness: 0,
      startleSpeed: 2200,
      agility: 1.25,
      sleepThreshold: 15,
      wanderEvery: 6,
      quirks: ['spin', 'hop', 'wiggle', 'sneeze'],
    },
    loves: ['meat', 'cookie'],
    dislikes: ['carrot', 'bamboo'],
    lines: {
      greet: ['WOOF! You\'re here!!', 'Best day EVER!'],
      happy: ['Woof woof!', 'I love you!!', '*tail goes brrrr*'],
      sad: ['*whimper*', 'Did I do something wrong?'],
      hungry: ['Is it dinner? It\'s dinner, right?'],
      bored: ['Play with meeee', '*brings you a sock*'],
      notInterested: ['Maybe later?'],
      sleepy: ['*snores loudly*'],
    },
  },
  rabbit: {
    id: 'rabbit',
    label: 'Rabbit',
    emoji: '🐰',
    defaultName: 'Clover',
    personality: {
      summary: 'Shy, curious, loves carrots.',
      traits: ['Shy', 'Curious', 'Gentle'],
      hungerRate: 1.1,
      energyDrain: 0.9,
      happinessDecay: 1,
      affection: 1.1,
      aloofness: 0.1,
      startleSpeed: 900,
      agility: 1.15,
      sleepThreshold: 20,
      wanderEvery: 8,
      quirks: ['hop', 'hop', 'wiggle', 'sneeze'],
    },
    loves: ['carrot', 'apple'],
    dislikes: ['meat', 'fish', 'milk'],
    lines: {
      greet: ['*nose wiggle*', 'H-hi…'],
      happy: ['*binky!*', 'Hehe!'],
      sad: ['*hides ears*', 'So lonely…'],
      hungry: ['Carrot…? Please?'],
      bored: ['*thumps foot*'],
      notInterested: ['Eep, too much!'],
      sleepy: ['*curls into a ball*'],
    },
  },
  panda: {
    id: 'panda',
    label: 'Panda',
    emoji: '🐼',
    defaultName: 'Dumpling',
    personality: {
      summary: 'Sleepy, playful, loves bamboo.',
      traits: ['Sleepy', 'Playful', 'Chill'],
      hungerRate: 1.3,
      energyDrain: 1.4,
      happinessDecay: 0.8,
      affection: 1,
      aloofness: 0.15,
      startleSpeed: 1800,
      agility: 0.8,
      sleepThreshold: 35,
      wanderEvery: 14,
      quirks: ['flop', 'yawn', 'spin', 'flop'],
    },
    loves: ['bamboo', 'apple'],
    dislikes: ['fish', 'milk'],
    lines: {
      greet: ['Oh, hey… *yawn*', 'Hiii~'],
      happy: ['*happy roll*', 'Nom life is good.'],
      sad: ['*sad bamboo noises*'],
      hungry: ['Bamboo o\'clock?'],
      bored: ['*rolls over dramatically*'],
      notInterested: ['Five more minutes…'],
      sleepy: ['Zzz… bamboo… zzz'],
    },
  },
  penguin: {
    id: 'penguin',
    label: 'Penguin',
    emoji: '🐧',
    defaultName: 'Pebble',
    personality: {
      summary: 'Funny, energetic, loves fish.',
      traits: ['Funny', 'Energetic', 'Waddly'],
      hungerRate: 1.1,
      energyDrain: 1.1,
      happinessDecay: 1,
      affection: 1.1,
      aloofness: 0.05,
      startleSpeed: 1600,
      agility: 0.95,
      sleepThreshold: 18,
      wanderEvery: 7,
      quirks: ['dance', 'dance', 'wiggle', 'hop'],
    },
    loves: ['fish', 'sushi'],
    dislikes: ['carrot', 'cookie', 'bamboo'],
    lines: {
      greet: ['Noot noot!', '*happy flapping*'],
      happy: ['Noot!!', '*slides on belly*'],
      sad: ['*sad waddle*'],
      hungry: ['Fish. Fish. FISH.'],
      bored: ['*waddles in circles*'],
      notInterested: ['Noot… no.'],
      sleepy: ['*tucks beak*'],
    },
  },
};

export const SPECIES_LIST = Object.values(SPECIES);

export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
