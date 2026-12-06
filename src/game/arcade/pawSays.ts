import { sfx } from '../../audio/sfx';
import type { StaticGesture } from '../../vision/types';
import { emoji, pick, roundRect, text } from './draw';
import type { ArcadeGame } from './types';

/**
 * Paw Says – a memory game played with poses. The pet shows a sequence of hand
 * poses; you repeat them in order. Each round adds one more pose.
 */
const POSES: { g: StaticGesture; e: string; name: string }[] = [
  { g: 'open_palm', e: '✋', name: 'open palm' },
  { g: 'fist', e: '✊', name: 'fist' },
  { g: 'thumbs_up', e: '👍', name: 'thumbs up' },
  { g: 'peace', e: '✌️', name: 'peace' },
  { g: 'point', e: '☝️', name: 'point' },
  { g: 'pinch', e: '🤏', name: 'pinch' },
];
const byG = (g: StaticGesture) => POSES.find((p) => p.g === g)!;

interface S {
  seq: StaticGesture[];
  phase: 'show' | 'input' | 'between';
  phaseAt: number;
  inputIdx: number;
  deadline: number;
  prev: StaticGesture;
  flash: { ok: boolean; at: number; e: string } | null;
  round: number;
  /** index of the pose whose sound/animation already played */
  shownIdx: number;
}

const SHOW_MS = 950;
const GAP_MS = 250;
const STEP_TIMEOUT = 6000;

const nextPose = (seq: StaticGesture[]) => pick(POSES.filter((p) => p.g !== seq[seq.length - 1])).g;

export const pawSays: ArcadeGame<S> = {
  id: 'paws',
  label: 'Paw Says',
  emoji: '🐾',
  how: 'Copy the pose sequence',
  lives: 3,
  capturesGestures: true,
  coinsFor: (score) => score,
  init(ctx) {
    const seq: StaticGesture[] = [];
    seq.push(nextPose(seq), nextPose(seq));
    ctx.hint('Watch the poses, then copy them in order. Change pose for each step.');
    return { seq, phase: 'show', phaseAt: ctx.t + 600, inputIdx: 0, deadline: 0, prev: 'none', flash: null, round: 1, shownIdx: -1 };
  },
  update(s, ctx) {
    const { g, t, w, size, pet } = ctx;
    ctx.petGoTo(w * 0.5);
    const primary = ctx.hands[0];
    const cardY = pet.head.y - size * 0.75;

    if (s.phase === 'show') {
      const i = Math.floor((t - s.phaseAt) / (SHOW_MS + GAP_MS));
      const within = (t - s.phaseAt) % (SHOW_MS + GAP_MS);
      if (t < s.phaseAt) {
        text(g, `Round ${s.round} – watch!`, w / 2, cardY, size * 0.2, '#8b5cf6');
      } else if (i >= s.seq.length) {
        s.phase = 'input';
        s.inputIdx = 0;
        s.deadline = t + STEP_TIMEOUT;
        s.prev = primary?.gesture ?? 'none';
        ctx.say('Your turn! 👀', 1200);
      } else if (within < SHOW_MS) {
        const pose = byG(s.seq[i]);
        if (s.shownIdx !== i) {
          s.shownIdx = i;
          sfx.click();
          ctx.react('happy', 500);
        }
        const pop = Math.min(1, within / 150);
        roundRect(g, w / 2 - size * 0.42, cardY - size * 0.42, size * 0.84, size * 0.84, 28, 'rgba(255,255,255,0.92)', '#c4b5fd');
        emoji(g, pose.e, w / 2, cardY, size * 0.55 * (0.7 + 0.3 * pop));
        text(g, `${i + 1}/${s.seq.length}`, w / 2, cardY + size * 0.55, size * 0.13, '#8b5cf6');
      }
    } else if (s.phase === 'input') {
      // slots: done ✓, current ?, rest •
      const slot = size * 0.32;
      const x0 = w / 2 - (s.seq.length * slot) / 2 + slot / 2;
      s.seq.forEach((pg, k) => {
        const x = x0 + k * slot;
        const done = k < s.inputIdx;
        roundRect(g, x - slot * 0.42, cardY - slot * 0.42, slot * 0.84, slot * 0.84, 14, done ? 'rgba(187,247,208,0.95)' : k === s.inputIdx ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)', k === s.inputIdx ? '#f472b6' : undefined);
        if (done) emoji(g, byG(pg).e, x, cardY, slot * 0.5);
        else text(g, k === s.inputIdx ? '?' : '•', x, cardY, slot * 0.4, '#a78bfa');
      });
      // timer bar for the current step
      const left = Math.max(0, (s.deadline - t) / STEP_TIMEOUT);
      roundRect(g, w / 2 - size * 0.6, cardY + slot * 0.6, size * 1.2, 8, 4, 'rgba(255,255,255,0.7)');
      roundRect(g, w / 2 - size * 0.6, cardY + slot * 0.6, size * 1.2 * left, 8, 4, left < 0.3 ? '#fb7185' : '#a78bfa');

      // read the (already stabilised) gesture; a *change* of pose is one input
      const cur = primary?.gesture ?? 'none';
      const changed = cur !== s.prev && cur !== 'none';
      s.prev = cur;
      const expected = s.seq[s.inputIdx];
      if (changed) {
        if (cur === expected) {
          sfx.coin();
          s.flash = { ok: true, at: t, e: byG(cur).e };
          s.inputIdx++;
          s.deadline = t + STEP_TIMEOUT;
          if (s.inputIdx >= s.seq.length) {
            ctx.score(s.seq.length, { x: w / 2, y: cardY }, `Round ${s.round} ✓`);
            ctx.react('excited', 1300);
            ctx.say(pick(['Perfect memory!', 'You got it!', 'Paw-some!']), 1300);
            s.round++;
            s.seq.push(nextPose(s.seq));
            s.phase = 'between';
            s.phaseAt = t + 1400;
          }
        } else {
          fail(`Oops – that was ${byG(cur).e}, I showed ${byG(expected).e}`);
        }
      } else if (t > s.deadline) {
        fail(`Too slow! It was ${byG(expected).e} ${byG(expected).name}`);
      }
    } else if (s.phase === 'between' && t > s.phaseAt) {
      s.phase = 'show';
      s.phaseAt = t + 500;
      s.shownIdx = -1;
    }

    // feedback flash
    if (s.flash && t - s.flash.at < 600) {
      const a = 1 - (t - s.flash.at) / 600;
      text(g, s.flash.ok ? '✓' : '✗', w / 2 + size * 0.7, cardY, size * 0.35, s.flash.ok ? '#22c55e' : '#ef4444', a);
    }

    function fail(msg: string) {
      sfx.sad();
      s.flash = { ok: false, at: t, e: '' };
      ctx.loseLife({ x: w / 2, y: cardY });
      ctx.react('sad', 1200);
      ctx.say(msg, 1800);
      // replay the same sequence
      s.phase = 'between';
      s.phaseAt = t + 1600;
    }
  },
};
