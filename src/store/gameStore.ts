import { create } from 'zustand';

/** Discrete per-mini-game state that the UI renders (continuous positions live in refs). */
interface GameUiState {
  hide: {
    phase: 'hiding' | 'seeking' | 'found';
    spot: number;
    checked: number[];
    shake: { spot: number; at: number } | null;
  };
  highfive: {
    phase: 'ready' | 'success' | 'missed' | 'moving';
    deadline: number;
  };
  hint: string | null;
  arcade: {
    lives: number | null;
    timeLeft: number | null;
    result: ArcadeResult | null;
  };
}

export interface ArcadeResult {
  gameId: string;
  score: number;
  best: number;
  newBest: boolean;
  coins: number;
}

export const useGameStore = create<GameUiState>(() => ({
  hide: { phase: 'hiding', spot: 0, checked: [], shake: null },
  highfive: { phase: 'moving', deadline: 0 },
  hint: null,
  arcade: { lives: null, timeLeft: null, result: null },
}));
