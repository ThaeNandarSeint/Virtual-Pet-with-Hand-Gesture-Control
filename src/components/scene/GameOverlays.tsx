import { AnimatePresence, motion } from 'framer-motion';
import { endGame, startGame } from '../../game/petBrain';
import { useGameStore } from '../../store/gameStore';
import { useSceneStore, type GameId } from '../../store/sceneStore';

export const GAMES: { id: GameId; label: string; emoji: string; how: string }[] = [
  { id: 'ball', label: 'Catch the Ball', emoji: '⚽', how: 'Pinch & throw, or swipe to kick' },
  { id: 'finger', label: 'Follow My Finger', emoji: '☝️', how: 'Point and lead your pet' },
  { id: 'hide', label: 'Hide & Seek', emoji: '🙈', how: 'Hover or pinch hiding spots' },
  { id: 'highfive', label: 'High Five', emoji: '✋', how: 'Open palm onto the raised paw' },
];

/** Game chooser. Buttons carry data-air-click so a pinch over them clicks them. */
export function GamePicker() {
  const open = useSceneStore((s) => s.gamePicker);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-30 grid place-items-center bg-white/40 p-4 backdrop-blur-sm"
        >
          <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="w-full max-w-2xl rounded-[2rem] bg-white/90 p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-slate-700">Let's play! 🎉</h2>
              <button data-air-click onClick={() => useSceneStore.setState({ gamePicker: false })} className="btn-soft">
                ✕ Close
              </button>
            </div>
            <p className="mb-4 text-sm text-slate-500">Pinch a card in the air (or click it) to start. Show ✌️ again to leave a game.</p>
            <div className="grid grid-cols-2 gap-3">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  data-air-click
                  onClick={() => startGame(g.id)}
                  className="flex flex-col items-center gap-1 rounded-3xl bg-gradient-to-br from-pink-100 via-violet-100 to-sky-100 p-4 text-center shadow-sm ring-2 ring-white transition hover:scale-[1.03] hover:ring-pink-300"
                >
                  <span className="text-5xl">{g.emoji}</span>
                  <span className="font-display text-lg font-bold text-slate-700">{g.label}</span>
                  <span className="text-xs text-slate-500">{g.how}</span>
                </button>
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
  const meta = GAMES.find((g) => g.id === game);
  if (!meta) return null;
  return (
    <>
      <div className="absolute left-3 top-3 z-30 flex items-center gap-2 rounded-full bg-white/85 py-1.5 pl-3 pr-1.5 shadow-lg">
        <span className="text-xl">{meta.emoji}</span>
        <span className="font-display font-bold text-slate-700">{meta.label}</span>
        <motion.span key={score} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="rounded-full bg-amber-300 px-3 py-0.5 font-display font-extrabold text-amber-900">
          {score}
        </motion.span>
        <button data-air-click onClick={endGame} className="rounded-full bg-rose-100 px-3 py-1 text-sm font-bold text-rose-600 hover:bg-rose-200">
          Exit
        </button>
      </div>
      {hint && (
        <div className="absolute bottom-3 left-1/2 z-30 max-w-[90%] -translate-x-1/2 rounded-2xl bg-white/85 px-4 py-2 text-center text-sm font-semibold text-slate-600 shadow">
          {hint}
        </div>
      )}
    </>
  );
}
