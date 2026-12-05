import { motion } from 'framer-motion';
import { useGameStore } from '../../store/gameStore';
import { HIDE_SPOTS, type Layout } from './useWorld';

const OBJECTS = ['🌳', '📦', '🪴'];

/** Hiding places for Hide & Seek. The world loop hit-tests them by position and drives the [data-progress] ring. */
export function HideSpots({ layout }: { layout: Layout }) {
  const hide = useGameStore((s) => s.hide);
  const size = layout.size * 1.05;
  return (
    <>
      {HIDE_SPOTS.map((sx, i) => {
        const checked = hide.checked.includes(i);
        const shaking = hide.shake?.spot === i;
        const found = hide.phase === 'found' && hide.spot === i;
        return (
          <div
            key={i}
            data-spot={i}
            className="absolute z-[5]"
            style={{ left: sx * layout.w, top: layout.floor, width: size, height: size, transform: 'translate(-50%, -100%)' }}
          >
            <motion.div
              key={shaking ? hide.shake?.at : 'still'}
              className="grid h-full w-full place-items-end justify-items-center"
              style={{ fontSize: size * 0.82, lineHeight: 1 }}
              animate={{
                rotate: shaking ? [0, -8, 8, -6, 6, 0] : 0,
                x: found ? (i === 0 ? -size * 0.55 : size * 0.55) : 0,
                opacity: checked || found ? 0.55 : 1,
              }}
              transition={{ duration: 0.5 }}
            >
              <span className="drop-shadow-md">{OBJECTS[i]}</span>
            </motion.div>
            <span data-progress className="hover-ring absolute left-1/2 top-[30%] h-16 w-16 -translate-x-1/2 rounded-full" style={{ ['--p' as string]: 0 }} />
          </div>
        );
      })}
    </>
  );
}
