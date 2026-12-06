import { bubbleBop } from './bubbleBop';
import { fireflyCatch } from './fireflyCatch';
import { magicTrace } from './magicTrace';
import { pawSays } from './pawSays';
import { snackRain } from './snackRain';
import type { ArcadeGame } from './types';

/** All arcade games. Add a new one here and it shows up in the play menu. */
export const ARCADE_GAMES = [bubbleBop, snackRain, fireflyCatch, pawSays, magicTrace] as unknown as ArcadeGame[];

export const arcadeById = (id: string | null) => (id ? ARCADE_GAMES.find((g) => g.id === id) ?? null : null);

export type { ArcadeGame, ArcadeCtx, ArcadeEvent, ArcadeHand } from './types';
