import { motion, useTransform, type MotionValue, type TargetAndTransition, type Transition } from 'framer-motion';
import { memo } from 'react';
import { SKINS, type AccessorySlot } from '../../game/items';
import type { QuirkId, SpeciesId } from '../../game/species';
import type { PetAnim } from '../../store/sceneStore';

/**
 * Placeholder vector pet. Everything the rest of the app needs is the props
 * contract (species, anim, look direction…), so this component can later be
 * swapped for Lottie / Rive / sprite sheets / a 3D model without touching game logic.
 */

interface Palette {
  body: string;
  belly: string;
  accent: string;
}

const BASE: Record<SpeciesId, Palette> = {
  cat: { body: '#F7B267', belly: '#FFE8CC', accent: '#E8894A' },
  dog: { body: '#D9A066', belly: '#F7E1C4', accent: '#8B5E3C' },
  rabbit: { body: '#F3EEF8', belly: '#FFFFFF', accent: '#FFB3CF' },
  panda: { body: '#FFFFFF', belly: '#FFFFFF', accent: '#2E2E3A' },
  penguin: { body: '#34405E', belly: '#FFFFFF', accent: '#FFA94D' },
};

export const paletteFor = (species: SpeciesId, skin: string): Palette =>
  SKINS.find((s) => s.id === skin)?.colors?.[species] ?? BASE[species];

type Eyes = 'open' | 'happy' | 'sleep' | 'wide' | 'sad' | 'squint' | 'confused';
type Mouth = 'smile' | 'open' | 'chomp' | 'frown' | 'o' | 'flat' | 'tongue' | 'wavy';

const EXPRESSION: Record<PetAnim, [Eyes, Mouth]> = {
  idle: ['open', 'smile'],
  walk: ['open', 'smile'],
  sleep: ['sleep', 'flat'],
  eat: ['happy', 'chomp'],
  happy: ['happy', 'open'],
  petting: ['happy', 'smile'],
  sad: ['sad', 'frown'],
  excited: ['happy', 'open'],
  play: ['open', 'open'],
  surprised: ['wide', 'o'],
  confused: ['confused', 'wavy'],
  impatient: ['squint', 'flat'],
  refuse: ['squint', 'frown'],
  yuck: ['squint', 'tongue'],
  highfive: ['open', 'open'],
  quirk: ['happy', 'smile'],
};

const INK = '#2B2B3A';

function bodyMotion(anim: PetAnim, quirk: QuirkId | null): { animate: TargetAndTransition; transition: Transition } {
  const base = { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 };
  const loop = (duration: number): Transition => ({ duration, repeat: Infinity, ease: 'easeInOut' });
  const once = (duration: number): Transition => ({ duration, ease: 'easeOut' });
  switch (anim) {
    case 'idle':
      return { animate: { ...base, scaleY: [1, 1.035, 1], scaleX: [1, 0.99, 1] }, transition: loop(2.4) };
    case 'walk':
      return { animate: { ...base, y: [0, -9, 0], rotate: [-4, 4, -4] }, transition: loop(0.45) };
    case 'sleep':
      return { animate: { ...base, y: 12, scaleY: [0.9, 0.94, 0.9], scaleX: 1.05 }, transition: loop(3) };
    case 'eat':
      return { animate: { ...base, rotate: [0, 5, 0, 5, 0], y: [0, 4, 0, 4, 0] }, transition: loop(0.7) };
    case 'happy':
      return { animate: { ...base, y: [0, -16, 0] }, transition: loop(0.55) };
    case 'petting':
      return { animate: { ...base, rotate: [-3, 3, -3], scaleY: [1, 0.96, 1] }, transition: loop(0.9) };
    case 'excited':
      return { animate: { ...base, y: [0, -46, 0, -26, 0], rotate: [0, -10, 10, -4, 0] }, transition: loop(0.95) };
    case 'sad':
      return { animate: { ...base, y: 6, scaleY: 0.93, rotate: -2 }, transition: once(0.6) };
    case 'play':
      return { animate: { ...base, rotate: [-8, 8, -8] }, transition: loop(0.5) };
    case 'surprised':
      return { animate: { ...base, y: [0, -40, 0], scaleX: [1, 0.9, 1], scaleY: [1, 1.15, 1] }, transition: once(0.5) };
    case 'confused':
      return { animate: { ...base, rotate: [0, 14, 14, 10, 14] }, transition: once(1.6) };
    case 'impatient':
      return { animate: { ...base, x: [0, -5, 5, 0], y: [0, -3, 0, -3] }, transition: loop(0.35) };
    case 'refuse':
    case 'yuck':
      return { animate: { ...base, rotate: [0, -9, 9, -9, 9, 0] }, transition: once(0.9) };
    case 'highfive':
      return { animate: { ...base, y: [0, -6, 0] }, transition: loop(0.8) };
    case 'quirk':
      switch (quirk) {
        case 'spin':
          return { animate: { ...base, rotate: [0, 360] }, transition: once(1) };
        case 'hop':
          return { animate: { ...base, y: [0, -44, 0, -30, 0] }, transition: once(1.1) };
        case 'dance':
          return { animate: { ...base, rotate: [-14, 14, -14, 14, 0], x: [-12, 12, -12, 12, 0] }, transition: once(1.6) };
        case 'yawn':
          return { animate: { ...base, scaleY: [1, 1.1, 1.1, 1], scaleX: [1, 0.96, 0.96, 1] }, transition: once(1.6) };
        case 'flop':
          return { animate: { ...base, rotate: [0, 80, 80, 0], y: [0, 20, 20, 0] }, transition: once(1.8) };
        case 'sneeze':
          return { animate: { ...base, rotate: [0, -10, -10, 18, 0], y: [0, -4, -4, 8, 0] }, transition: once(0.9) };
        default:
          return { animate: { ...base, scaleX: [1, 1.12, 0.9, 1.1, 1] }, transition: once(1) };
      }
  }
}

export interface PetProps {
  species: SpeciesId;
  skin: string;
  anim: PetAnim;
  quirk: QuirkId | null;
  equipped: Partial<Record<AccessorySlot, string>>;
  /** -1..1 look direction for the pupils */
  lookX: MotionValue<number>;
  lookY: MotionValue<number>;
  size: number;
}

export const Pet = memo(function Pet({ species, skin, anim, quirk, equipped, lookX, lookY, size }: PetProps) {
  const pal = paletteFor(species, skin);
  const yawning = anim === 'quirk' && quirk === 'yawn';
  const [eyes, mouth] = yawning ? (['sleep', 'o'] as [Eyes, Mouth]) : EXPRESSION[anim];
  const pupilX = useTransform(lookX, (v) => v * 3.2);
  const pupilY = useTransform(lookY, (v) => v * 2.4);
  const { animate, transition } = bodyMotion(anim, quirk);
  const tailFast = anim === 'happy' || anim === 'excited' || anim === 'petting' || anim === 'play';
  const isPenguin = species === 'penguin';
  const dark = species === 'panda' ? pal.accent : species === 'penguin' ? pal.body : pal.accent;

  return (
    <motion.div style={{ width: size, height: size, transformOrigin: '50% 95%' }} animate={animate} transition={transition}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ overflow: 'visible' }}>
        {/* tail */}
        <motion.g
          style={{ originX: '146px', originY: '150px' }}
          animate={{ rotate: anim === 'sleep' ? 0 : tailFast ? [-18, 18, -18] : [-6, 6, -6] }}
          transition={{ duration: tailFast ? 0.3 : 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {species === 'cat' && <path d="M146 152 Q190 146 178 98" stroke={pal.body} strokeWidth="11" fill="none" strokeLinecap="round" />}
          {species === 'dog' && <path d="M146 145 Q172 130 166 108" stroke={pal.body} strokeWidth="10" fill="none" strokeLinecap="round" />}
          {species === 'rabbit' && <circle cx="150" cy="155" r="12" fill={pal.belly} stroke="#e9e1f2" strokeWidth="2" />}
          {species === 'panda' && <circle cx="148" cy="158" r="8" fill={pal.accent} />}
          {species === 'penguin' && <path d="M140 168 L162 178 L142 182 Z" fill={pal.body} />}
        </motion.g>

        {/* feet */}
        <ellipse cx="80" cy="184" rx="15" ry="8" fill={species === 'penguin' ? pal.accent : species === 'panda' ? pal.accent : pal.body} />
        <ellipse cx="120" cy="184" rx="15" ry="8" fill={species === 'penguin' ? pal.accent : species === 'panda' ? pal.accent : pal.body} />

        {/* body */}
        {isPenguin ? (
          <>
            <ellipse cx="100" cy="128" rx="54" ry="60" fill={pal.body} />
            <ellipse cx="100" cy="140" rx="38" ry="44" fill={pal.belly} />
          </>
        ) : (
          <>
            <ellipse cx="100" cy="146" rx="50" ry="42" fill={pal.body} stroke={species === 'panda' || species === 'rabbit' ? '#ece6f3' : 'none'} strokeWidth="2" />
            <ellipse cx="100" cy="152" rx="31" ry="28" fill={pal.belly} />
            {species === 'panda' && <path d="M54 132 Q100 112 146 132 L146 140 Q100 122 54 140 Z" fill={pal.accent} />}
          </>
        )}

        {/* left paw / flipper */}
        {isPenguin ? (
          <ellipse cx="50" cy="132" rx="9" ry="26" fill={pal.body} transform="rotate(18 50 132)" />
        ) : (
          <ellipse cx="70" cy="160" rx="11" ry="14" fill={species === 'panda' ? pal.accent : pal.body} stroke={species === 'rabbit' ? '#ece6f3' : 'none'} strokeWidth="2" />
        )}
        {/* right paw – raises for a high five */}
        <motion.g
          animate={anim === 'highfive' ? { x: 30, y: -72, rotate: -20 } : anim === 'excited' ? { x: 8, y: -30, rotate: 0 } : { x: 0, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 14 }}
        >
          {isPenguin ? (
            <ellipse cx="150" cy="132" rx="9" ry="26" fill={pal.body} transform="rotate(-18 150 132)" />
          ) : (
            <>
              <ellipse cx="130" cy="160" rx="11" ry="14" fill={species === 'panda' ? pal.accent : pal.body} stroke={species === 'rabbit' ? '#ece6f3' : 'none'} strokeWidth="2" />
              {anim === 'highfive' && <ellipse cx="130" cy="156" rx="5" ry="4" fill="#ffb3cf" />}
            </>
          )}
        </motion.g>

        {/* neck accessory */}
        {equipped.neck === 'scarf' && (
          <g>
            <path d="M62 120 Q100 136 138 120 L138 132 Q100 148 62 132 Z" fill="#ef5b6b" />
            <rect x="118" y="128" width="12" height="30" rx="4" fill="#d94656" />
          </g>
        )}
        {equipped.neck === 'bell' && (
          <g>
            <path d="M66 122 Q100 134 134 122 L134 128 Q100 140 66 128 Z" fill="#e05570" />
            <circle cx="100" cy="138" r="7" fill="#ffd23f" stroke="#d9a400" strokeWidth="1.5" />
          </g>
        )}

        {/* ears */}
        {species === 'cat' && (
          <>
            <path d="M58 66 L66 22 L94 50 Z" fill={pal.body} />
            <path d="M142 66 L134 22 L106 50 Z" fill={pal.body} />
            <path d="M66 58 L70 34 L86 50 Z" fill="#FFB5C5" />
            <path d="M134 58 L130 34 L114 50 Z" fill="#FFB5C5" />
          </>
        )}
        {species === 'rabbit' && (
          <motion.g animate={{ rotate: anim === 'sad' || anim === 'surprised' ? 0 : [0, 3, 0] }} transition={{ duration: 2, repeat: Infinity }} style={{ originX: '100px', originY: '60px' }}>
            <ellipse cx="80" cy="30" rx="13" ry="36" fill={pal.body} stroke="#ece6f3" strokeWidth="2" transform={`rotate(${anim === 'sad' ? -40 : -10} 80 62)`} />
            <ellipse cx="80" cy="32" rx="6" ry="26" fill={pal.accent} transform={`rotate(${anim === 'sad' ? -40 : -10} 80 62)`} />
            <ellipse cx="120" cy="30" rx="13" ry="36" fill={pal.body} stroke="#ece6f3" strokeWidth="2" transform={`rotate(${anim === 'sad' ? 40 : 10} 120 62)`} />
            <ellipse cx="120" cy="32" rx="6" ry="26" fill={pal.accent} transform={`rotate(${anim === 'sad' ? 40 : 10} 120 62)`} />
          </motion.g>
        )}
        {species === 'panda' && (
          <>
            <circle cx="62" cy="50" r="17" fill={pal.accent} />
            <circle cx="138" cy="50" r="17" fill={pal.accent} />
          </>
        )}

        {/* head */}
        <circle cx="100" cy="88" r="47" fill={pal.body} stroke={species === 'panda' || species === 'rabbit' ? '#ece6f3' : 'none'} strokeWidth="2" />
        {isPenguin && <path d="M100 66 C80 50 58 66 62 92 C64 110 84 118 100 112 C116 118 136 110 138 92 C142 66 120 50 100 66 Z" fill={pal.belly} />}
        {species === 'dog' && (
          <>
            <ellipse cx="56" cy="88" rx="14" ry="30" fill={pal.accent} transform={`rotate(${anim === 'sad' ? 8 : 18} 56 70)`} />
            <ellipse cx="144" cy="88" rx="14" ry="30" fill={pal.accent} transform={`rotate(${anim === 'sad' ? -8 : -18} 144 70)`} />
            <ellipse cx="117" cy="84" rx="13" ry="12" fill={pal.accent} opacity="0.35" />
            <ellipse cx="100" cy="104" rx="20" ry="13" fill={pal.belly} />
          </>
        )}
        {species === 'cat' && (
          <g stroke={pal.accent} strokeWidth="4" strokeLinecap="round" opacity="0.7">
            <path d="M100 44 L100 56" />
            <path d="M90 46 L92 56" />
            <path d="M110 46 L108 56" />
          </g>
        )}
        {species === 'panda' && (
          <>
            <ellipse cx="82" cy="88" rx="12" ry="15" fill={pal.accent} transform="rotate(-25 82 88)" />
            <ellipse cx="118" cy="88" rx="12" ry="15" fill={pal.accent} transform="rotate(25 118 88)" />
          </>
        )}

        {/* eyes */}
        <Eyes kind={eyes} pupilX={pupilX} pupilY={pupilY} onDark={species === 'panda'} />

        {/* cheeks */}
        <ellipse cx="70" cy="102" rx="8" ry="5" fill="#FF8FAB" opacity={anim === 'sad' ? 0.25 : 0.55} />
        <ellipse cx="130" cy="102" rx="8" ry="5" fill="#FF8FAB" opacity={anim === 'sad' ? 0.25 : 0.55} />

        {/* nose / beak */}
        {species === 'penguin' ? (
          <path d="M89 96 L111 96 L100 108 Z" fill={pal.accent} />
        ) : species === 'dog' || species === 'panda' ? (
          <ellipse cx="100" cy="97" rx="7" ry="5" fill={dark === '#FFFFFF' ? INK : species === 'dog' ? INK : pal.accent} />
        ) : (
          <path d="M96 95 L104 95 L100 100 Z" fill="#FF8FAB" />
        )}
        {species === 'cat' && (
          <g stroke={INK} strokeWidth="1.5" opacity="0.6" strokeLinecap="round">
            <path d="M66 96 L44 92" />
            <path d="M66 101 L44 104" />
            <path d="M134 96 L156 92" />
            <path d="M134 101 L156 104" />
          </g>
        )}

        <MouthShape kind={mouth} beak={isPenguin} />
        {species === 'rabbit' && mouth !== 'open' && mouth !== 'o' && (
          <g>
            <rect x="95.5" y="104" width="4" height="6" rx="1" fill="#fff" stroke="#ddd" strokeWidth="0.8" />
            <rect x="100.5" y="104" width="4" height="6" rx="1" fill="#fff" stroke="#ddd" strokeWidth="0.8" />
          </g>
        )}

        {/* face accessory */}
        {equipped.face === 'monocle' && (
          <g fill="none" stroke="#6b4f3a" strokeWidth="2.5">
            <circle cx="84" cy="88" r="12" />
            <circle cx="116" cy="88" r="12" />
            <path d="M96 88 L104 88" />
          </g>
        )}
        {equipped.face === 'glasses' && (
          <g>
            <rect x="69" y="79" width="28" height="18" rx="8" fill="#1f1f2e" />
            <rect x="103" y="79" width="28" height="18" rx="8" fill="#1f1f2e" />
            <path d="M97 86 L103 86" stroke="#1f1f2e" strokeWidth="3" />
            <path d="M74 83 L82 83" stroke="#fff" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
          </g>
        )}

        {/* head accessory */}
        {equipped.head === 'bow' && (
          <g transform="translate(128 50) rotate(15)">
            <path d="M0 0 L-18 -12 L-18 12 Z" fill="#ff7eb6" />
            <path d="M0 0 L18 -12 L18 12 Z" fill="#ff7eb6" />
            <circle r="6" fill="#ff4f9a" />
          </g>
        )}
        {equipped.head === 'party' && (
          <g>
            <path d="M84 46 L100 2 L116 46 Z" fill="#7ad3ff" />
            <path d="M88 36 L112 36 L110 30 L90 30 Z M93 22 L107 22 L105 16 L95 16 Z" fill="#ffd23f" />
            <circle cx="100" cy="2" r="6" fill="#ff7eb6" />
          </g>
        )}
        {equipped.head === 'flower' && (
          <g transform="translate(72 46)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-9" rx="6" ry="9" fill="#ffc2dc" transform={`rotate(${a})`} />
            ))}
            <circle r="5" fill="#ffd23f" />
          </g>
        )}
        {equipped.head === 'crown' && (
          <g>
            <path d="M76 46 L80 18 L92 32 L100 12 L108 32 L120 18 L124 46 Z" fill="#ffd23f" stroke="#e0a800" strokeWidth="2" />
            <circle cx="100" cy="36" r="4" fill="#ff4f9a" />
          </g>
        )}

        {/* mood overlays */}
        {anim === 'confused' && (
          <motion.text x="150" y="40" fontSize="34" fontWeight="800" fill="#8b7cf6" animate={{ y: [40, 32, 40] }} transition={{ duration: 1, repeat: Infinity }}>
            ?
          </motion.text>
        )}
        {(anim === 'impatient' || anim === 'surprised') && (
          <path d="M146 58 Q152 68 146 74 Q140 68 146 58 Z" fill="#8fd3ff" />
        )}
        {anim === 'sad' && <path d="M78 98 Q81 106 78 110 Q75 106 78 98 Z" fill="#8fd3ff" />}
        {anim === 'sleep' &&
          [0, 1, 2].map((i) => (
            <motion.text
              key={i}
              x={140}
              y={50}
              fontSize={14 + i * 5}
              fontWeight="800"
              fill="#8b7cf6"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0], x: [140, 150 + i * 6], y: [50, 10 - i * 8] }}
              transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }}
            >
              z
            </motion.text>
          ))}
      </svg>
    </motion.div>
  );
});

function Eyes({ kind, pupilX, pupilY, onDark }: { kind: Eyes; pupilX: MotionValue<number>; pupilY: MotionValue<number>; onDark: boolean }) {
  const stroke = onDark ? '#ffffff' : INK;
  const L = 84;
  const R = 116;
  const Y = 88;
  switch (kind) {
    case 'happy':
      return (
        <g fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round">
          <path d={`M${L - 7} ${Y + 2} Q${L} ${Y - 7} ${L + 7} ${Y + 2}`} />
          <path d={`M${R - 7} ${Y + 2} Q${R} ${Y - 7} ${R + 7} ${Y + 2}`} />
        </g>
      );
    case 'sleep':
      return (
        <g fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round">
          <path d={`M${L - 7} ${Y} Q${L} ${Y + 5} ${L + 7} ${Y}`} />
          <path d={`M${R - 7} ${Y} Q${R} ${Y + 5} ${R + 7} ${Y}`} />
        </g>
      );
    case 'squint':
      return (
        <g fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${L - 6} ${Y - 6} L${L + 5} ${Y} L${L - 6} ${Y + 6}`} />
          <path d={`M${R + 6} ${Y - 6} L${R - 5} ${Y} L${R + 6} ${Y + 6}`} />
        </g>
      );
    case 'wide':
      return (
        <g>
          <circle cx={L} cy={Y} r="10" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx={R} cy={Y} r="10" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx={L} cy={Y} r="4" fill={INK} />
          <circle cx={R} cy={Y} r="4" fill={INK} />
        </g>
      );
    default: {
      const sad = kind === 'sad';
      const confused = kind === 'confused';
      return (
        <g>
          {onDark && (
            <>
              <circle cx={L} cy={Y} r="7.5" fill="#fff" />
              <circle cx={R} cy={Y} r="7.5" fill="#fff" />
            </>
          )}
          {/* pupils follow the hand; the group also blinks every few seconds */}
          <motion.g
            style={{ x: pupilX, y: pupilY, originY: `${Y}px` }}
            animate={{ scaleY: [1, 1, 0.1, 1] }}
            transition={{ duration: 4.2, times: [0, 0.93, 0.96, 1], repeat: Infinity }}
          >
            <ellipse cx={L} cy={Y} rx={onDark ? 4.5 : 6.5} ry={onDark ? 5 : 8.5} fill={INK} />
            <ellipse cx={R} cy={Y} rx={confused ? 3.5 : onDark ? 4.5 : 6.5} ry={confused ? 4 : onDark ? 5 : 8.5} fill={INK} />
            <circle cx={L + 2.2} cy={Y - 3} r="2.2" fill="#fff" />
            <circle cx={R + 2.2} cy={Y - 3} r={confused ? 1.2 : 2.2} fill="#fff" />
          </motion.g>
          {sad && (
            <g fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round">
              <path d={`M${L - 8} ${Y - 12} L${L + 6} ${Y - 16}`} />
              <path d={`M${R + 8} ${Y - 12} L${R - 6} ${Y - 16}`} />
            </g>
          )}
          {confused && <path d={`M${R - 8} ${Y - 15} Q${R} ${Y - 20} ${R + 8} ${Y - 15}`} stroke={stroke} strokeWidth="2.5" fill="none" strokeLinecap="round" />}
        </g>
      );
    }
  }
}

function MouthShape({ kind, beak }: { kind: Mouth; beak: boolean }) {
  const Y = beak ? 114 : 105;
  const common = { fill: 'none', stroke: INK, strokeWidth: 2.5, strokeLinecap: 'round' as const };
  switch (kind) {
    case 'smile':
      return beak ? null : <path d={`M91 ${Y} Q95.5 ${Y + 6} 100 ${Y} Q104.5 ${Y + 6} 109 ${Y}`} {...common} />;
    case 'open':
      return (
        <g>
          <path d={`M90 ${Y} Q100 ${Y + 18} 110 ${Y} Z`} fill="#7a2f3f" />
          <ellipse cx="100" cy={Y + 8} rx="5" ry="3" fill="#ff8fab" />
        </g>
      );
    case 'chomp':
      return (
        <motion.ellipse cx="100" cy={Y + 4} rx="7" fill="#7a2f3f" animate={{ ry: [1, 6, 1] }} transition={{ duration: 0.3, repeat: Infinity }} />
      );
    case 'frown':
      return <path d={`M92 ${Y + 6} Q100 ${Y - 1} 108 ${Y + 6}`} {...common} />;
    case 'o':
      return <ellipse cx="100" cy={Y + 4} rx="4.5" ry="5.5" fill="#7a2f3f" />;
    case 'flat':
      return <path d={`M94 ${Y + 3} L106 ${Y + 3}`} {...common} />;
    case 'tongue':
      return (
        <g>
          <path d={`M92 ${Y + 2} Q100 ${Y - 2} 108 ${Y + 2}`} {...common} />
          <path d={`M97 ${Y + 1} Q97 ${Y + 13} 102 ${Y + 12} Q106 ${Y + 10} 104 ${Y + 1}`} fill="#ff8fab" stroke="#e86a8c" strokeWidth="1.2" />
        </g>
      );
    case 'wavy':
      return <path d={`M89 ${Y + 3} Q93 ${Y - 1} 97 ${Y + 3} Q101 ${Y + 7} 105 ${Y + 3} Q109 ${Y - 1} 112 ${Y + 2}`} {...common} />;
  }
}
