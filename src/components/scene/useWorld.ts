import { useMotionValue } from 'framer-motion';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { FOODS } from '../../game/items';
import * as brain from '../../game/petBrain';
import { SPECIES } from '../../game/species';
import { useGameStore } from '../../store/gameStore';
import { usePetStore } from '../../store/petStore';
import { useSceneStore, type GameId } from '../../store/sceneStore';
import { handFrameStore, useVisionStatus } from '../../store/visionStore';
import { tracker, type GestureEvent, type StaticGesture, type TrackedHand, type Vec2 } from '../../vision';
import type { ArcadeHand } from '../../game/arcade';
import { createArcadeRunner } from './arcadeRunner';

/**
 * The scene's simulation loop. Runs on requestAnimationFrame, reads the latest
 * hand frame from the vanilla store, and drives everything continuous (pet
 * position, look direction, cursors, held items, ball physics) through motion
 * values and direct DOM writes – no React re-render per frame. Discrete
 * outcomes (fed, petted, scored…) are delegated to the pet brain.
 */

/** Hands rarely reach the very edge of the camera frame, so map an inner region to the full scene. */
const MARGIN = 0.08;
const MAX_HANDS = 2;

export const CURSOR_EMOJI: Record<StaticGesture, string> = {
  none: '🖐️',
  open_palm: '✋',
  fist: '✊',
  pinch: '🤏',
  thumbs_up: '👍',
  peace: '✌️',
  point: '☝️',
};

type Held = { kind: 'food'; id: string; emoji: string } | { kind: 'ball' } | null;

interface HandRuntime {
  held: Held;
  heldSince: number;
  impatientFired: boolean;
  stroke: number;
  strokeTick: number;
  vx: number;
  vy: number;
  speed: number;
  pinch: Vec2;
  hoverSpot: number;
  hoverSince: number;
  /** when the current pinch started, and whether it already grabbed/clicked something */
  pinchStartAt: number;
  pinchUsed: boolean;
  /** element currently highlighted under this hand */
  hoverEl: HTMLElement | null;
}

type Target = { kind: 'click'; el: HTMLElement } | { kind: 'food'; id: string; el: HTMLElement } | { kind: 'ball' } | { kind: 'spot'; i: number };

export interface WorldDom {
  scene: RefObject<HTMLDivElement | null>;
  cursors: RefObject<(HTMLDivElement | null)[]>;
  held: RefObject<(HTMLDivElement | null)[]>;
  ball: RefObject<HTMLDivElement | null>;
  fiveTarget: RefObject<HTMLDivElement | null>;
  /** canvas the arcade mini-games draw on */
  arcade: RefObject<HTMLCanvasElement | null>;
}

export interface Layout {
  w: number;
  h: number;
  size: number;
  floor: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export const HIDE_SPOTS = [0.2, 0.5, 0.8];

/** Latest pet head position in scene px – lets toolbar buttons spawn effects in the right place. */
export const petHead = { x: 0, y: 0 };

export function useWorld(dom: WorldDom) {
  const petX = useMotionValue(400);
  const petY = useMotionValue(400);
  const facing = useMotionValue(1);
  const lookX = useMotionValue(0);
  const lookY = useMotionValue(0);
  const petOpacity = useMotionValue(1);
  const [layout, setLayout] = useState<Layout>({ w: 800, h: 500, size: 220, floor: 420 });
  const layoutRef = useRef(layout);

  // ------------------------------------------------------------ layout
  useEffect(() => {
    const el = dom.scene.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const size = clamp(Math.min(w * 0.3, h * 0.46), 120, 300);
      const floor = h * 0.86;
      const prev = layoutRef.current;
      const next = { w, h, size, floor };
      layoutRef.current = next;
      setLayout(next);
      petY.set(floor);
      petX.set(first ? w / 2 : (petX.get() / prev.w) * w);
      first = false;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [dom.scene, petX, petY]);

  // ------------------------------------------------------------ simulation
  useEffect(() => {
    const L = layoutRef;
    const rt = new Map<string, HandRuntime>();
    const rtFor = (id: string) => {
      let r = rt.get(id);
      if (!r) {
        r = { held: null, heldSince: 0, impatientFired: false, stroke: 0, strokeTick: 0, vx: 0, vy: 0, speed: 0, pinch: { x: 0, y: 0 }, hoverSpot: -1, hoverSince: 0, pinchStartAt: 0, pinchUsed: true, hoverEl: null };
        rt.set(id, r);
      }
      return r;
    };

    let targetX: number | null = null;
    let nextWanderAt = performance.now() + 5000;
    let walking = false;
    let prevGame: GameId | null = null;
    let prevRun = -1;
    const arcade = createArcadeRunner(() => dom.arcade.current, () => L.current);
    let petOpacityTarget = 1;
    let lastWave = 0;
    let anticipatingPrev = false;

    const ball = { x: 0, y: 0, vx: 0, vy: 0, held: false, live: false, carried: false, carriedUntil: 0, spin: 0 };
    const finger = { armed: true, lastPoint: { x: -9999, y: -9999 }, lastAt: 0 };
    const hide = { nextAt: 0 };
    const five = { nextAt: 0, deadline: 0 };

    const toScene = (p: Vec2): Vec2 => {
      const { w, h } = L.current;
      return {
        x: clamp((p.x - MARGIN) / (1 - 2 * MARGIN), 0, 1) * w,
        y: clamp((p.y - MARGIN) / (1 - 2 * MARGIN), 0, 1) * h,
      };
    };

    const geometry = () => {
      const { size } = L.current;
      const x = petX.get();
      const y = petY.get();
      return {
        head: { x, y: y - size * 0.56 },
        mouth: { x, y: y - size * 0.47 },
        body: { x, y: y - size * 0.42 },
        bodyR: size * 0.42,
        paw: { x: x + facing.get() * size * 0.3, y: y - size * 0.58 },
      };
    };

    const showHeld = (i: number, r: HandRuntime, p: Vec2) => {
      const el = dom.held.current?.[i];
      if (!el) return;
      if (r.held?.kind === 'food') {
        if (el.textContent !== r.held.emoji) el.textContent = r.held.emoji;
        el.style.opacity = '1';
        el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -60%)`;
      } else if (el.style.opacity !== '0') el.style.opacity = '0';
    };

    const releaseHeld = (r: HandRuntime, thrown: boolean) => {
      if (r.held?.kind === 'ball') {
        ball.held = false;
        ball.live = true;
        if (thrown) {
          ball.vx = clamp(r.vx * 0.9, -1600, 1600);
          ball.vy = clamp(r.vy * 0.9, -1600, 1200);
          if (Math.hypot(ball.vx, ball.vy) > 300) sfx.whoosh();
        }
      } else if (r.held?.kind === 'food' && Math.random() < 0.5 && !useSceneStore.getState().sleeping) {
        brain.say('Hey! Where did my snack go?', 1800);
      }
      r.held = null;
    };

    // ---------------------------------------------------- mini-game setup
    const startHideRound = (t: number) => {
      const spot = Math.floor(Math.random() * HIDE_SPOTS.length);
      useGameStore.setState({
        hide: { phase: 'hiding', spot, checked: [], shake: null },
        hint: 'Close your eyes… your pet is hiding!',
      });
      petOpacityTarget = 0;
      hide.nextAt = t + 2400;
    };

    const checkSpot = (i: number, t: number) => {
      const s = useGameStore.getState().hide;
      if (s.phase !== 'seeking' || s.checked.includes(i)) return;
      const { w, floor, size } = L.current;
      const at = { x: HIDE_SPOTS[i] * w, y: floor - size * 0.9 };
      if (i === s.spot) {
        useGameStore.setState({ hide: { ...s, phase: 'found' }, hint: 'Found! Get ready for the next round…' });
        petOpacityTarget = 1;
        brain.say('You found me!! 🎉');
        brain.gamePoint(at, { energy: 2 });
        hide.nextAt = t + 2600;
      } else {
        const checked = [...s.checked, i];
        useGameStore.setState({
          hide: { ...s, checked, shake: { spot: i, at: t } },
          hint: checked.length >= HIDE_SPOTS.length - 1 ? 'Only one spot left…' : 'Not there! Keep looking.',
        });
        brain.spawn('text', at.x, at.y, 1, 'Not here!');
        sfx.boing();
      }
    };

    const initGame = (game: GameId | null, t: number) => {
      const { w, h } = L.current;
      petOpacityTarget = 1;
      targetX = null;
      useGameStore.setState({ hint: null });
      if (!game || !arcade.start(game, t)) arcade.stop();
      if (game === 'ball') {
        Object.assign(ball, { x: w * 0.5, y: h * 0.2, vx: rand(-150, 150), vy: 0, held: false, live: true, carried: false });
        useGameStore.setState({ hint: 'Pinch the ball to grab it, then let go to throw — or swipe left/right to kick it!' });
      } else if (game === 'finger') {
        finger.armed = true;
        finger.lastPoint = { x: -9999, y: -9999 };
        useGameStore.setState({ hint: 'Point with your index finger and lead your pet around. It gets a point each time it reaches you!' });
      } else if (game === 'hide') {
        startHideRound(t);
      } else if (game === 'highfive') {
        useGameStore.setState({ highfive: { phase: 'moving', deadline: 0 }, hint: 'When the paw goes up, show an open palm and touch it!' });
        five.nextAt = t + 600;
        targetX = rand(0.3, 0.7) * w;
      }
    };

    // ---------------------------------------------------- gesture events
    const onEvent = (e: GestureEvent) => {
      const t = performance.now();
      const scene = useSceneStore.getState();
      const g = geometry();
      switch (e.type) {
        case 'hand-enter':
          brain.noticedHand();
          break;
        case 'hand-leave': {
          const r = rt.get(e.handId);
          if (r) {
            releaseHeld(r, false);
            setHover(r, null);
          }
          rt.delete(e.handId);
          break;
        }
        case 'pinch-start': {
          // actual grabbing happens in the frame loop, which keeps trying for a
          // short grace period – so a pinch that closes slightly off-target still works
          const r = rtFor(e.hand.id);
          r.pinchStartAt = t;
          r.pinchUsed = !!r.held;
          if (arcade.active) arcade.event({ type: 'pinch-start', at: toScene(e.hand.pinchPoint), handId: e.hand.id });
          break;
        }
        case 'pinch-end': {
          const r = rt.get(e.hand.id);
          if (!r) break;
          r.pinchUsed = true;
          // forgiving feed: letting go of food close to the mouth still counts
          if (r.held?.kind === 'food' && dist(r.pinch, g.mouth) < L.current.size * 0.5 && petOpacity.get() > 0.5) {
            brain.feed(r.held.id, g.mouth);
            r.held = null;
          } else if (r.held) releaseHeld(r, true);
          break;
        }
        case 'swipe': {
          const dir = e.direction === 'right' ? 1 : -1;
          if (arcade.active) {
            if (e.direction === 'left' || e.direction === 'right') arcade.event({ type: 'swipe', direction: e.direction });
          } else if (scene.game === 'ball' && !ball.held) {
            if (ball.carried) ball.carried = false;
            ball.vx = dir * 950;
            ball.vy = -600;
            ball.live = true;
            sfx.whoosh();
            brain.touch();
          } else if (!scene.game && !scene.sleeping) {
            targetX = clamp(petX.get() + dir * L.current.w * 0.28, 0, L.current.w);
            brain.touch();
          }
          break;
        }
        case 'gesture':
          if (arcade.active) {
            // arcade games use the hand as a controller – keep the pet's own reactions out of the way
            arcade.event({ type: 'gesture', name: e.name });
            if (e.name === 'peace' && !arcade.capturesGestures()) brain.openPlayMenu();
          } else if (e.name === 'thumbs_up') brain.thumbsUpReward(g.head);
          else if (e.name === 'peace') brain.openPlayMenu();
          else if (e.name === 'fist') brain.confusedByFist();
          else if (e.name === 'open_palm' && !scene.game) {
            brain.noticedHand();
            if (!scene.sleeping && t - lastWave > 8000) {
              lastWave = t;
              brain.react('happy', 900);
            }
          }
          break;
      }
    };

    // ---- magnetic hit-testing for grabbable / clickable things ----
    let rectCache: { at: number; items: { el: HTMLElement; kind: 'click' | 'food'; l: number; t: number; r: number; b: number }[] } = { at: -1, items: [] };
    const targetRects = (t: number) => {
      if (t - rectCache.at < 250) return rectCache.items;
      const sceneEl = dom.scene.current;
      if (!sceneEl) return [];
      const base = sceneEl.getBoundingClientRect();
      const items: typeof rectCache.items = [];
      sceneEl.querySelectorAll<HTMLElement>('[data-air-click],[data-food]').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width) return;
        items.push({ el, kind: el.dataset.food ? 'food' : 'click', l: b.left - base.left, t: b.top - base.top, r: b.right - base.left, b: b.bottom - base.top });
      });
      rectCache = { at: t, items };
      return items;
    };

    const findTarget = (p: Vec2, t: number, game: GameId | null): Target | null => {
      const { size } = L.current;
      if (game === 'ball' && !ball.carried && dist(p, ball) < size * 0.45) return { kind: 'ball' };
      // nearest button / food whose rect, padded by a magnetic margin, contains the point
      const pad = Math.max(28, size * 0.16);
      let best: { el: HTMLElement; kind: 'click' | 'food'; d: number } | null = null;
      for (const it of targetRects(t)) {
        const dx = Math.max(it.l - p.x, 0, p.x - it.r);
        const dy = Math.max(it.t - p.y, 0, p.y - it.b);
        const d = Math.hypot(dx, dy);
        if (d <= pad && (!best || d < best.d)) best = { el: it.el, kind: it.kind, d };
      }
      if (best) return best.kind === 'food' ? { kind: 'food', id: best.el.dataset.food!, el: best.el } : { kind: 'click', el: best.el };
      if (game === 'hide') {
        const i = spotAt(p);
        if (i >= 0) return { kind: 'spot', i };
      }
      return null;
    };

    const applyTarget = (r: HandRuntime, target: Target, p: Vec2, t: number) => {
      if (target.kind === 'click') {
        sfx.click();
        brain.spawn('sparkle', p.x, p.y);
        target.el.click();
        rectCache.at = -1;
      } else if (target.kind === 'food') {
        const food = FOODS.find((f) => f.id === target.id);
        if (!food) return;
        r.held = { kind: 'food', id: food.id, emoji: food.emoji };
        r.heldSince = t;
        r.impatientFired = false;
        sfx.pop();
        brain.touch();
      } else if (target.kind === 'ball') {
        r.held = { kind: 'ball' };
        ball.held = true;
        ball.live = false;
        sfx.pop();
      } else checkSpot(target.i, t);
    };

    const setHover = (r: HandRuntime, el: HTMLElement | null) => {
      if (r.hoverEl === el) return;
      if (r.hoverEl) delete r.hoverEl.dataset.hover;
      if (el) el.dataset.hover = 'true';
      r.hoverEl = el;
    };

    const spotAt = (p: Vec2) => {
      const { w, floor, size } = L.current;
      return HIDE_SPOTS.findIndex((sx) => Math.abs(p.x - sx * w) < size * 0.5 && p.y > floor - size * 1.25);
    };

    const offEvents = tracker.events.on(onEvent);

    // ---------------------------------------------------- frame loop
    let raf = 0;
    let last = performance.now();
    let tickAcc = 0;
    let noHandSec = 0;
    const cursorState: { gesture: string; visible: boolean }[] = [
      { gesture: '', visible: false },
      { gesture: '', visible: false },
    ];

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      const { w, h, size, floor } = L.current;
      const scene = useSceneStore.getState();
      const ps = usePetStore.getState();
      const sp = SPECIES[ps.species].personality;
      const game = scene.game;
      const cameraOn = useVisionStatus.getState().cameraOn;

      if (game !== prevGame || scene.gameRun !== prevRun) {
        initGame(game, t);
        prevGame = game;
        prevRun = scene.gameRun;
      }

      const hands: TrackedHand[] = handFrameStore.getState().hands.slice(0, MAX_HANDS);
      noHandSec = cameraOn && hands.length === 0 ? noHandSec + dt : 0;
      const g = geometry();
      petHead.x = g.head.x;
      petHead.y = g.head.y;
      const scaleX = w / (1 - 2 * MARGIN);
      const scaleY = h / (1 - 2 * MARGIN);
      const startleSpeed = sp.startleSpeed * (w / 900);

      let primary: { hand: TrackedHand; palm: Vec2; tip: Vec2 } | null = null;
      let heldFoodAt: Vec2 | null = null;
      let anticipating = false;
      const arcadeHands: ArcadeHand[] = [];

      for (let i = 0; i < MAX_HANDS; i++) {
        const hand = hands[i];
        const cursor = dom.cursors.current?.[i];
        if (!hand) {
          if (cursor && cursorState[i].visible) {
            cursor.style.opacity = '0';
            cursorState[i].visible = false;
          }
          const heldEl = dom.held.current?.[i];
          if (heldEl) heldEl.style.opacity = '0';
          continue;
        }
        const r = rtFor(hand.id);
        const palm = toScene(hand.palm);
        const pinch = toScene(hand.pinchPoint);
        const tip = toScene(hand.indexTip);
        r.pinch = pinch;
        r.vx = hand.velocity.x * scaleX;
        r.vy = hand.velocity.y * scaleY;
        r.speed = Math.hypot(r.vx, r.vy);
        arcadeHands.push({ id: hand.id, palm, tip, pinch, gesture: hand.gesture, pinching: hand.pinching, vx: r.vx, vy: r.vy });

        // cursor
        if (cursor) {
          // glide from palm to the pinch point as the fingers close, so you can see where a grab will land
          const k = r.held ? 1 : Math.min(1, hand.pinchStrength * 1.4);
          const anchor = game === 'finger' || hand.gesture === 'point' ? tip : { x: palm.x + (pinch.x - palm.x) * k, y: palm.y + (pinch.y - palm.y) * k };
          cursor.style.setProperty('--pinch', hand.pinchStrength.toFixed(2));
          cursor.style.transform = `translate(${anchor.x}px, ${anchor.y}px) translate(-50%, -50%)`;
          if (!cursorState[i].visible) {
            cursor.style.opacity = '1';
            cursorState[i].visible = true;
          }
          const gKey = `${hand.gesture}|${game === 'finger'}`;
          if (cursorState[i].gesture !== gKey) {
            cursorState[i].gesture = gKey;
            cursor.dataset.gesture = hand.gesture;
            cursor.dataset.finger = String(game === 'finger');
            const icon = cursor.querySelector('[data-icon]');
            if (icon) icon.textContent = CURSOR_EMOJI[hand.gesture];
          }
        }

        // a closed fist pauses interaction for that hand
        if (hand.gesture === 'fist') {
          if (r.held) releaseHeld(r, false);
          setHover(r, null);
          showHeld(i, r, pinch);
          continue;
        }
        if (!primary) primary = { hand, palm, tip };

        // hover highlight + grab/click during a short grace window after the pinch closes
        if (!r.held) {
          const target = findTarget(pinch, t, game);
          setHover(r, target && (target.kind === 'click' || target.kind === 'food') ? target.el : null);
          if (hand.pinching && !r.pinchUsed && t - r.pinchStartAt < 450 && target) {
            r.pinchUsed = true;
            setHover(r, null);
            applyTarget(r, target, pinch, t);
          }
        } else setHover(r, null);

        // held food → feed when it reaches the mouth
        if (r.held?.kind === 'food') {
          const d = dist(pinch, g.mouth);
          if (d < size * 0.3 && petOpacity.get() > 0.5) {
            brain.feed(r.held.id, g.mouth);
            r.held = null;
          } else {
            heldFoodAt = pinch;
            if (d < size * 0.9) anticipating = true;
            if (!r.impatientFired && t - r.heldSince > 6000) {
              r.impatientFired = true;
              brain.impatient();
            }
          }
        }
        if (r.held?.kind === 'ball') {
          ball.x = pinch.x;
          ball.y = Math.min(pinch.y, floor - size * 0.11);
          ball.vx = r.vx;
          ball.vy = r.vy;
        }
        showHeld(i, r, pinch);

        // petting = a gentle open-hand stroke over the body (dynamic gesture)
        const petGesture = hand.gesture !== 'pinch' && hand.gesture !== 'thumbs_up' && hand.gesture !== 'peace';
        const canPet = !r.held && !hand.pinching && petGesture && petOpacity.get() > 0.5 && (game === null || game === 'ball' || game === 'finger');
        if (canPet && dist(palm, g.body) < g.bodyR * 1.15) {
          if (r.speed > startleSpeed) {
            brain.startled();
            r.stroke = 0;
          } else if (r.speed > 30) {
            const d = r.speed * dt;
            r.stroke += d;
            r.strokeTick += d;
            if (r.strokeTick > size * 0.5) {
              r.strokeTick = 0;
              brain.strokeTick(palm);
            }
            if (r.stroke > size * 2.2) {
              r.stroke = 0;
              brain.petted(palm);
            }
          }
        } else {
          r.stroke = Math.max(0, r.stroke - size * dt);
        }

        // hide & seek: hover an open palm over a spot to peek
        if (game === 'hide' && !hand.pinching) {
          const spot = spotAt(palm);
          if (spot !== r.hoverSpot) {
            r.hoverSpot = spot;
            r.hoverSince = t;
          } else if (spot >= 0 && t - r.hoverSince > 800) {
            checkSpot(spot, t);
            r.hoverSince = t + 99999;
          }
        } else r.hoverSpot = -1;
      }

      if (anticipating !== anticipatingPrev) {
        anticipatingPrev = anticipating;
        useSceneStore.setState({ anticipating });
      }

      // hover progress rings for hide & seek
      if (game === 'hide') {
        const sceneEl = dom.scene.current;
        HIDE_SPOTS.forEach((_, i) => {
          const ring = sceneEl?.querySelector<HTMLElement>(`[data-spot="${i}"] [data-progress]`);
          if (!ring) return;
          let p = 0;
          rt.forEach((r) => {
            if (r.hoverSpot === i) p = Math.max(p, clamp((t - r.hoverSince) / 800, 0, 1));
          });
          ring.style.setProperty('--p', String(p));
        });
      }

      // arcade mini-game (draws on its own canvas, steers the pet)
      const ao = arcade.frame({ t, dt, hands: arcadeHands, pet: { x: petX.get(), head: g.head, mouth: g.mouth } });

      // look at the primary hand (or the ball)
      let lx = 0;
      let ly = 0;
      const lookAt = ao ? ao.look : heldFoodAt ?? (game === 'ball' ? ball : primary ? (game === 'finger' ? primary.tip : primary.palm) : null);
      if (lookAt) {
        lx = clamp((lookAt.x - g.head.x) / (w * 0.22), -1, 1);
        ly = clamp((lookAt.y - g.head.y) / (h * 0.3), -1, 1);
      }
      const k = Math.min(1, dt * 8);
      lookX.set(lookX.get() + (lx - lookX.get()) * k);
      lookY.set(lookY.get() + (ly - lookY.get()) * k);

      // ------------------------------------------------ behaviour per mode
      const energyMul = 0.55 + 0.45 * (ps.stats.energy / 100);
      let speed = 150 * sp.agility * energyMul * (size / 220);
      let moveLocked = scene.sleeping;
      const busy = scene.anim && t < scene.animUntil && ['eat', 'yuck', 'refuse', 'surprised', 'confused', 'highfive'].includes(scene.anim);
      if (busy) moveLocked = true;

      if (ao) {
        // the game decides where the pet goes; eating mid-game must not freeze it
        targetX = ao.targetX;
        speed *= ao.speedMul;
        moveLocked = false;
      } else if (game === 'ball') {
        const R = size * 0.11;
        const ground = floor - R;
        if (ball.carried) {
          ball.x = petX.get() + facing.get() * size * 0.08;
          ball.y = g.mouth.y + R * 0.2;
          if (t > ball.carriedUntil) {
            ball.carried = false;
            ball.vx = -facing.get() * rand(150, 350);
            ball.vy = -450;
            ball.live = false;
            brain.say('Again! Throw it again!', 1600);
          }
        } else if (!ball.held) {
          ball.vy += 1900 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.y > ground) {
            ball.y = ground;
            ball.vy = Math.abs(ball.vy) > 140 ? -ball.vy * 0.55 : 0;
            ball.vx *= Math.pow(0.35, dt);
          }
          if (ball.y < R) {
            ball.y = R;
            ball.vy = Math.abs(ball.vy) * 0.5;
          }
          if (ball.x < R) {
            ball.x = R;
            ball.vx = Math.abs(ball.vx) * 0.7;
          } else if (ball.x > w - R) {
            ball.x = w - R;
            ball.vx = -Math.abs(ball.vx) * 0.7;
          }
          if (ball.live && !moveLocked && Math.abs(petX.get() - ball.x) < size * 0.28 && ball.y > floor - size * 0.8) {
            ball.carried = true;
            ball.carriedUntil = t + 1300;
            ball.live = false;
            usePetStore.getState().bumpTotal('catches');
            brain.gamePoint(g.head, { energy: 3, challenge: 'catch' });
          }
        }
        ball.spin += (ball.vx * dt) / R;
        const bEl = dom.ball.current;
        if (bEl) {
          bEl.style.width = bEl.style.height = `${R * 2}px`;
          bEl.style.fontSize = `${R * 1.9}px`;
          bEl.style.transform = `translate(${ball.x - R}px, ${ball.y - R}px) rotate(${ball.spin}rad)`;
        }
        targetX = ball.carried ? null : ball.live || ball.held ? ball.x : targetX;
        speed *= 2;
      } else if (game === 'finger') {
        if (primary && primary.hand.gesture !== 'fist') {
          const p = primary.tip;
          targetX = p.x;
          speed *= 1.7;
          if (!finger.armed && dist(p, finger.lastPoint) > size * 1.1) finger.armed = true;
          const reach = Math.abs(petX.get() - p.x) < size * 0.3 && p.y > g.head.y - size * 0.9;
          if (reach && finger.armed && t - finger.lastAt > 1200) {
            finger.armed = false;
            finger.lastAt = t;
            finger.lastPoint = p;
            brain.gamePoint(p, { energy: 2 });
          }
        }
      } else if (game === 'hide') {
        moveLocked = true;
        const hs = useGameStore.getState().hide;
        if (hs.phase === 'hiding' && t > hide.nextAt) {
          petX.set(HIDE_SPOTS[hs.spot] * w);
          useGameStore.setState({ hide: { ...hs, phase: 'seeking' }, hint: 'Where is it? Hover an open palm over a hiding spot (or pinch it) to look.' });
        } else if (hs.phase === 'found' && t > hide.nextAt) {
          startHideRound(t);
        }
      } else if (game === 'highfive') {
        const hf = useGameStore.getState().highfive;
        if (hf.phase === 'moving') {
          if (targetX === null || (Math.abs((targetX ?? 0) - petX.get()) < 6 && t > five.nextAt)) {
            facing.set(petX.get() > w / 2 ? -1 : 1);
            five.deadline = t + 4200;
            brain.react('highfive', 4200);
            brain.say('High five! ✋', 1500);
            useGameStore.setState({ highfive: { phase: 'ready', deadline: five.deadline } });
            targetX = null;
          }
        } else if (hf.phase === 'ready') {
          moveLocked = true;
          for (const hand of hands) {
            if (hand.gesture === 'fist' || hand.pinching) continue;
            const palm = toScene(hand.palm);
            if (dist(palm, g.paw) < size * 0.28) {
              sfx.clap();
              brain.spawn('star', g.paw.x, g.paw.y, 6);
              usePetStore.getState().bumpTotal('highFives');
              brain.gamePoint(g.paw, { energy: 1, challenge: 'highFive' });
              useGameStore.setState({ highfive: { phase: 'success', deadline: 0 } });
              five.nextAt = t + 1500;
              break;
            }
          }
          if (useGameStore.getState().highfive.phase === 'ready' && t > five.deadline) {
            brain.react('sad', 1400);
            brain.say('Left hanging… 😢', 1600);
            sfx.sad();
            useGameStore.setState({ highfive: { phase: 'missed', deadline: 0 } });
            five.nextAt = t + 1500;
          }
        } else if (t > five.nextAt) {
          targetX = rand(0.25, 0.75) * w;
          useGameStore.setState({ highfive: { phase: 'moving', deadline: 0 } });
        }
        const fEl = dom.fiveTarget.current;
        if (fEl) {
          const ready = useGameStore.getState().highfive.phase === 'ready';
          fEl.style.opacity = ready ? '1' : '0';
          fEl.style.transform = `translate(${g.paw.x}px, ${g.paw.y}px) translate(-50%, -50%)`;
        }
      } else {
        // free roaming
        if (heldFoodAt) {
          targetX = heldFoodAt.x;
        } else if (primary && primary.hand.gesture === 'open_palm' && (ps.species === 'dog' || ps.species === 'penguin')) {
          targetX = primary.palm.x; // loyal pets come to your hand
        } else if (t > nextWanderAt && !scene.sleeping) {
          targetX = rand(0.2, 0.8) * w;
          nextWanderAt = t + (sp.wanderEvery + Math.random() * sp.wanderEvery) * 1000;
        }
      }

      // ------------------------------------------------ move the pet
      let walkingNow = false;
      if (targetX !== null && !moveLocked) {
        const x = petX.get();
        const dx = clamp(targetX, size * 0.35, w - size * 0.35) - x;
        if (Math.abs(dx) > 5) {
          const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          petX.set(x + step);
          facing.set(Math.sign(dx));
          walkingNow = Math.abs(dx) > 14;
        } else if (!game) targetX = null;
      }
      if (walkingNow !== walking) {
        walking = walkingNow;
        if (walking) useSceneStore.setState({ base: 'walk' });
        else if (useSceneStore.getState().base === 'walk') useSceneStore.setState({ base: 'idle' });
      }

      const o = petOpacity.get();
      if (Math.abs(o - petOpacityTarget) > 0.01) petOpacity.set(o + (petOpacityTarget - o) * Math.min(1, dt * 6));

      // ------------------------------------------------ timers
      if (scene.anim && t >= scene.animUntil) useSceneStore.setState({ anim: null, quirk: null });
      if (scene.speech && t >= scene.speech.until) useSceneStore.setState({ speech: null });
      tickAcc += dt;
      if (tickAcc >= 1) {
        brain.brainTick(tickAcc, { handsVisible: hands.length > 0, noHandSec, walking });
        tickAcc = 0;
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      offEvents();
    };
  }, [dom, petX, petY, facing, lookX, lookY, petOpacity]);

  return { petX, petY, facing, lookX, lookY, petOpacity, layout };
}
