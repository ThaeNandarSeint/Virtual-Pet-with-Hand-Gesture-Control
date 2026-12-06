import { AnimatePresence, motion, useTransform, type MotionValue } from 'framer-motion';
import { useMemo, useRef } from 'react';
import { ENVIRONMENTS, TOYS } from '../../game/items';
import { usePetStore } from '../../store/petStore';
import { currentAnim, useSceneStore } from '../../store/sceneStore';
import { useVisionStatus } from '../../store/visionStore';
import { EffectsLayer } from './EffectsLayer';
import { FoodTray } from './FoodTray';
import { ArcadeResults, GameHud, GamePicker } from './GameOverlays';
import { HideSpots } from './HideSpots';
import { Pet } from './Pet';
import { CURSOR_EMOJI, useWorld, type WorldDom } from './useWorld';

export function PetScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const cursors = useRef<(HTMLDivElement | null)[]>([null, null]);
  const held = useRef<(HTMLDivElement | null)[]>([null, null]);
  const ballRef = useRef<HTMLDivElement>(null);
  const fiveRef = useRef<HTMLDivElement>(null);
  const arcadeRef = useRef<HTMLCanvasElement>(null);
  const dom = useMemo<WorldDom>(() => ({ scene: sceneRef, cursors, held, ball: ballRef, fiveTarget: fiveRef, arcade: arcadeRef }), []);
  const { petX, petY, facing, lookX, lookY, petOpacity, layout } = useWorld(dom);

  const species = usePetStore((s) => s.species);
  const skin = usePetStore((s) => s.skin);
  const equipped = usePetStore((s) => s.equipped);
  const envId = usePetStore((s) => s.environment);
  const toyId = usePetStore((s) => s.toy);
  const env = ENVIRONMENTS.find((e) => e.id === envId) ?? ENVIRONMENTS[0];
  const toy = TOYS.find((t) => t.id === toyId) ?? TOYS[0];

  // re-render on anim changes only
  const anim = useSceneStore((s) => currentAnim(s));
  const quirk = useSceneStore((s) => s.quirk);
  const anticipating = useSceneStore((s) => s.anticipating);
  const game = useSceneStore((s) => s.game);
  const cameraOn = useVisionStatus((s) => s.cameraOn);
  const gestureFist = useVisionStatus((s) => s.gesture === 'fist');

  const shownAnim = anticipating && (anim === 'idle' || anim === 'walk' || anim === 'sad') ? 'play' : anim;
  const bubbleY = useTransform(petY, (y) => y - layout.size * 1.02);

  return (
    <div
      ref={sceneRef}
      className="relative h-full w-full overflow-hidden rounded-[2rem] shadow-[inset_0_0_0_3px_rgba(255,255,255,0.7)] select-none"
      style={{ background: env.sky }}
    >
      {/* environment */}
      {env.decor.map((d, i) => (
        <span
          key={i}
          className="pointer-events-none absolute"
          style={{ left: `${d.x}%`, top: `${d.y}%`, fontSize: d.size, transform: 'translate(-50%,-50%)', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.08))' }}
        >
          {d.emoji}
        </span>
      ))}
      <div className="absolute inset-x-0 bottom-0" style={{ top: layout.floor - layout.size * 0.12, background: env.ground, borderTopLeftRadius: '50% 30px', borderTopRightRadius: '50% 30px' }} />

      {game === 'hide' && <HideSpots layout={layout} />}

      {/* pet */}
      <motion.div className="pointer-events-none absolute left-0 top-0" style={{ x: petX, y: petY, opacity: petOpacity }}>
        <div style={{ transform: 'translate(-50%, -100%)' }}>
          <motion.div style={{ scaleX: facing }}>
            <Pet species={species} skin={skin} anim={shownAnim} quirk={quirk} equipped={equipped} lookX={lookX} lookY={lookY} size={layout.size} />
          </motion.div>
          <div className="mx-auto -mt-3 h-3 rounded-[50%] bg-black/10 blur-[2px]" style={{ width: layout.size * 0.55 }} />
        </div>
      </motion.div>

      {/* speech bubble follows the pet */}
      <SpeechBubble x={petX} y={bubbleY} />

      {/* ball */}
      {game === 'ball' && (
        <div ref={ballRef} className="pointer-events-none absolute left-0 top-0 grid place-items-center leading-none" style={{ willChange: 'transform' }}>
          {toy.emoji}
        </div>
      )}

      {/* high-five target */}
      <div
        ref={fiveRef}
        className="pointer-events-none absolute left-0 top-0 grid h-24 w-24 place-items-center rounded-full border-4 border-dashed border-amber-400 bg-amber-200/40 text-3xl opacity-0 transition-opacity"
        style={{ animation: 'pulse-ring 1s ease-in-out infinite' }}
      >
        ✋
      </div>

      {/* arcade mini-games draw here (above the pet, below effects, HUD and hand cursors) */}
      <canvas ref={arcadeRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <EffectsLayer />

      {!game && <FoodTray />}

      {game && <GameHud />}
      <ArcadeResults />
      <GamePicker />

      {/* hand cursors + held items (pointer-events none so elementFromPoint sees through them) */}
      {[0, 1].map((i) => (
        <div key={i}>
          <div
            ref={(el) => {
              held.current[i] = el;
            }}
            className="pointer-events-none absolute left-0 top-0 text-5xl opacity-0 drop-shadow-lg"
            style={{ willChange: 'transform' }}
          />
          <div
            ref={(el) => {
              cursors.current[i] = el;
            }}
            data-gesture="none"
            className="hand-cursor pointer-events-none absolute left-0 top-0 grid h-16 w-16 place-items-center rounded-full opacity-0"
            style={{ willChange: 'transform' }}
          >
            <span data-icon className="text-3xl">
              {CURSOR_EMOJI.none}
            </span>
          </div>
        </div>
      ))}

      {cameraOn && gestureFist && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-bold text-slate-600 shadow">
          ✊ Hand hidden — interaction paused
        </div>
      )}
    </div>
  );
}

function SpeechBubble({ x, y }: { x: MotionValue<number>; y: MotionValue<number> }) {
  const speech = useSceneStore((s) => s.speech);
  return (
    <motion.div className="pointer-events-none absolute left-0 top-0 z-10" style={{ x, y }}>
      <AnimatePresence>
        {speech && (
          <motion.div
            key={speech.id}
            initial={{ opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="speech -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-2xl bg-white px-4 py-2 font-display text-base font-bold text-slate-700 shadow-lg"
          >
            {speech.text}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
