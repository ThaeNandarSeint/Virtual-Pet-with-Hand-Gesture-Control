import { useEffect } from 'react';
import { setSoundEnabled } from '../../audio/sfx';
import { SPECIES } from '../../game/species';
import { usePetStore } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import { challengesFor } from '../../game/progression';

export function Header() {
  const name = usePetStore((s) => s.name);
  const species = usePetStore((s) => s.species);
  const coins = usePetStore((s) => s.coins);
  const soundOn = usePetStore((s) => s.soundOn);
  const setSoundOn = usePetStore((s) => s.setSoundOn);
  const daily = usePetStore((s) => s.daily);
  const total = challengesFor(daily.date).length;

  useEffect(() => setSoundEnabled(soundOn), [soundOn]);
  const open = (panel: 'customize' | 'challenges' | 'help') => useSceneStore.setState({ panel });

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-pink-300 via-violet-300 to-sky-300 text-2xl shadow-md">🐾</div>
        <div>
          <h1 className="font-display text-2xl font-extrabold leading-none tracking-tight text-slate-700">
            Air <span className="text-pink-400">Pet</span>
          </h1>
          <p className="text-sm font-semibold text-slate-400">
            {SPECIES[species].emoji} {name} · {SPECIES[species].personality.traits.join(' · ')}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-2 font-display font-extrabold text-amber-700 shadow-sm">🪙 {coins}</div>
        <button className="btn-soft" onClick={() => open('challenges')} title="Daily challenges">
          🏆 <span className="hidden sm:inline">{daily.completed.length}/{total}</span>
        </button>
        <button className="btn-soft" onClick={() => open('help')} title="Gesture guide">
          ❓
        </button>
        <button className="btn-soft" onClick={() => setSoundOn(!soundOn)} title={soundOn ? 'Mute' : 'Unmute'} aria-pressed={soundOn}>
          {soundOn ? '🔊' : '🔇'}
        </button>
        <button className="btn-primary" onClick={() => open('customize')}>
          ⚙️ <span className="hidden sm:inline">Customize</span>
        </button>
      </div>
    </header>
  );
}
