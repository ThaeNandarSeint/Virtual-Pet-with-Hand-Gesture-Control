import { AnimatePresence, motion } from 'framer-motion';
import { useSceneStore } from '../../store/sceneStore';

export function Toasts() {
  const toasts = useSceneStore((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ y: -30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className="flex items-center gap-2 rounded-full bg-white px-4 py-2 font-semibold text-slate-700 shadow-xl ring-2 ring-pink-100"
          >
            <span className="text-xl">{t.emoji}</span>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
