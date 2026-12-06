import { sfx } from '../../audio/sfx';
import { clamp, dist, emoji, glow, rand, text } from './draw';
import type { ArcadeGame } from './types';
import type { StaticGesture, Vec2 } from '../../vision/types';

/**
 * Firefly Catch – night falls; hover an open hand over fireflies and close it
 * into a fist to scoop them up. Golden ones are worth more; beetles are a bad catch.
 */
type Kind = 'fly' | 'gold' | 'beetle';
interface Fly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  kind: Kind;
}
interface Flying {
  from: Vec2;
  t0: number;
  kind: Kind;
}
interface S {
  flies: Fly[];
  prev: Record<string, StaticGesture>;
  jar: number;
  toJar: Flying[];
  nextSpawn: number;
}

const VALUE: Record<Kind, number> = { fly: 1, gold: 3, beetle: -2 };

export const fireflyCatch: ArcadeGame<S> = {
  id: 'fireflies',
  label: 'Firefly Catch',
  emoji: '✨',
  how: 'Open hand, then close it on fireflies',
  seconds: 60,
  night: true,
  coinsFor: (score) => Math.round(score / 2),
  init(ctx) {
    ctx.hint('Hold an open hand over fireflies, then close it into a fist to catch them. Golden = 3 · avoid beetles 🪲');
    ctx.say('Ooh, it\'s getting dark…', 1600);
    return { flies: [], prev: {}, jar: 0, toJar: [], nextSpawn: 0 };
  },
  update(s, ctx) {
    const { g, t, dt, w, h, size, floor, elapsed } = ctx;
    ctx.petGoTo(w * 0.42, 0.6);

    // the night sky
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, 'rgba(14,18,52,0.82)');
    sky.addColorStop(1, 'rgba(30,24,70,0.62)');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      const sx = (i * 137.5) % w;
      const sy = ((i * 61.3) % (h * 0.45)) + 6;
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(t / 600 + i)})`;
      g.fillRect(sx, sy, 2, 2);
    }

    // keep the air busy
    const want = 6 + Math.min(5, Math.floor(elapsed / 12));
    if (s.flies.length < want && t > s.nextSpawn) {
      const r = Math.random();
      const kind: Kind = r < 0.14 ? 'gold' : r < 0.3 ? 'beetle' : 'fly';
      s.flies.push({ x: rand(0.1, 0.9) * w, y: rand(0.15, 0.7) * floor, vx: rand(-1, 1), vy: rand(-1, 1), phase: rand(0, 6.28), kind });
      s.nextSpawn = t + 350;
    }

    // drift
    const speed = (55 + elapsed * 1.4) * (size / 220);
    for (const f of s.flies) {
      f.vx += Math.sin(t / 500 + f.phase) * dt * 2;
      f.vy += Math.cos(t / 650 + f.phase * 1.7) * dt * 2;
      const n = Math.hypot(f.vx, f.vy) || 1;
      f.vx /= n;
      f.vy /= n;
      f.x += f.vx * speed * dt * (f.kind === 'gold' ? 1.5 : 1);
      f.y += f.vy * speed * dt * (f.kind === 'gold' ? 1.5 : 1);
      if (f.x < 20 || f.x > w - 20) f.vx *= -1;
      if (f.y < h * 0.08 || f.y > floor - size * 0.2) f.vy *= -1;
      f.x = clamp(f.x, 20, w - 20);
      f.y = clamp(f.y, h * 0.08, floor - size * 0.2);
    }

    // catching: the moment a hand closes into a fist
    const cupR = size * 0.42;
    for (const hd of ctx.hands) {
      const before = s.prev[hd.id];
      s.prev[hd.id] = hd.gesture;
      if (hd.gesture !== 'fist') {
        // show the scoop area while the hand is open
        g.save();
        g.setLineDash([6, 8]);
        g.strokeStyle = 'rgba(255,240,170,0.6)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(hd.palm.x, hd.palm.y, cupR, 0, Math.PI * 2);
        g.stroke();
        g.restore();
        continue;
      }
      if (!before || before === 'fist') continue;
      const caught = s.flies.filter((f) => dist(f, hd.palm) < cupR);
      if (!caught.length) {
        ctx.popup('missed!', hd.palm, '#cbd5e1');
        continue;
      }
      s.flies = s.flies.filter((f) => !caught.includes(f));
      let pts = 0;
      for (const f of caught) {
        pts += VALUE[f.kind];
        if (f.kind !== 'beetle') s.toJar.push({ from: { x: f.x, y: f.y }, t0: t, kind: f.kind });
      }
      if (caught.some((f) => f.kind === 'beetle')) {
        sfx.yuck();
        ctx.react('yuck', 1100);
        ctx.say('Ew, a beetle! 🪲', 1300);
      } else {
        sfx.coin();
        if (caught.length >= 2) ctx.react('excited', 1000);
      }
      if (pts > 0) ctx.score(pts, hd.palm, caught.length >= 2 ? `+${pts} ×${caught.length}!` : undefined);
      else ctx.score(pts, hd.palm, `${pts}`);
    }

    // jar
    const jar = { x: w - size * 0.45, y: floor - size * 0.32 };
    glow(g, jar.x, jar.y, size * (0.25 + Math.min(0.4, s.jar * 0.02)), 'rgba(255,240,140,0.75)');
    emoji(g, '🫙', jar.x, jar.y, size * 0.45);
    text(g, String(s.jar), jar.x, jar.y + size * 0.32, size * 0.14, '#fde68a');
    for (let i = s.toJar.length - 1; i >= 0; i--) {
      const f = s.toJar[i];
      const p = Math.min(1, (t - f.t0) / 600);
      const x = f.from.x + (jar.x - f.from.x) * p;
      const y = f.from.y + (jar.y - f.from.y) * p - Math.sin(p * Math.PI) * size * 0.4;
      glow(g, x, y, 18, f.kind === 'gold' ? 'rgba(255,200,60,1)' : 'rgba(220,255,120,1)');
      if (p >= 1) {
        s.toJar.splice(i, 1);
        s.jar++;
      }
    }

    // fireflies (additive glow)
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const f of s.flies) {
      const pulse = 0.6 + 0.4 * Math.sin(t / 180 + f.phase * 3);
      if (f.kind === 'beetle') continue;
      glow(g, f.x, f.y, (f.kind === 'gold' ? 30 : 22) * (0.8 + pulse * 0.4), f.kind === 'gold' ? 'rgba(255,190,40,0.95)' : 'rgba(200,255,110,0.9)', pulse);
      g.fillStyle = '#fffbe0';
      g.beginPath();
      g.arc(f.x, f.y, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    for (const f of s.flies) if (f.kind === 'beetle') emoji(g, '🪲', f.x, f.y, size * 0.16, 0.9, Math.atan2(f.vy, f.vx) + Math.PI / 2);
  },
};
