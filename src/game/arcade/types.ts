import type { SpeciesId } from '../species';
import type { PetAnim } from '../../store/sceneStore';
import type { StaticGesture, Vec2 } from '../../vision/types';
import type { PetStats } from '../../store/petStore';

/** A hand in scene pixels, as the arcade games see it. */
export interface ArcadeHand {
  id: string;
  palm: Vec2;
  tip: Vec2;
  pinch: Vec2;
  gesture: StaticGesture;
  pinching: boolean;
  /** palm velocity, px/s */
  vx: number;
  vy: number;
}

export type ArcadeEvent =
  | { type: 'pinch-start'; at: Vec2; handId: string }
  | { type: 'swipe'; direction: 'left' | 'right' }
  | { type: 'gesture'; name: StaticGesture };

/** Everything a game may read or do during a frame. */
export interface ArcadeCtx {
  t: number;
  dt: number;
  /** seconds since the game started */
  elapsed: number;
  w: number;
  h: number;
  size: number;
  floor: number;
  hands: ArcadeHand[];
  g: CanvasRenderingContext2D;
  pet: { x: number; head: Vec2; mouth: Vec2; species: SpeciesId; loves: string[]; dislikes: string[] };
  /** where the pet should walk (null = stay) and how fast relative to normal */
  petGoTo(x: number | null, speedMul?: number): void;
  /** where the pet should look */
  lookAt(p: Vec2 | null): void;
  score(points: number, at: Vec2, label?: string): void;
  loseLife(at: Vec2, label?: string): void;
  addTime(seconds: number, at: Vec2): void;
  popup(text: string, at: Vec2, color?: string): void;
  hint(text: string | null): void;
  react(anim: PetAnim, ms?: number): void;
  say(text: string, ms?: number): void;
  hearts(at: Vec2, n?: number): void;
  changeStats(d: Partial<PetStats>): void;
  end(): void;
}

export interface ArcadeGame<S = unknown> {
  id: string;
  label: string;
  emoji: string;
  how: string;
  /** limits: a countdown, a number of lives, or neither (the game ends itself) */
  seconds?: number;
  lives?: number;
  /** true when the game uses static gestures as input (suppresses the pet's normal gesture reactions) */
  capturesGestures?: boolean;
  /** darken the scene behind the canvas */
  night?: boolean;
  coinsFor(score: number): number;
  init(ctx: ArcadeCtx): S;
  /** advance and draw one frame */
  update(s: S, ctx: ArcadeCtx): void;
  onEvent?(s: S, e: ArcadeEvent, ctx: ArcadeCtx): void;
}
