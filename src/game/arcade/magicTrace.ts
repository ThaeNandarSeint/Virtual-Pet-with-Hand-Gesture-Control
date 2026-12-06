import { sfx } from '../../audio/sfx';
import type { Vec2 } from '../../vision/types';
import { dist, emoji, glow, pick, text } from './draw';
import type { ArcadeGame } from './types';

/**
 * Magic Trace – a dotted shape appears; point (or pinch) to draw over it in the
 * air. Accuracy = how much of the shape you covered, minus scribbles off the path.
 * Five shapes per game; a good trace makes the shape come alive.
 */
const N = 48;

type ShapeId = 'circle' | 'star' | 'heart' | 'zigzag' | 'house' | 'bolt' | 'wave';
const REWARD: Record<ShapeId, string> = { circle: '🌕', star: '⭐', heart: '💖', zigzag: '🐍', house: '🏠', bolt: '⚡', wave: '🌊' };

/** shape outlines in unit space (-1..1) */
function outline(id: ShapeId): Vec2[] {
  const pts: Vec2[] = [];
  switch (id) {
    case 'circle':
      for (let i = 0; i <= 60; i++) pts.push({ x: Math.cos((i / 60) * Math.PI * 2 - Math.PI / 2), y: Math.sin((i / 60) * Math.PI * 2 - Math.PI / 2) });
      break;
    case 'star':
      for (let i = 0; i <= 10; i++) {
        const r = i % 2 ? 0.42 : 1;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      break;
    case 'heart':
      for (let i = 0; i <= 60; i++) {
        const tt = (i / 60) * Math.PI * 2;
        pts.push({ x: (16 * Math.sin(tt) ** 3) / 17, y: -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt)) / 17 });
      }
      break;
    case 'zigzag':
      [-1, -0.5, 0, 0.5, 1].forEach((x, i) => pts.push({ x, y: i % 2 ? -0.6 : 0.6 }));
      break;
    case 'house':
      pts.push({ x: -0.8, y: 1 }, { x: -0.8, y: -0.1 }, { x: 0, y: -0.95 }, { x: 0.8, y: -0.1 }, { x: 0.8, y: 1 }, { x: -0.8, y: 1 });
      break;
    case 'bolt':
      pts.push({ x: 0.25, y: -1 }, { x: -0.45, y: 0.1 }, { x: 0.1, y: 0.1 }, { x: -0.3, y: 1 }, { x: 0.5, y: -0.25 }, { x: -0.05, y: -0.25 }, { x: 0.25, y: -1 });
      break;
    case 'wave':
      for (let i = 0; i <= 40; i++) pts.push({ x: -1 + (i / 40) * 2, y: Math.sin((i / 40) * Math.PI * 3) * 0.45 });
      break;
  }
  return pts;
}

/** resample a polyline to n evenly spaced points */
function resample(pts: Vec2[], n: number): Vec2[] {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    segs.push(d);
    total += d;
  }
  const out: Vec2[] = [];
  for (let k = 0; k < n; k++) {
    let target = (k / (n - 1)) * total;
    let i = 0;
    while (i < segs.length - 1 && target > segs[i]) target -= segs[i++];
    const f = segs[i] ? Math.min(1, target / segs[i]) : 0;
    out.push({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * f, y: pts[i].y + (pts[i + 1].y - pts[i].y) * f });
  }
  return out;
}

interface S {
  queue: ShapeId[];
  shape: ShapeId;
  tpl: Vec2[];
  covered: boolean[];
  path: Vec2[];
  off: number;
  onPts: number;
  phase: 'trace' | 'reveal';
  phaseAt: number;
  deadline: number;
  penUpAt: number;
  result: { ok: boolean; acc: number } | null;
  done: number;
}

const SHAPE_SECONDS = 16;

function setup(s: S, ctx: { w: number; h: number; size: number; floor: number; t: number }) {
  const cx = ctx.w * 0.5;
  const cy = Math.min(ctx.h * 0.4, ctx.floor - ctx.size * 1.3);
  const r = Math.min(ctx.w * 0.3, cy - 30, ctx.h * 0.3);
  s.tpl = resample(outline(s.shape), N).map((p) => ({ x: cx + p.x * r, y: cy + p.y * r }));
  s.covered = s.tpl.map(() => false);
  s.path = [];
  s.off = 0;
  s.onPts = 0;
  s.phase = 'trace';
  s.deadline = ctx.t + SHAPE_SECONDS * 1000;
  s.penUpAt = 0;
  s.result = null;
}

export const magicTrace: ArcadeGame<S> = {
  id: 'trace',
  label: 'Magic Trace',
  emoji: '🪄',
  how: 'Draw shapes in the air',
  coinsFor: (score) => score,
  init(ctx) {
    const all: ShapeId[] = ['circle', 'star', 'heart', 'zigzag', 'house', 'bolt', 'wave'];
    const queue = [...all].sort(() => Math.random() - 0.5).slice(0, 5);
    const s = { queue, shape: queue[0], done: 0 } as S;
    setup(s, ctx);
    ctx.hint('Point ☝️ (or pinch 🤏) to draw. Start at the green dot and follow the dotted line.');
    return s;
  },
  update(s, ctx) {
    const { g, t, size, w } = ctx;
    ctx.petGoTo(w * 0.82);
    const tol = Math.max(26, size * 0.17);

    if (s.phase === 'trace') {
      const hand = ctx.hands.find((hd) => hd.pinching || hd.gesture === 'point');
      const pen = hand ? (hand.pinching ? hand.pinch : hand.tip) : null;
      if (pen) {
        const last = s.path[s.path.length - 1];
        if (!last || dist(last, pen) > 4) {
          s.path.push(pen);
          let nearest = Infinity;
          s.tpl.forEach((p, i) => {
            const d = dist(p, pen);
            nearest = Math.min(nearest, d);
            if (d < tol) s.covered[i] = true;
          });
          if (nearest > tol * 1.7) s.off++;
          else s.onPts++;
        }
        s.penUpAt = 0;
        ctx.lookAt(pen);
      } else if (s.path.length && !s.penUpAt) s.penUpAt = t;

      const coverage = s.covered.filter(Boolean).length / N;
      const finished = coverage >= 0.93 || (s.penUpAt && t - s.penUpAt > 700 && coverage >= 0.6) || t > s.deadline;
      if (finished) {
        const cleanliness = 1 - Math.min(0.6, s.off / Math.max(1, s.off + s.onPts));
        const acc = coverage * cleanliness;
        const ok = acc >= 0.6;
        s.result = { ok, acc };
        s.phase = 'reveal';
        s.phaseAt = t;
        if (ok) {
          const pts = Math.round(acc * 10);
          ctx.score(pts, { x: w / 2, y: s.tpl[0].y }, `${Math.round(acc * 100)}% · +${pts}`);
          ctx.react('excited', 1500);
          ctx.say(pick(['✨ Magic!', 'Wow, a real wizard!', 'So pretty!']), 1500);
          sfx.yay();
        } else {
          ctx.popup(`${Math.round(acc * 100)}% – wobbly!`, { x: w / 2, y: s.tpl[0].y }, '#f43f5e');
          ctx.react('confused', 1200);
          sfx.sad();
        }
      }
    } else if (t - s.phaseAt > 1800) {
      s.done++;
      if (s.done >= s.queue.length) return ctx.end();
      s.shape = s.queue[s.done];
      setup(s, ctx);
    }

    // ---- draw template
    const reveal = s.phase === 'reveal' ? Math.min(1, (t - s.phaseAt) / 600) : 0;
    s.tpl.forEach((p, i) => {
      g.fillStyle = s.covered[i] ? '#fbbf24' : 'rgba(255,255,255,0.95)';
      g.strokeStyle = 'rgba(139,92,246,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.x, p.y, s.covered[i] ? 6 : 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    });
    if (s.phase === 'trace') {
      const start = s.tpl[0];
      glow(g, start.x, start.y, 26 + Math.sin(t / 200) * 6, 'rgba(74,222,128,0.9)');
      text(g, 'start', start.x, start.y - 30, 14, '#16a34a');
      // per-shape timer
      const left = Math.max(0, (s.deadline - t) / (SHAPE_SECONDS * 1000));
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(w / 2 - 80, 14, 160, 8);
      g.fillStyle = left < 0.25 ? '#fb7185' : '#a78bfa';
      g.fillRect(w / 2 - 80, 14, 160 * left, 8);
      text(g, `Shape ${s.done + 1}/${s.queue.length}`, w / 2, 36, 16, '#7c3aed');
    }
    // ---- draw the user's ink
    if (s.path.length > 1) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.shadowColor = 'rgba(255,95,162,0.8)';
      g.shadowBlur = 14;
      g.strokeStyle = s.result && !s.result.ok ? 'rgba(244,63,94,0.8)' : '#ff5fa2';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(s.path[0].x, s.path[0].y);
      for (const p of s.path) g.lineTo(p.x, p.y);
      g.stroke();
      g.restore();
    }
    // ---- success: the shape comes alive
    if (s.result?.ok) {
      const c = s.tpl.reduce((a, p) => ({ x: a.x + p.x / N, y: a.y + p.y / N }), { x: 0, y: 0 });
      emoji(g, REWARD[s.shape], c.x, c.y, size * (0.3 + 0.5 * reveal), reveal);
      s.tpl.forEach((p, i) => {
        if (i % 4 === 0) emoji(g, '✨', p.x + (p.x - c.x) * reveal * 0.4, p.y + (p.y - c.y) * reveal * 0.4, 18, 1 - reveal * 0.6);
      });
    }
  },
};
