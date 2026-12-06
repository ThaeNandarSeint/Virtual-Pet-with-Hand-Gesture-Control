import { create } from 'zustand';
import type { QuirkId } from '../game/species';

export type PetAnim =
  | 'idle'
  | 'walk'
  | 'sleep'
  | 'eat'
  | 'happy'
  | 'sad'
  | 'excited'
  | 'play'
  | 'surprised'
  | 'confused'
  | 'impatient'
  | 'refuse'
  | 'yuck'
  | 'petting'
  | 'highfive'
  | 'quirk';

/** pet games (built into the world loop) + arcade games (src/game/arcade) */
export type GameId = 'ball' | 'finger' | 'hide' | 'highfive' | 'bubbles' | 'snacks' | 'fireflies' | 'paws' | 'trace';

export type EffectKind = 'heart' | 'star' | 'coin' | 'sparkle' | 'crumb' | 'text' | 'question' | 'note';

export interface Effect {
  id: number;
  kind: EffectKind;
  x: number;
  y: number;
  text?: string;
}

export interface Toast {
  id: number;
  emoji: string;
  text: string;
}

interface SceneState {
  /** temporary animation (overrides the base pose until animUntil) */
  anim: PetAnim | null;
  animUntil: number;
  quirk: QuirkId | null;
  /** looping base pose decided by the brain: idle / walk / sad / sleep */
  base: 'idle' | 'walk' | 'sad' | 'sleep';
  speech: { id: number; text: string; until: number } | null;
  sleeping: boolean;
  sleepReason: 'tired' | 'bored' | 'bed' | null;
  /** the pet is ignored → mopey face */
  lonely: boolean;
  /** a hand is holding food near the pet */
  anticipating: boolean;
  game: GameId | null;
  /** bumps every time a game (re)starts, so "play again" restarts the same game */
  gameRun: number;
  gamePicker: boolean;
  score: number;
  trayOpen: boolean;
  effects: Effect[];
  toasts: Toast[];
  panel: 'customize' | 'challenges' | 'help' | 'lab' | null;
}

export const useSceneStore = create<SceneState>(() => ({
  anim: null,
  animUntil: 0,
  quirk: null,
  base: 'idle',
  speech: null,
  sleeping: false,
  sleepReason: null,
  lonely: false,
  anticipating: false,
  game: null,
  gameRun: 0,
  gamePicker: false,
  score: 0,
  trayOpen: true,
  effects: [],
  toasts: [],
  panel: null,
}));

/** Current visible animation = temporary one if active, else base pose */
export const currentAnim = (s: SceneState, now = performance.now()): PetAnim =>
  s.anim && now < s.animUntil ? s.anim : s.sleeping ? 'sleep' : s.base;
