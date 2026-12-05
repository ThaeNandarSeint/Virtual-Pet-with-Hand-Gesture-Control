import { motion } from 'framer-motion';
import { levelFromXp } from '../../game/progression';
import { usePetStore } from '../../store/petStore';

const BARS = [
  { key: 'happiness', label: 'Happiness', emoji: '😊', color: 'from-pink-300 to-rose-400' },
  { key: 'hunger', label: 'Hunger', emoji: '🍖', color: 'from-amber-200 to-orange-400', hint: '100 = full tummy' },
  { key: 'energy', label: 'Energy', emoji: '⚡', color: 'from-yellow-200 to-lime-400' },
  { key: 'health', label: 'Health', emoji: '💚', color: 'from-emerald-200 to-teal-400' },
] as const;

const fmtTime = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m ${Math.floor(s % 60)}s`;
};

export function StatusPanel() {
  const stats = usePetStore((s) => s.stats);
  const xp = usePetStore((s) => s.friendshipXp);
  const playtime = usePetStore((s) => Math.floor(s.playtimeSec));
  const { level, progress } = levelFromXp(xp);

  return (
    <section className="card flex flex-col gap-3 p-4">
      <h3 className="card-title">📊 Pet status</h3>
      {BARS.map((b) => {
        const v = Math.round(stats[b.key]);
        return (
          <div key={b.key} title={'hint' in b ? b.hint : undefined}>
            <div className="mb-1 flex items-center justify-between text-sm font-bold text-slate-600">
              <span>
                {b.emoji} {b.label}
              </span>
              <span className={v < 25 ? 'text-rose-500' : 'text-slate-400'}>{v}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <motion.div className={`h-full rounded-full bg-gradient-to-r ${b.color}`} animate={{ width: `${v}%` }} transition={{ type: 'spring', stiffness: 80, damping: 20 }} />
            </div>
          </div>
        );
      })}
      <div className="mt-1 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-pink-50 px-3 py-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-pink-400">Friendship</div>
          <div className="font-display text-lg font-extrabold text-slate-700">Lv {level}</div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-pink-100">
            <div className="h-full rounded-full bg-pink-400" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <div className="rounded-2xl bg-sky-50 px-3 py-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-sky-400">Playtime</div>
          <div className="font-display text-lg font-extrabold text-slate-700">{fmtTime(playtime)}</div>
        </div>
      </div>
    </section>
  );
}
