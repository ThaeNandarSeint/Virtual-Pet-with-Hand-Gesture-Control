import { AnimatePresence, motion } from 'framer-motion';
import { useSceneStore, type EffectKind } from '../../store/sceneStore';

const GLYPH: Record<EffectKind, string> = {
  heart: '💖',
  star: '⭐',
  coin: '🪙',
  sparkle: '✨',
  crumb: '•',
  text: '',
  question: '❓',
  note: '🎵',
};

export function EffectsLayer() {
  const effects = useSceneStore((s) => s.effects);
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <AnimatePresence>
        {effects.map((e) => (
          <motion.div
            key={e.id}
            className="absolute left-0 top-0"
            initial={{ x: e.x, y: e.y, opacity: 0, scale: 0.4 }}
            animate={{
              x: e.x + (e.kind === 'crumb' ? (Math.random() - 0.5) * 60 : (Math.random() - 0.5) * 30),
              y: e.kind === 'crumb' ? e.y + 50 : e.y - 90 - Math.random() * 40,
              opacity: [0, 1, 1, 0],
              scale: e.kind === 'text' ? 1 : [0.4, 1.2, 1],
            }}
            transition={{ duration: e.kind === 'crumb' ? 0.8 : 1.5, ease: 'easeOut' }}
          >
            <span
              className={`block -translate-x-1/2 -translate-y-1/2 ${
                e.kind === 'text'
                  ? 'whitespace-nowrap rounded-full bg-white/90 px-3 py-1 font-display text-lg font-extrabold text-rose-500 shadow'
                  : e.kind === 'crumb'
                    ? 'text-4xl text-amber-700'
                    : 'text-3xl'
              }`}
            >
              {e.kind === 'text' ? e.text : GLYPH[e.kind]}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
