import { sfx } from '../../audio/sfx';
import { arcadeById, type ArcadeCtx, type ArcadeEvent, type ArcadeGame, type ArcadeHand } from '../../game/arcade';
import * as brain from '../../game/petBrain';
import { SPECIES } from '../../game/species';
import { useGameStore } from '../../store/gameStore';
import { usePetStore } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import type { Vec2 } from '../../vision';
import type { Layout } from './useWorld';

interface Popup {
  text: string;
  x: number;
  y: number;
  t0: number;
  color: string;
}

interface Active {
  def: ArcadeGame;
  state: unknown;
  startedAt: number;
  score: number;
  lives: number | null;
  timeLeft: number | null;
  over: boolean;
  popups: Popup[];
  // per-frame outputs requested by the game
  goTo: number | null;
  speedMul: number;
  look: Vec2 | null;
  shownSecond: number;
}

export interface ArcadeFrameInput {
  t: number;
  dt: number;
  hands: ArcadeHand[];
  pet: { x: number; head: Vec2; mouth: Vec2 };
}

export interface ArcadeFrameOutput {
  targetX: number | null;
  speedMul: number;
  look: Vec2 | null;
}

/**
 * Hosts one arcade game at a time inside the pet scene: owns the canvas,
 * the timer / lives / score bookkeeping and floating score pop-ups, and hands
 * the game a small ArcadeCtx API. Framework-free – driven by the world loop.
 */
export function createArcadeRunner(canvas: () => HTMLCanvasElement | null, layout: () => Layout) {
  let a: Active | null = null;
  let lastFrame: ArcadeFrameInput | null = null;

  const g2d = () => {
    const c = canvas();
    if (!c) return null;
    const { w, h } = layout();
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return g;
  };

  const finish = () => {
    if (!a || a.over) return;
    a.over = true;
    const coins = a.def.coinsFor(Math.max(0, a.score));
    brain.finishArcade(a.def.id, Math.max(0, a.score), coins);
    useGameStore.setState((st) => ({ arcade: { ...st.arcade, timeLeft: a?.timeLeft === null ? null : 0 } }));
  };

  const ctxFor = (inp: ArcadeFrameInput, g: CanvasRenderingContext2D): ArcadeCtx => {
    const act = a!;
    const { w, h, size, floor } = layout();
    const sp = SPECIES[usePetStore.getState().species];
    return {
      t: inp.t,
      dt: inp.dt,
      elapsed: (inp.t - act.startedAt) / 1000,
      w,
      h,
      size,
      floor,
      hands: inp.hands,
      g,
      pet: { ...inp.pet, species: sp.id, loves: sp.loves, dislikes: sp.dislikes },
      petGoTo: (x, mul = 1) => {
        act.goTo = x;
        act.speedMul = mul;
      },
      lookAt: (p) => {
        act.look = p;
      },
      score: (points, at, label) => {
        act.score += points;
        useSceneStore.setState({ score: Math.max(0, act.score) });
        act.popups.push({ text: label ?? `${points > 0 ? '+' : ''}${points}`, x: at.x, y: at.y, t0: inp.t, color: points >= 0 ? '#f59e0b' : '#ef4444' });
      },
      loseLife: (at, label) => {
        if (act.lives === null) return;
        act.lives = Math.max(0, act.lives - 1);
        useGameStore.setState((st) => ({ arcade: { ...st.arcade, lives: act.lives } }));
        act.popups.push({ text: label ?? '💔', x: at.x, y: at.y, t0: inp.t, color: '#ef4444' });
        if (act.lives === 0) setTimeout(() => a === act && finish(), 600);
      },
      addTime: (sec, at) => {
        if (act.timeLeft === null) return;
        act.timeLeft = Math.max(0, act.timeLeft + sec);
        act.popups.push({ text: `${sec > 0 ? '+' : ''}${sec}s`, x: at.x, y: at.y, t0: inp.t, color: sec > 0 ? '#22c55e' : '#ef4444' });
      },
      popup: (text, at, color = '#8b5cf6') => {
        act.popups.push({ text, x: at.x, y: at.y, t0: inp.t, color });
      },
      hint: (text) => useGameStore.setState({ hint: text }),
      react: (anim, ms) => brain.react(anim, ms),
      say: (text, ms) => brain.say(text, ms),
      hearts: (at, n = 3) => brain.spawn('heart', at.x, at.y, n),
      changeStats: (d) => usePetStore.getState().changeStats(d),
      end: finish,
    };
  };

  return {
    /** Starts (or restarts) the game with this id. Returns false if it isn't an arcade game. */
    start(id: string, t: number): boolean {
      const def = arcadeById(id);
      if (!def) {
        this.stop();
        return false;
      }
      a = { def, state: null, startedAt: t, score: 0, lives: def.lives ?? null, timeLeft: def.seconds ?? null, over: false, popups: [], goTo: null, speedMul: 1, look: null, shownSecond: -1 };
      useGameStore.setState({ arcade: { lives: a.lives, timeLeft: a.timeLeft, result: null } });
      const g = g2d();
      if (g && lastFrame) a.state = def.init(ctxFor({ ...lastFrame, t }, g));
      return true;
    },

    stop() {
      a = null;
      g2d();
    },

    get active() {
      return a?.def ?? null;
    },

    /** Should the pet's normal reactions to static gestures be suppressed? */
    capturesGestures() {
      return !!a && !a.over && !!a.def.capturesGestures;
    },

    frame(inp: ArcadeFrameInput): ArcadeFrameOutput | null {
      lastFrame = inp;
      if (!a) return null;
      const g = g2d();
      if (!g) return null;
      const ctx = ctxFor(inp, g);
      if (a.state === null) a.state = a.def.init(ctx);
      a.goTo = null;
      a.look = null;

      if (!a.over) {
        if (a.timeLeft !== null) {
          a.timeLeft = Math.max(0, a.timeLeft - inp.dt);
          const sec = Math.ceil(a.timeLeft);
          if (sec !== a.shownSecond) {
            a.shownSecond = sec;
            useGameStore.setState((st) => ({ arcade: { ...st.arcade, timeLeft: sec } }));
            if (sec <= 5 && sec > 0) sfx.click();
          }
          if (a.timeLeft <= 0) finish();
        }
        if (!a.over) a.def.update(a.state, ctx);
      } else if (a.def.night) {
        // keep the night backdrop while the results card is up
        g.fillStyle = 'rgba(14,18,52,0.6)';
        g.fillRect(0, 0, ctx.w, ctx.h);
      }

      // floating score pop-ups
      for (let i = a.popups.length - 1; i >= 0; i--) {
        const p = a.popups[i];
        const k = (inp.t - p.t0) / 900;
        if (k >= 1) {
          a.popups.splice(i, 1);
          continue;
        }
        g.save();
        g.globalAlpha = 1 - k * k;
        g.font = `800 ${Math.round(ctx.size * 0.14)}px "Baloo 2", Nunito, sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(255,255,255,0.95)';
        g.strokeText(p.text, p.x, p.y - k * 50);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y - k * 50);
        g.restore();
      }
      return { targetX: a.over ? null : a.goTo, speedMul: a.speedMul, look: a.look };
    },

    event(e: ArcadeEvent) {
      if (!a || a.over || !a.def.onEvent || !lastFrame || a.state === null) return;
      const g = canvas()?.getContext('2d');
      if (!g) return;
      // events don't redraw – give the game a ctx whose drawing is harmless
      a.def.onEvent(a.state, e, ctxFor(lastFrame, g));
    },
  };
}
