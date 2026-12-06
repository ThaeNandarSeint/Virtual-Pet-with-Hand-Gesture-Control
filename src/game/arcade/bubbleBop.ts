import { sfx } from '../../audio/sfx';
import { drawBursts, dist, emoji, rand, type Burst } from './draw';
import type { ArcadeGame } from './types';

/**
 * Bubble Bop – bubbles float up; poke them with a fingertip (or pinch inside).
 * Quick pops chain into a combo that doubles points. Bomb bubbles cost time.
 */
type Kind = 'plain' | 'star' | 'candy' | 'bomb';
interface Bubble {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  kind: Kind;
}
interface S {
  bubbles: Bubble[];
  nextSpawn: number;
  combo: number;
  lastPop: number;
  bursts: Burst[];
  id: number;
}

const CONTENT: Record<Kind, string> = { plain: '', star: '⭐', candy: '🍬', bomb: '💣' };
const POINTS: Record<Kind, number> = { plain: 1, star: 3, candy: 2, bomb: 0 };

export const bubbleBop: ArcadeGame<S> = {
  id: 'bubbles',
  label: 'Bubble Bop',
  emoji: '🫧',
  how: 'Poke bubbles with a fingertip',
  seconds: 60,
  coinsFor: (score) => Math.round(score / 4),
  init(ctx) {
    ctx.hint('Poke bubbles with your fingertip! ⭐ = 3 · 🍬 = 2 · avoid 💣 (−5 s). Pop fast for combos!');
    return { bubbles: [], nextSpawn: 0, combo: 0, lastPop: 0, bursts: [], id: 1 };
  },
  update(s, ctx) {
    const { g, t, dt, size, w, h, elapsed } = ctx;
    ctx.petGoTo(w * 0.5, 0.8);

    // spawn – faster as the game goes on
    if (t > s.nextSpawn) {
      const roll = Math.random();
      const kind: Kind = roll < 0.1 ? 'bomb' : roll < 0.22 ? 'star' : roll < 0.34 ? 'candy' : 'plain';
      const r = rand(0.13, 0.2) * size * (kind === 'plain' ? 1 : 1.1);
      s.bubbles.push({ id: s.id++, x: rand(r, w - r), y: h + r, r, vy: rand(70, 120) * (size / 220) * (1 + elapsed / 70), phase: rand(0, 6.28), kind });
      s.nextSpawn = t + Math.max(330, 850 - elapsed * 9);
    }

    // pokers: every fingertip, plus the pinch point while pinching
    const pokers = ctx.hands.filter((hd) => hd.gesture !== 'fist').flatMap((hd) => (hd.pinching ? [hd.tip, hd.pinch] : [hd.tip]));

    for (let i = s.bubbles.length - 1; i >= 0; i--) {
      const b = s.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(t / 700 + b.phase) * 22 * dt;
      if (b.y < -b.r) {
        s.bubbles.splice(i, 1);
        continue;
      }
      if (!pokers.some((p) => dist(p, b) < b.r * 1.08)) continue;

      // popped!
      s.bubbles.splice(i, 1);
      s.bursts.push({ x: b.x, y: b.y, t0: t, r: b.r, color: b.kind === 'bomb' ? '#ff5d5d' : '#9fd8ff' });
      if (b.kind === 'bomb') {
        sfx.yuck();
        ctx.addTime(-5, b);
        ctx.react('surprised', 900);
        s.combo = 0;
        continue;
      }
      s.combo = t - s.lastPop < 900 ? s.combo + 1 : 1;
      s.lastPop = t;
      const mult = s.combo >= 10 ? 3 : s.combo >= 5 ? 2 : 1;
      ctx.score(POINTS[b.kind] * mult, b, mult > 1 ? `+${POINTS[b.kind] * mult} x${mult}` : undefined);
      sfx.pop();
      if (s.combo === 5 || s.combo === 10 || s.combo === 20) {
        ctx.react('excited', 1200);
        ctx.say(`Combo x${s.combo}! 🔥`, 1200);
      }
    }

    // draw bubbles
    for (const b of s.bubbles) {
      const grad = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      if (b.kind === 'bomb') {
        grad.addColorStop(0, 'rgba(255,220,220,0.5)');
        grad.addColorStop(1, 'rgba(255,90,90,0.45)');
      } else {
        grad.addColorStop(0, 'rgba(255,255,255,0.35)');
        grad.addColorStop(0.8, 'rgba(170,215,255,0.28)');
        grad.addColorStop(1, 'rgba(255,170,230,0.55)');
      }
      g.fillStyle = grad;
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      g.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.18, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fill();
      if (CONTENT[b.kind]) emoji(g, CONTENT[b.kind], b.x, b.y, b.r * 1.05);
    }
    drawBursts(g, s.bursts, t);

    // combo meter
    if (s.combo >= 2 && t - s.lastPop < 900) {
      g.save();
      g.globalAlpha = 1 - (t - s.lastPop) / 900;
      g.font = `800 ${Math.round(size * 0.16)}px "Baloo 2", sans-serif`;
      g.textAlign = 'right';
      g.fillStyle = '#ff5fa2';
      g.fillText(`combo ${s.combo}`, w - 16, size * 0.25);
      g.restore();
    }
  },
};
