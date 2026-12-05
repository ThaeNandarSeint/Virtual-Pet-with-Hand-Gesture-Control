/** Friendship XP needed to reach a given level (level 1 = 0 XP). */
export const xpForLevel = (level: number) => Math.round(40 * (level - 1) ** 1.6);

export function levelFromXp(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, progress: (xp - cur) / (next - cur), toNext: next - xp };
}

export type ChallengeKind = 'feed' | 'playSeconds' | 'highFive' | 'pet' | 'thumbsUp' | 'catch';

export interface ChallengeDef {
  id: string;
  kind: ChallengeKind;
  label: string;
  goal: number;
  reward: number;
}

const POOL: ChallengeDef[] = [
  { id: 'pet5', kind: 'pet', label: 'Pet your pet 5 times', goal: 5, reward: 15 },
  { id: 'thumbs2', kind: 'thumbsUp', label: 'Give 2 thumbs-up rewards', goal: 2, reward: 10 },
  { id: 'catch5', kind: 'catch', label: 'Let your pet catch the ball 5 times', goal: 5, reward: 20 },
];

/** Three fixed daily challenges (from the design brief) + one rotating bonus. */
export function challengesFor(dateKey: string): ChallengeDef[] {
  let h = 0;
  for (const c of dateKey) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [
    { id: 'feed3', kind: 'feed', label: 'Feed your pet 3 times', goal: 3, reward: 15 },
    { id: 'play5', kind: 'playSeconds', label: 'Play mini-games for 5 minutes', goal: 300, reward: 30 },
    { id: 'hi3', kind: 'highFive', label: 'Give your pet 3 high-fives', goal: 3, reward: 20 },
    POOL[h % POOL.length],
  ];
}

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
