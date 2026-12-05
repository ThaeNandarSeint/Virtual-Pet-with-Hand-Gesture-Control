import { AnimatePresence, motion } from 'framer-motion';
import { FOODS } from '../../game/items';
import { SPECIES } from '../../game/species';
import { usePetStore } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import { feed } from '../../game/petBrain';
import { petHead } from './useWorld';

const petMouth = () => ({ x: petHead.x, y: petHead.y + 20 });

/** Foods you can pinch-grab. Each slot exposes data-food so the world loop can hit-test it. */
export function FoodTray() {
  const open = useSceneStore((s) => s.trayOpen);
  const owned = usePetStore((s) => s.owned);
  const species = usePetStore((s) => s.species);
  const loves = SPECIES[species].loves;
  const foods = FOODS.filter((f) => f.price === 0 || owned.includes(`food:${f.id}`));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 overflow-x-auto rounded-3xl bg-white/75 p-2 shadow-lg backdrop-blur"
        >
          <span className="px-1.5 font-display text-xs font-bold uppercase tracking-wide text-slate-500">Pinch<br />to grab</span>
          {foods.map((f) => (
            <div
              key={f.id}
              data-food={f.id}
              title={`${f.label} — pinch it in the air and bring it to your pet's mouth (or click to feed)`}
              onClick={() => feed(f.id, petMouth())}
              className="relative grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-2xl bg-white text-3xl shadow-sm ring-2 ring-transparent transition hover:ring-pink-300"
            >
              {f.emoji}
              {loves.includes(f.id) && <span className="absolute -right-1 -top-1 text-sm">💗</span>}
            </div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
