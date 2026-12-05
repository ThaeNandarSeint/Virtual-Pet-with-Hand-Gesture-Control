import { LM } from './landmarks';
import type { FingerDebug, StaticGesture, Vec3 } from './types';

/**
 * Static gesture classifier.
 *
 * Two independent signals are fused:
 *  1. Geometry on MediaPipe *world* landmarks (metric 3D, centred on the hand).
 *     Finger state comes from joint bend angles, which don't change when the
 *     hand is rotated, tilted or moved closer/further – unlike 2D distances.
 *  2. MediaPipe's trained canned-gesture model (Closed_Fist, Open_Palm,
 *     Pointing_Up, Thumb_Up, Victory) when it is available.
 * Each produces a soft score in [0,1]; the fused score is their average, so a
 * gesture is accepted when both agree, or when one is very sure.
 */

export const GESTURES: StaticGesture[] = ['none', 'open_palm', 'fist', 'pinch', 'thumbs_up', 'peace', 'point'];

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (v: Vec3) => Math.hypot(v.x, v.y, v.z);
const dist3 = (a: Vec3, b: Vec3) => len(sub(a, b));
/** angle in degrees between two direction vectors (0 = same direction = straight joint) */
const bend = (a: Vec3, b: Vec3) => {
  const la = len(a);
  const lb = len(b);
  if (la < 1e-6 || lb < 1e-6) return 0;
  const c = (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

/** total bend along a finger chain (wrist → mcp → pip → dip → tip) */
const chainBend = (w: Vec3[], ids: number[]) => {
  let total = 0;
  for (let i = 1; i < ids.length - 1; i++) {
    total += bend(sub(w[ids[i]], w[ids[i - 1]]), sub(w[ids[i + 1]], w[ids[i]]));
  }
  return total;
};

export interface HandAnalysis {
  thumb: FingerDebug;
  index: FingerDebug;
  middle: FingerDebug;
  ring: FingerDebug;
  pinky: FingerDebug;
  /**
   * thumb-tip ↔ index-tip distance / palm size. The smaller of the 3D (world)
   * and on-screen measurements: depth is least reliable exactly when the two
   * fingertips touch and hide each other, while the 2D view is reliable then.
   */
  pinchRatio: number;
  pinchRatio3d: number;
  pinchRatio2d: number;
  /**
   * 0..1 – the hand is shaped like a pinch rather than a fist: the thumb meets the
   * index *tip* (not its middle segment) and the index tip reaches out from the
   * palm instead of curling into it.
   */
  pinchShape: number;
  /** 0..1 how much the thumb points up on screen */
  thumbUp: number;
  /** 0..1 thumb tip clearly above the other knuckles on screen */
  thumbAbove: number;
  indexTipSpread: number;
}

const finger = (w: Vec3[], mcp: number, pip: number, dip: number, tip: number): FingerDebug => {
  const total = chainBend(w, [LM.WRIST, mcp, pip, dip, tip]);
  // straight finger ≈ 0–40°, relaxed/half bent ≈ 90°, fist ≈ 180–260°
  return { extended: 1 - smoothstep(55, 105, total), curled: smoothstep(105, 165, total) };
};

/**
 * @param screen landmarks in screen space (mirrored, normalised; y down)
 * @param world  MediaPipe world landmarks (metres) – falls back to screen if missing
 */
export function analyseHand(screen: Vec3[], world: Vec3[] | null, aspect: number): HandAnalysis {
  // if world landmarks are missing, use aspect-corrected screen coords (z is roughly in x units)
  const w = world ?? screen.map((p) => ({ x: p.x * aspect, y: p.y, z: p.z * aspect }));
  const palm = Math.max(1e-6, dist3(w[LM.WRIST], w[LM.MIDDLE_MCP]));

  const thumbBend = chainBend(w, [LM.THUMB_CMC, LM.THUMB_MCP, LM.THUMB_IP, LM.THUMB_TIP]);
  const thumbAway = dist3(w[LM.THUMB_TIP], w[LM.INDEX_MCP]) / palm;
  const thumbToPinky = dist3(w[LM.THUMB_TIP], w[LM.PINKY_MCP]) / palm;
  const thumb: FingerDebug = {
    extended: Math.min(1 - smoothstep(35, 75, thumbBend), smoothstep(0.45, 0.75, thumbAway)),
    curled: Math.max(smoothstep(60, 100, thumbBend), 1 - smoothstep(0.35, 0.6, thumbAway), 1 - smoothstep(0.7, 1.0, thumbToPinky)),
  };

  // screen-space thumb direction (thumbs-up must point up on screen)
  const s = screen;
  const tx = (s[LM.THUMB_TIP].x - s[LM.THUMB_MCP].x) * aspect;
  const ty = s[LM.THUMB_TIP].y - s[LM.THUMB_MCP].y;
  const tl = Math.hypot(tx, ty) || 1e-6;
  const thumbUp = smoothstep(0.45, 0.8, -ty / tl);
  const screenPalm = Math.hypot((s[LM.WRIST].x - s[LM.MIDDLE_MCP].x) * aspect, s[LM.WRIST].y - s[LM.MIDDLE_MCP].y) || 1e-6;
  const highestKnuckle = Math.min(s[LM.INDEX_MCP].y, s[LM.INDEX_PIP].y, s[LM.MIDDLE_PIP].y, s[LM.INDEX_DIP].y);
  const thumbAbove = smoothstep(0.05, 0.35, (highestKnuckle - s[LM.THUMB_TIP].y) / screenPalm);

  return {
    thumb,
    index: finger(w, LM.INDEX_MCP, LM.INDEX_PIP, LM.INDEX_DIP, LM.INDEX_TIP),
    middle: finger(w, LM.MIDDLE_MCP, LM.MIDDLE_PIP, 11, LM.MIDDLE_TIP),
    ring: finger(w, LM.RING_MCP, LM.RING_PIP, 15, LM.RING_TIP),
    pinky: finger(w, LM.PINKY_MCP, LM.PINKY_PIP, 19, LM.PINKY_TIP),
    ...pinchMetrics(w, s, palm, screenPalm, aspect),
    thumbUp,
    thumbAbove,
    indexTipSpread: dist3(w[LM.INDEX_TIP], w[LM.MIDDLE_TIP]) / palm,
  };
}

function pinchMetrics(w: Vec3[], s: Vec3[], palm: number, screenPalm: number, aspect: number) {
  const tt3 = dist3(w[LM.THUMB_TIP], w[LM.INDEX_TIP]);
  const pinchRatio3d = tt3 / palm;
  const pinchRatio2d = Math.hypot((s[LM.THUMB_TIP].x - s[LM.INDEX_TIP].x) * aspect, s[LM.THUMB_TIP].y - s[LM.INDEX_TIP].y) / screenPalm;
  // In a fist the thumb rests on the index's middle segment; in a pinch it meets the tip.
  const toPip = dist3(w[LM.THUMB_TIP], w[LM.INDEX_PIP]);
  const thumbAtIndexTip = smoothstep(0.75, 1.15, toPip / Math.max(1e-6, tt3));
  // fist: index tip ≈ 0.35 palm-lengths from its knuckle; pinch: ≈ 0.55–0.75
  const indexOut = smoothstep(0.36, 0.48, dist3(w[LM.INDEX_TIP], w[LM.INDEX_MCP]) / palm);
  return { pinchRatio: Math.min(pinchRatio3d, pinchRatio2d), pinchRatio3d, pinchRatio2d, pinchShape: Math.min(thumbAtIndexTip, indexOut) };
}

export function ruleScores(a: HandAnalysis): Record<StaticGesture, number> {
  const { thumb, index, middle, ring, pinky } = a;
  const min = Math.min;
  const othersCurled = min(middle.curled, ring.curled, pinky.curled);
  const fourCurled = min(index.curled, othersCurled);
  const pinchClose = 1 - smoothstep(0.3, 0.55, a.pinchRatio);
  return {
    none: 0,
    open_palm: min(index.extended, middle.extended, ring.extended, pinky.extended, 0.4 + 0.6 * thumb.extended, 1 - pinchClose * 0.8),
    fist: min(fourCurled, 1 - a.thumbAbove * a.thumbUp, 1 - thumb.extended * 0.6),
    pinch: min(pinchClose, 0.3 + 0.7 * a.pinchShape),
    thumbs_up: min(thumb.extended, fourCurled, Math.max(a.thumbUp, a.thumbAbove)),
    peace: min(index.extended, middle.extended, ring.curled * 0.5 + 0.5 * (1 - ring.extended), pinky.curled * 0.4 + 0.6 * (1 - pinky.extended), smoothstep(0.15, 0.35, a.indexTipSpread)),
    point: min(index.extended, othersCurled * 0.7 + 0.3 * (1 - middle.extended), 1 - pinchClose, 1 - a.thumbAbove * a.thumbUp * 0.7),
  };
}

/** MediaPipe canned gesture names → our gestures */
export const ML_MAP: Record<string, StaticGesture | undefined> = {
  None: 'none',
  Closed_Fist: 'fist',
  Open_Palm: 'open_palm',
  Pointing_Up: 'point',
  Thumb_Up: 'thumbs_up',
  Victory: 'peace',
};

export interface Classification {
  gesture: StaticGesture;
  confidence: number;
  scores: Record<StaticGesture, number>;
  rule: Record<StaticGesture, number>;
}

export function classifyGesture(a: HandAnalysis, ml: Partial<Record<StaticGesture, number>> | null): Classification {
  const rule = ruleScores(a);
  const scores = {} as Record<StaticGesture, number>;
  for (const g of GESTURES) {
    if (g === 'none') continue;
    const r = rule[g];
    const m = ml?.[g];
    // pinch isn't in the trained model; pointing is only trained for "pointing up"
    if (m === undefined || g === 'pinch') scores[g] = r;
    else if (g === 'point') scores[g] = Math.max(0.5 * r + 0.5 * m, 0.85 * r);
    else scores[g] = 0.5 * r + 0.5 * m;
  }
  scores.none = 0.3;

  let gesture: StaticGesture = 'none';
  let best = scores.none;
  for (const g of GESTURES) {
    if (scores[g] > best) {
      best = scores[g];
      gesture = g;
    }
  }
  return { gesture, confidence: best, scores, rule };
}
