import { sfx } from '../../audio/sfx';
import { FOODS } from '../items';
import { clamp, emoji, pick, rand } from './draw';
import type { ArcadeGame } from './types';

/**
 * Snack Rain – treats fall from the sky. Your pet runs under your open hand to
 * catch them in its mouth; swipe to make it dash. Hot peppers and rocks cost a life.
 */
type Kind = 'food' | 'loved' | 'hot' | 'rock';
interface Item {
  x: number;
  y: number;
  vy: number;
  rot: number;
  vr: number;
  e: string;
  kind: Kind;
}
interface S {
  items: Item[];
  nextSpawn: number;
  dashUntil: number;
  dashX: number;
  caught: number;
}

export const snackRain: ArcadeGame<S> = {
  id: 'snacks',
  label: 'Snack Rain',
  emoji: '🍩',
  how: 'Steer your pet with your hand',
  lives: 3,
  coinsFor: (score) => Math.round(score / 2),
  init(ctx) {
    ctx.hint('Move your open hand left/right – your pet follows to catch snacks. Swipe to dash! Avoid 🌶️ and 🪨.');
    return { items: [], nextSpawn: ctx.t + 600, dashUntil: 0, dashX: 0, caught: 0 };
  },
  update(s, ctx) {
    const { g, t, dt, w, size, floor, elapsed, pet } = ctx;
    const goodFoods = FOODS.filter((f) => !pet.dislikes.includes(f.id) && !pet.loves.includes(f.id));
    const loved = FOODS.filter((f) => pet.loves.includes(f.id));

    // steering
    const hand = ctx.hands.find((hd) => hd.gesture !== 'fist');
    if (t < s.dashUntil) ctx.petGoTo(s.dashX, 5);
    else ctx.petGoTo(hand ? hand.palm.x : null, 2.4);

    // spawn
    if (t > s.nextSpawn) {
      const r = Math.random();
      const hazard = Math.min(0.32, 0.14 + elapsed * 0.003);
      let item: Pick<Item, 'e' | 'kind'>;
      if (r < hazard * 0.6) item = { e: '🌶️', kind: 'hot' };
      else if (r < hazard) item = { e: '🪨', kind: 'rock' };
      else if (r < hazard + 0.25 && loved.length) item = { e: pick(loved).emoji, kind: 'loved' };
      else item = { e: pick(goodFoods.length ? goodFoods : FOODS).emoji, kind: 'food' };
      s.items.push({ ...item, x: rand(size * 0.3, w - size * 0.3), y: -size * 0.2, vy: (150 + elapsed * 4) * (size / 220) * rand(0.85, 1.15), rot: 0, vr: rand(-3, 3) });
      s.nextSpawn = t + Math.max(420, 1050 - elapsed * 12);
    }

    const mouth = pet.mouth;
    for (let i = s.items.length - 1; i >= 0; i--) {
      const it = s.items[i];
      it.y += it.vy * dt;
      it.rot += it.vr * dt;
      // landing shadow helps aiming
      const shadowA = clamp(it.y / floor, 0.1, 0.6);
      g.fillStyle = `rgba(0,0,0,${shadowA * 0.25})`;
      g.beginPath();
      g.ellipse(it.x, floor - 4, size * 0.12 * (0.5 + shadowA), size * 0.035, 0, 0, Math.PI * 2);
      g.fill();
      emoji(g, it.e, it.x, it.y, size * 0.26, 1, it.rot);

      const inMouth = Math.abs(it.x - pet.x) < size * 0.34 && it.y > mouth.y - size * 0.2 && it.y < mouth.y + size * 0.25;
      if (inMouth) {
        s.items.splice(i, 1);
        if (it.kind === 'hot') {
          sfx.surprise();
          ctx.loseLife(mouth, '🔥 HOT!');
          ctx.react('surprised', 1100);
          ctx.say(pick(['HOT HOT HOT! 🔥', 'Water! WATER!', '*breathes fire*']), 1400);
        } else if (it.kind === 'rock') {
          sfx.boing();
          ctx.loseLife(mouth, 'Ouch!');
          ctx.react('confused', 1100);
          ctx.say('That\'s… not a snack. 🪨', 1400);
        } else {
          sfx.chomp();
          s.caught++;
          ctx.react('eat', 500);
          ctx.changeStats({ hunger: 0.8 });
          if (it.kind === 'loved') {
            ctx.score(2, mouth, '+2 💗');
            ctx.hearts(mouth, 2);
          } else ctx.score(1, mouth);
        }
        continue;
      }
      if (it.y > floor + size * 0.1) s.items.splice(i, 1); // missed – no penalty
    }

    const next = s.items.filter((it) => it.kind === 'food' || it.kind === 'loved').sort((a, b) => b.y - a.y)[0];
    ctx.lookAt(next ? { x: next.x, y: next.y } : null);
  },
  onEvent(s, e, ctx) {
    if (e.type !== 'swipe') return;
    s.dashX = ctx.pet.x + (e.direction === 'right' ? 1 : -1) * ctx.w * 0.3;
    s.dashUntil = ctx.t + 380;
    sfx.whoosh();
  },
};
