import { AnimatePresence, motion } from 'framer-motion';
import { ARCADE_GAMES } from '../../game/arcade';
import { endGame, startGame } from '../../game/petBrain';
import { useGameStore } from '../../store/gameStore';
import { usePetStore } from '../../store/petStore';
import { useSceneStore, type GameId } from '../../store/sceneStore';

interface GameMeta {
  id: GameId;
  label: string;
  emoji: string;
  how: string;
}

/** Calm games played *with* the pet. */
export const GAMES: GameMeta[] = [
  { id: 'ball', label: 'Catch the Ball', emoji: '⚽', how: 'Pinch & throw, or swipe to kick' },
  { id: 'finger', label: 'Follow My Finger', emoji: '☝️', how: 'Point and lead your pet' },
  { id: 'hide', label: 'Hide & Seek', emoji: '🙈', how: 'Hover or pinch hiding spots' },
  { id: 'highfive', label: 'High Five', emoji: '✋', how: 'Open palm onto the raised paw' },
];

/** Quick score-chasing arcade rounds with coins and best scores. */
export const ARCADE: GameMeta[] = ARCADE_GAMES.map((g) => ({ id: g.id as GameId, label: g.label, emoji: g.emoji, how: g.how }));

const metaFor = (id: GameId | null) => GAMES.find((g) => g.id === id) ?? ARCADE.find((g) => g.id === id);

function GameCard({ g, best, arcade }: { g: GameMeta; best?: number; arcade?: boolean }) {
  return (
    <button
      data-air-click
      onClick={() => startGame(g.id)}
      className={`relative flex flex-col items-center gap-1 rounded-3xl p-3 text-center shadow-sm ring-2 ring-white transition hover:scale-[1.03] ${
        arcade ? 'bg-gradient-to-br from-amber-100 via-pink-100 to-violet-100 hover:ring-amber-300' : 'bg-gradient-to-br from-pink-100 via-violet-100 to-sky-100 hover:ring-pink-300'
      }`}
    >
      {best ? <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-amber-600 shadow-sm">🏆 {best}</span> : null}
      <span className="text-4xl">{g.emoji}</span>
      <span className="font-display text-base font-bold leading-tight text-slate-700">{g.label}</span>
      <span className="text-[11px] leading-tight text-slate-500">{g.how}</span>
    </button>
  );
}

/** Game chooser. Buttons carry data-air-click so a pinch over them clicks them. */
export function GamePicker() {
  const open = useSceneStore((s) => s.gamePicker);
  const best = usePetStore((s) => s.bestScores ?? {});
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-30 grid place-items-center bg-white/40 p-3 backdrop-blur-sm"
        >
          <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="max-h-full w-full max-w-3xl overflow-y-auto rounded-[2rem] bg-white/90 p-5 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-slate-700">Let's play! 🎉</h2>
              <button data-air-click onClick={() => useSceneStore.setState({ gamePicker: false })} className="btn-soft">
                ✕ Close
              </button>
            </div>
            <p className="mb-3 text-sm text-slate-500">Pinch a card in the air (or click it) to start. Show ✌️ to leave a game.</p>

            <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wide text-amber-500">🕹️ Arcade — win coins, beat your best</h3>
            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {ARCADE.map((g) => (
                <GameCard key={g.id} g={g} best={best[g.id]} arcade />
              ))}
            </div>

            <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wide text-violet-500">🐾 Play with your pet</h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {GAMES.map((g) => (
                <GameCard key={g.id} g={g} />
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GameHud() {
  const game = useSceneStore((s) => s.game);
  const score = useSceneStore((s) => s.score);
  const hint = useGameStore((s) => s.hint);
  const lives = useGameStore((s) => s.arcade.lives);
  const timeLeft = useGameStore((s) => s.arcade.timeLeft);
  const result = useGameStore((s) => s.arcade.result);
  const meta = metaFor(game);
  if (!meta) return null;
  return (
    <>
      <div className="absolute left-3 top-3 z-30 flex items-center gap-2 rounded-full bg-white/85 py-1.5 pl-3 pr-1.5 shadow-lg">
        <span className="text-xl">{meta.emoji}</span>
        <span className="hidden font-display font-bold text-slate-700 sm:inline">{meta.label}</span>
        <motion.span key={score} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="rounded-full bg-amber-300 px-3 py-0.5 font-display font-extrabold text-amber-900">
          {score}
        </motion.span>
        {lives !== null && (
          <span className="text-base tracking-tight" aria-label={`${lives} lives`}>
            {Array.from({ length: Math.max(lives, 0) }, () => '❤️').join('')}
            <span className="opacity-30">{Array.from({ length: Math.max(0, 3 - lives) }, () => '🖤').join('')}</span>
          </span>
        )}
        {timeLeft !== null && (
          <span className={`rounded-full px-2.5 py-0.5 font-display font-extrabold ${timeLeft <= 5 ? 'animate-pulse bg-rose-200 text-rose-700' : 'bg-sky-100 text-sky-700'}`}>
            ⏱ {timeLeft}s
          </span>
        )}
        <button data-air-click onClick={endGame} className="rounded-full bg-rose-100 px-3 py-1 text-sm font-bold text-rose-600 hover:bg-rose-200">
          Exit
        </button>
      </div>
      {hint && !result && (
        <div className="absolute bottom-3 left-1/2 z-30 max-w-[90%] -translate-x-1/2 rounded-2xl bg-white/85 px-4 py-2 text-center text-sm font-semibold text-slate-600 shadow">
          {hint}
        </div>
      )}
    </>
  );
}

/** End-of-round card for arcade games. */
export function ArcadeResults() {
  const result = useGameStore((s) => s.arcade.result);
  const meta = metaFor((result?.gameId ?? null) as GameId | null);
  return (
    <AnimatePresence>
      {result && meta && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-30 grid place-items-center bg-white/30 p-4 backdrop-blur-[2px]">
          <motion.div
            initial={{ scale: 0.7, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="w-full max-w-sm rounded-[2rem] bg-white/95 p-6 text-center shadow-2xl"
          >
            <div className="text-5xl">{result.newBest ? '🏆' : meta.emoji}</div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-700">{result.newBest ? 'New record!' : 'Round over!'}</h2>
            <p className="text-sm text-slate-500">{meta.label}</p>
            <div className="my-4 grid grid-cols-3 gap-2">
              <Stat label="Score" value={result.score} tone="bg-amber-100 text-amber-800" />
              <Stat label="Best" value={Math.max(result.best, result.score)} tone="bg-violet-100 text-violet-800" />
              <Stat label="Coins" value={`+${result.coins}`} tone="bg-emerald-100 text-emerald-800" />
            </div>
            <div className="flex gap-2">
              <button data-air-click onClick={() => startGame(result.gameId as GameId)} className="flex-1 rounded-2xl bg-gradient-to-r from-pink-400 to-violet-400 px-4 py-3 font-display text-lg font-bold text-white shadow-lg">
                🔁 Play again
              </button>
              <button
                data-air-click
                onClick={() => {
                  endGame();
                  useSceneStore.setState({ gamePicker: true });
                }}
                className="flex-1 rounded-2xl bg-slate-100 px-4 py-3 font-display text-lg font-bold text-slate-600"
              >
                🎮 Games
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-400">Pinch a button in the air, or show ✌️ to go back.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div className={`rounded-2xl px-2 py-2 ${tone}`}>
      <div className="text-[11px] font-bold uppercase opacity-70">{label}</div>
      <div className="font-display text-2xl font-extrabold">{value}</div>
    </div>
  );
}
