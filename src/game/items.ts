import type { SpeciesId } from './species';

export interface FoodDef {
  id: string;
  label: string;
  emoji: string;
  /** how much it fills the tummy */
  fill: number;
  happiness: number;
  health: number;
  price: number;
}

export const FOODS: FoodDef[] = [
  { id: 'fish', label: 'Fish', emoji: '🐟', fill: 22, happiness: 4, health: 3, price: 0 },
  { id: 'meat', label: 'Meat', emoji: '🍖', fill: 26, happiness: 4, health: 2, price: 0 },
  { id: 'carrot', label: 'Carrot', emoji: '🥕', fill: 14, happiness: 2, health: 4, price: 0 },
  { id: 'apple', label: 'Apple', emoji: '🍎', fill: 14, happiness: 3, health: 4, price: 0 },
  { id: 'cookie', label: 'Cookie', emoji: '🍪', fill: 10, happiness: 8, health: -2, price: 0 },
  { id: 'milk', label: 'Milk', emoji: '🥛', fill: 12, happiness: 3, health: 3, price: 0 },
  { id: 'bamboo', label: 'Bamboo', emoji: '🎋', fill: 20, happiness: 3, health: 3, price: 0 },
  { id: 'sushi', label: 'Sushi', emoji: '🍣', fill: 20, happiness: 7, health: 3, price: 40 },
  { id: 'berries', label: 'Berries', emoji: '🫐', fill: 10, happiness: 6, health: 5, price: 30 },
  { id: 'cake', label: 'Cake', emoji: '🍰', fill: 18, happiness: 14, health: -4, price: 60 },
];

export type AccessorySlot = 'head' | 'face' | 'neck';

export interface AccessoryDef {
  id: string;
  label: string;
  emoji: string;
  slot: AccessorySlot;
  price: number;
  /** friendship level needed before it can be bought */
  level: number;
}

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'bow', label: 'Pink Bow', emoji: '🎀', slot: 'head', price: 25, level: 1 },
  { id: 'party', label: 'Party Hat', emoji: '🥳', slot: 'head', price: 40, level: 2 },
  { id: 'flower', label: 'Flower', emoji: '🌸', slot: 'head', price: 30, level: 1 },
  { id: 'crown', label: 'Crown', emoji: '👑', slot: 'head', price: 150, level: 5 },
  { id: 'glasses', label: 'Cool Shades', emoji: '🕶️', slot: 'face', price: 50, level: 2 },
  { id: 'monocle', label: 'Round Specs', emoji: '👓', slot: 'face', price: 35, level: 1 },
  { id: 'scarf', label: 'Cozy Scarf', emoji: '🧣', slot: 'neck', price: 45, level: 2 },
  { id: 'bell', label: 'Bell Collar', emoji: '🔔', slot: 'neck', price: 30, level: 1 },
];

export interface EnvironmentDef {
  id: string;
  label: string;
  emoji: string;
  price: number;
  level: number;
  sky: string;
  ground: string;
  decor: { emoji: string; x: number; y: number; size: number }[];
}

export const ENVIRONMENTS: EnvironmentDef[] = [
  {
    id: 'meadow', label: 'Sunny Meadow', emoji: '🌼', price: 0, level: 1,
    sky: 'linear-gradient(180deg,#bfe6ff 0%,#e6f6ff 60%,#fff6e9 100%)',
    ground: 'linear-gradient(180deg,#bfeeb0 0%,#9fdc94 100%)',
    decor: [
      { emoji: '☁️', x: 12, y: 12, size: 54 }, { emoji: '☁️', x: 70, y: 7, size: 40 },
      { emoji: '🌷', x: 6, y: 80, size: 30 }, { emoji: '🌼', x: 90, y: 84, size: 28 }, { emoji: '🌳', x: 86, y: 52, size: 90 },
    ],
  },
  {
    id: 'bedroom', label: 'Cozy Bedroom', emoji: '🛏️', price: 60, level: 1,
    sky: 'linear-gradient(180deg,#ffe3ec 0%,#fff0f5 100%)',
    ground: 'linear-gradient(180deg,#e9d4ff 0%,#dcc2fb 100%)',
    decor: [
      { emoji: '🖼️', x: 18, y: 14, size: 44 }, { emoji: '🪟', x: 72, y: 12, size: 56 },
      { emoji: '🪴', x: 6, y: 58, size: 56 }, { emoji: '🧸', x: 90, y: 66, size: 40 },
    ],
  },
  {
    id: 'beach', label: 'Beach Day', emoji: '🏖️', price: 90, level: 2,
    sky: 'linear-gradient(180deg,#9fdcff 0%,#d9f3ff 70%,#bfefff 100%)',
    ground: 'linear-gradient(180deg,#ffe9b8 0%,#ffd98c 100%)',
    decor: [
      { emoji: '☀️', x: 82, y: 10, size: 56 }, { emoji: '🌴', x: 8, y: 46, size: 100 },
      { emoji: '🐚', x: 70, y: 86, size: 26 }, { emoji: '⛱️', x: 90, y: 58, size: 64 },
    ],
  },
  {
    id: 'snow', label: 'Snowy Hill', emoji: '⛄', price: 120, level: 3,
    sky: 'linear-gradient(180deg,#cfdcff 0%,#eef2ff 100%)',
    ground: 'linear-gradient(180deg,#ffffff 0%,#e7efff 100%)',
    decor: [
      { emoji: '❄️', x: 15, y: 15, size: 28 }, { emoji: '❄️', x: 60, y: 22, size: 20 }, { emoji: '❄️', x: 80, y: 10, size: 26 },
      { emoji: '🌲', x: 8, y: 50, size: 90 }, { emoji: '⛄', x: 88, y: 60, size: 64 },
    ],
  },
  {
    id: 'space', label: 'Space Station', emoji: '🪐', price: 200, level: 4,
    sky: 'linear-gradient(180deg,#2b2460 0%,#4b3a8f 70%,#6b55b3 100%)',
    ground: 'linear-gradient(180deg,#8f86c9 0%,#6e66ad 100%)',
    decor: [
      { emoji: '🪐', x: 80, y: 14, size: 60 }, { emoji: '⭐', x: 20, y: 10, size: 22 }, { emoji: '✨', x: 45, y: 20, size: 22 },
      { emoji: '🌙', x: 8, y: 22, size: 40 }, { emoji: '🛸', x: 60, y: 8, size: 34 },
    ],
  },
];

export interface SkinDef {
  id: string;
  label: string;
  price: number;
  level: number;
  /** body colour override per species – undefined = species default */
  colors: Partial<Record<SpeciesId, { body: string; belly: string; accent: string }>> | null;
}

export const SKINS: SkinDef[] = [
  { id: 'classic', label: 'Classic', price: 0, level: 1, colors: null },
  {
    id: 'cotton', label: 'Cotton Candy', price: 80, level: 2,
    colors: {
      cat: { body: '#ffb6d9', belly: '#fff0f7', accent: '#ff8cc6' },
      dog: { body: '#ffc3dc', belly: '#fff2f8', accent: '#f294bd' },
      rabbit: { body: '#ffd6ec', belly: '#ffffff', accent: '#ff9fd0' },
      panda: { body: '#fff3fa', belly: '#ffffff', accent: '#e879b9' },
      penguin: { body: '#d16ba5', belly: '#fff2fa', accent: '#ffb347' },
    },
  },
  {
    id: 'mint', label: 'Minty', price: 80, level: 2,
    colors: {
      cat: { body: '#9fe3c8', belly: '#eefcf5', accent: '#5cc7a0' },
      dog: { body: '#a8e6cf', belly: '#f0fff8', accent: '#5fbf98' },
      rabbit: { body: '#d4f7e8', belly: '#ffffff', accent: '#7fd8b3' },
      panda: { body: '#f2fff9', belly: '#ffffff', accent: '#3a8f74' },
      penguin: { body: '#2f8f7a', belly: '#effff9', accent: '#ffb347' },
    },
  },
  {
    id: 'golden', label: 'Golden', price: 250, level: 5,
    colors: {
      cat: { body: '#ffd45e', belly: '#fff6d6', accent: '#e6a800' },
      dog: { body: '#ffcf5c', belly: '#fff5d1', accent: '#d99a00' },
      rabbit: { body: '#ffe79a', belly: '#fffbea', accent: '#e8b923' },
      panda: { body: '#fff8dc', belly: '#ffffff', accent: '#b8860b' },
      penguin: { body: '#c99a2e', belly: '#fff8e1', accent: '#ff8c1a' },
    },
  },
];

export interface ToyDef {
  id: string;
  label: string;
  emoji: string;
  price: number;
  level: number;
}

export const TOYS: ToyDef[] = [
  { id: 'ball', label: 'Bouncy Ball', emoji: '⚽', price: 0, level: 1 },
  { id: 'yarn', label: 'Yarn Ball', emoji: '🧶', price: 35, level: 1 },
  { id: 'tennis', label: 'Tennis Ball', emoji: '🎾', price: 35, level: 2 },
  { id: 'beach', label: 'Beach Ball', emoji: '🏐', price: 60, level: 3 },
];

export const foodById = (id: string) => FOODS.find((f) => f.id === id)!;
