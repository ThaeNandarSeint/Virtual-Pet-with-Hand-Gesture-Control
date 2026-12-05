import { petted, openPlayMenu, thumbsUpReward, toggleSleep } from '../../game/petBrain';
import { useSceneStore } from '../../store/sceneStore';
import { petHead } from '../scene/useWorld';

let lastPetClick = 0;

/** Button fallbacks for every core interaction (gestures do the same things in the air). */
export function Toolbar() {
  const trayOpen = useSceneStore((s) => s.trayOpen);
  const sleeping = useSceneStore((s) => s.sleeping);
  const game = useSceneStore((s) => s.game);
  const picker = useSceneStore((s) => s.gamePicker);

  const items = [
    { id: 'feed', emoji: '🍎', label: 'Feed', gesture: '🤏 pinch food', active: trayOpen && !game, onClick: () => useSceneStore.setState((s) => ({ trayOpen: !s.trayOpen, game: null, gamePicker: false })) },
    {
      id: 'pet',
      emoji: '🤚',
      label: 'Pet',
      gesture: '✋ stroke gently',
      active: false,
      onClick: () => {
        if (performance.now() - lastPetClick < 800) return;
        lastPetClick = performance.now();
        petted({ x: petHead.x, y: petHead.y + 30 });
      },
    },
    { id: 'play', emoji: '🎾', label: game ? 'Stop' : 'Play', gesture: '✌️ peace', active: !!game || picker, onClick: openPlayMenu },
    { id: 'sleep', emoji: sleeping ? '☀️' : '🌙', label: sleeping ? 'Wake' : 'Sleep', gesture: 'leave to nap', active: sleeping, onClick: toggleSleep },
    { id: 'reward', emoji: '⭐', label: 'Reward', gesture: '👍 thumbs up', active: false, onClick: () => thumbsUpReward(petHead) },
  ];

  return (
    <nav className="card flex items-stretch justify-between gap-2 p-2">
      {items.map((it) => (
        <button
          key={it.id}
          onClick={it.onClick}
          className={`group flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 transition ${it.active ? 'bg-gradient-to-b from-pink-100 to-violet-100 ring-2 ring-pink-200' : 'hover:bg-slate-50'}`}
        >
          <span className="text-2xl transition group-hover:scale-110 group-active:scale-90">{it.emoji}</span>
          <span className="font-display text-sm font-bold text-slate-700">{it.label}</span>
          <span className="hidden text-[10px] font-semibold text-slate-400 sm:block">{it.gesture}</span>
        </button>
      ))}
    </nav>
  );
}
