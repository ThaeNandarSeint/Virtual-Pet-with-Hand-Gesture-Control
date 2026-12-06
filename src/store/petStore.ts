import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AccessorySlot } from '../game/items';
import { challengesFor, levelFromXp, todayKey, type ChallengeDef, type ChallengeKind } from '../game/progression';
import { SPECIES, type SpeciesId } from '../game/species';
import type { GestureSensitivity } from '../vision/types';
import type { PinchCalibration } from '../vision/gestureEngine';

export interface PetStats {
  happiness: number;
  /** 100 = completely full tummy, 0 = starving */
  hunger: number;
  energy: number;
  health: number;
}

export type ItemKey = `${'food' | 'acc' | 'env' | 'skin' | 'toy'}:${string}`;

interface DailyState {
  date: string;
  progress: Partial<Record<ChallengeKind, number>>;
  completed: string[];
}

export interface PetState {
  onboarded: boolean;
  species: SpeciesId;
  name: string;
  environment: string;
  skin: string;
  toy: string;
  equipped: Partial<Record<AccessorySlot, string>>;
  owned: ItemKey[];
  coins: number;
  stats: PetStats;
  friendshipXp: number;
  playtimeSec: number;
  lastSeen: number;
  daily: DailyState;
  totals: { feeds: number; pets: number; highFives: number; catches: number };
  soundOn: boolean;
  cameraWanted: boolean;
  gestureSensitivity: GestureSensitivity;
  pinchCalibration: PinchCalibration | null;
  /** best arcade score per game id */
  bestScores: Record<string, number>;

  // actions
  adopt: (species: SpeciesId, name: string) => void;
  setName: (name: string) => void;
  setSpecies: (species: SpeciesId) => void;
  setSoundOn: (on: boolean) => void;
  setCameraWanted: (on: boolean) => void;
  setGestureSensitivity: (s: GestureSensitivity) => void;
  setPinchCalibration: (c: PinchCalibration | null) => void;
  /** saves the score if it's a new best; returns the previous best */
  recordScore: (gameId: string, score: number) => number;
  changeStats: (delta: Partial<PetStats>) => void;
  addCoins: (n: number) => void;
  addXp: (n: number) => void;
  addPlaytime: (sec: number) => void;
  bumpTotal: (k: keyof PetState['totals'], n?: number) => void;
  buy: (key: ItemKey, price: number) => boolean;
  equip: (slot: AccessorySlot, id: string | undefined) => void;
  select: (kind: 'environment' | 'skin' | 'toy', id: string) => void;
  /** returns challenges completed by this progress update */
  progressChallenge: (kind: ChallengeKind, amount?: number) => ChallengeDef[];
  ensureToday: () => void;
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

const freshDaily = (): DailyState => ({ date: todayKey(), progress: {}, completed: [] });

export const usePetStore = create<PetState>()(
  persist(
    (set, get) => ({
      onboarded: false,
      species: 'cat',
      name: SPECIES.cat.defaultName,
      environment: 'meadow',
      skin: 'classic',
      toy: 'ball',
      equipped: {},
      owned: [],
      coins: 20,
      stats: { happiness: 75, hunger: 70, energy: 85, health: 90 },
      friendshipXp: 0,
      playtimeSec: 0,
      lastSeen: Date.now(),
      daily: freshDaily(),
      totals: { feeds: 0, pets: 0, highFives: 0, catches: 0 },
      soundOn: true,
      cameraWanted: false,
      gestureSensitivity: 'normal',
      pinchCalibration: null,
      bestScores: {},

      adopt: (species, name) => set({ species, name: name.trim() || SPECIES[species].defaultName, onboarded: true }),
      setName: (name) => set({ name: name.slice(0, 18) }),
      setSpecies: (species) => set({ species }),
      setSoundOn: (soundOn) => set({ soundOn }),
      setCameraWanted: (cameraWanted) => set({ cameraWanted }),
      setGestureSensitivity: (gestureSensitivity) => set({ gestureSensitivity }),
      setPinchCalibration: (pinchCalibration) => set({ pinchCalibration }),
      recordScore: (gameId, score) => {
        const prev = get().bestScores?.[gameId] ?? 0;
        if (score > prev) set((s) => ({ bestScores: { ...s.bestScores, [gameId]: score } }));
        return prev;
      },
      changeStats: (d) =>
        set((s) => ({
          stats: {
            happiness: clamp(s.stats.happiness + (d.happiness ?? 0)),
            hunger: clamp(s.stats.hunger + (d.hunger ?? 0)),
            energy: clamp(s.stats.energy + (d.energy ?? 0)),
            health: clamp(s.stats.health + (d.health ?? 0)),
          },
        })),
      addCoins: (n) => set((s) => ({ coins: Math.max(0, s.coins + n) })),
      addXp: (n) => set((s) => ({ friendshipXp: s.friendshipXp + n })),
      addPlaytime: (sec) => set((s) => ({ playtimeSec: s.playtimeSec + sec })),
      bumpTotal: (k, n = 1) => set((s) => ({ totals: { ...s.totals, [k]: s.totals[k] + n } })),
      buy: (key, price) => {
        const s = get();
        if (s.owned.includes(key)) return true;
        if (s.coins < price) return false;
        set({ coins: s.coins - price, owned: [...s.owned, key] });
        return true;
      },
      equip: (slot, id) => set((s) => ({ equipped: { ...s.equipped, [slot]: id } })),
      select: (kind, id) => set({ [kind]: id } as Partial<PetState>),
      ensureToday: () => {
        if (get().daily.date !== todayKey()) set({ daily: freshDaily() });
      },
      progressChallenge: (kind, amount = 1) => {
        get().ensureToday();
        const s = get();
        const progress = { ...s.daily.progress, [kind]: (s.daily.progress[kind] ?? 0) + amount };
        const done: ChallengeDef[] = [];
        for (const c of challengesFor(s.daily.date)) {
          if (c.kind === kind && !s.daily.completed.includes(c.id) && (progress[kind] ?? 0) >= c.goal) done.push(c);
        }
        set({
          daily: { ...s.daily, progress, completed: [...s.daily.completed, ...done.map((c) => c.id)] },
          coins: s.coins + done.reduce((a, c) => a + c.reward, 0),
        });
        return done;
      },
    }),
    {
      name: 'air-pet-save-v1',
      version: 1,
      // functions are not persisted; stamp lastSeen on every save
      partialize: (s) => ({
        ...(Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== 'function')) as Partial<PetState>),
        lastSeen: Date.now(),
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // gentle offline decay, capped so the pet is never wrecked by a long absence
        const hours = Math.min(12, (Date.now() - state.lastSeen) / 3_600_000);
        if (hours > 0.05) {
          state.changeStats({ hunger: -hours * 6, happiness: -hours * 4, energy: hours * 8 });
        }
        state.ensureToday();
      },
    },
  ),
);

export const isOwned = (key: ItemKey, price: number) => price === 0 || usePetStore.getState().owned.includes(key);

export const friendshipLevel = () => levelFromXp(usePetStore.getState().friendshipXp).level;
