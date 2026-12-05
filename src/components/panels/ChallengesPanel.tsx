import { challengesFor } from '../../game/progression';
import { usePetStore } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import { Modal } from '../ui/Modal';

export function ChallengesPanel() {
  const open = useSceneStore((s) => s.panel === 'challenges');
  const daily = usePetStore((s) => s.daily);
  const totals = usePetStore((s) => s.totals);
  const list = challengesFor(daily.date);

  return (
    <Modal open={open} onClose={() => useSceneStore.setState({ panel: null })} title="🏆 Daily challenges">
      <div className="flex flex-col gap-3">
        {list.map((c) => {
          const done = daily.completed.includes(c.id);
          const raw = daily.progress[c.kind] ?? 0;
          const p = Math.min(1, raw / c.goal);
          const shown = c.kind === 'playSeconds' ? `${Math.floor(Math.min(raw, c.goal) / 60)}/${c.goal / 60} min` : `${Math.min(raw, c.goal)}/${c.goal}`;
          return (
            <div key={c.id} className={`rounded-3xl p-4 ${done ? 'bg-emerald-50' : 'bg-slate-50'}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold text-slate-700">
                  {done ? '✅' : '⬜'} {c.label}
                </span>
                <span className="text-sm font-bold text-amber-600">🪙 {c.reward}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white">
                  <div className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-pink-400'}`} style={{ width: `${p * 100}%` }} />
                </div>
                <span className="w-20 text-right text-xs font-bold text-slate-400">{shown}</span>
              </div>
            </div>
          );
        })}
        <p className="text-center text-xs text-slate-400">New challenges every day · Lifetime: {totals.feeds} meals · {totals.pets} pets · {totals.highFives} high-fives · {totals.catches} catches</p>
      </div>
    </Modal>
  );
}
