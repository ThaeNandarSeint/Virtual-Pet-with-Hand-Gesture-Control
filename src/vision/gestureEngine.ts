import { analyseHand, classifyGesture } from './gestureClassifier';
import { LM, mid, palmCenter } from './landmarks';
import { LandmarkSmoother } from './oneEuroFilter';
import type { GestureEvent, GestureSensitivity, HandSide, StaticGesture, TrackedHand, Vec2, Vec3 } from './types';

interface SensitivityProfile {
  /** fused confidence a gesture needs */
  minConfidence: number;
  /** how long (ms) a gesture must be held before it counts */
  holdMs: number;
  /** brief flickers shorter than this don't reset the hold timer */
  graceMs: number;
  /** pinch hysteresis on thumb–index distance / palm size (lower = fingers closer) */
  pinchOn: number;
  pinchOff: number;
  swipeMinDistance: number;
  swipeMinSpeed: number;
}

export const SENSITIVITY: Record<GestureSensitivity, SensitivityProfile> = {
  relaxed: { minConfidence: 0.38, holdMs: 90, graceMs: 120, pinchOn: 0.36, pinchOff: 0.56, swipeMinDistance: 0.14, swipeMinSpeed: 0.7 },
  normal: { minConfidence: 0.45, holdMs: 140, graceMs: 100, pinchOn: 0.28, pinchOff: 0.48, swipeMinDistance: 0.18, swipeMinSpeed: 0.85 },
  strict: { minConfidence: 0.58, holdMs: 230, graceMs: 70, pinchOn: 0.22, pinchOff: 0.4, swipeMinDistance: 0.24, swipeMinSpeed: 1.1 },
};

/** Tunables shared by all hands. `profile` is swapped by setSensitivity(). */
export interface PinchCalibration {
  on: number;
  off: number;
}

export const GESTURE_CONFIG = {
  profile: SENSITIVITY.normal,
  /** per-user pinch thresholds from the Gesture Lab; overrides the profile's */
  pinchCalibration: null as PinchCalibration | null,
  /** a pinch ends after this many consecutive "apart" frames (rides out a noisy frame)… */
  pinchReleaseFrames: 2,
  /** …or at once when the fingers are clearly wide open (keeps throws snappy) */
  pinchReleaseMargin: 0.2,
  /** Per-gesture cooldowns (ms) for discrete gesture events */
  cooldowns: {
    thumbs_up: 2000,
    peace: 1600,
    fist: 2000,
    open_palm: 1200,
    point: 1200,
    pinch: 0,
    none: 0,
  } as Record<StaticGesture, number>,
  swipe: { windowMs: 350, maxSlope: 0.7, cooldownMs: 600 },
};

export const setSensitivity = (s: GestureSensitivity) => {
  GESTURE_CONFIG.profile = SENSITIVITY[s];
};

export const setPinchCalibration = (c: PinchCalibration | null) => {
  GESTURE_CONFIG.pinchCalibration = c;
};

/** The pinch thresholds currently in effect. */
export const pinchThresholds = (): PinchCalibration =>
  GESTURE_CONFIG.pinchCalibration ?? { on: GESTURE_CONFIG.profile.pinchOn, off: GESTURE_CONFIG.profile.pinchOff };

interface PalmSample {
  t: number;
  p: Vec2;
}

/**
 * Per-hand temporal state: smoothing, time-based gesture confirmation,
 * pinch hysteresis, velocity, swipe detection and event cooldowns.
 */
export class HandGestureEngine {
  private smoother = new LandmarkSmoother();
  private worldSmoother = new LandmarkSmoother();
  private stable: StaticGesture = 'none';
  private pending: StaticGesture = 'none';
  private pendingSince = 0;
  private pendingLastSeen = 0;
  private pinching = false;
  private pinchStrength = 0;
  private releaseFrames = 0;
  private palmHistory: PalmSample[] = [];
  private lastEventAt: Partial<Record<StaticGesture, number>> = {};
  private lastSwipeAt = 0;
  private lastPalm: PalmSample | null = null;
  private velocity: Vec2 = { x: 0, y: 0 };

  constructor(
    public readonly id: string,
    public side: HandSide,
  ) {}

  process(
    raw: Vec3[],
    rawWorld: Vec3[] | null,
    ml: Partial<Record<StaticGesture, number>> | null,
    aspect: number,
    nowMs: number,
    detectionScore: number,
    emit: (e: GestureEvent) => void,
  ): TrackedHand {
    const cfg = GESTURE_CONFIG.profile;
    const t = nowMs / 1000;
    const lm = this.smoother.smooth(raw, t);
    const world = rawWorld ? this.worldSmoother.smooth(rawWorld, t) : null;

    const analysis = analyseHand(lm, world, aspect);
    const cls = classifyGesture(analysis, ml);

    // ---- pinch with hysteresis (independent of the voted gesture) ----
    const wasPinching = this.pinching;
    const { on, off } = pinchThresholds();
    const r = analysis.pinchRatio;
    if (!this.pinching) {
      // start immediately (responsive) – but only for a pinch-shaped hand, not a fist
      if (r < on && analysis.pinchShape > 0.5) {
        this.pinching = true;
        this.releaseFrames = 0;
      }
    } else if (analysis.pinchShape < 0.15) {
      // the hand rolled into a fist – that's not a pinch any more
      this.pinching = false;
    } else if (r > off) {
      this.releaseFrames++;
      if (r > off + GESTURE_CONFIG.pinchReleaseMargin || this.releaseFrames >= GESTURE_CONFIG.pinchReleaseFrames) this.pinching = false;
    } else this.releaseFrames = 0;
    const strength = Math.max(0, Math.min(1, (off + 0.2 - r) / (off + 0.2 - on)));
    this.pinchStrength = this.pinchStrength * 0.5 + strength * 0.5;

    // ---- time-based confirmation: a gesture must lead for holdMs (short flickers forgiven) ----
    const rawLeader: StaticGesture = cls.confidence >= cfg.minConfidence ? cls.gesture : 'none';
    if (rawLeader === this.pending) this.pendingLastSeen = nowMs;
    else if (nowMs - this.pendingLastSeen > cfg.graceMs) {
      this.pending = rawLeader;
      this.pendingSince = nowMs;
      this.pendingLastSeen = nowMs;
    }
    let candidate = this.stable;
    if (this.pending !== this.stable && nowMs - this.pendingSince >= cfg.holdMs) candidate = this.pending;
    // pinch state overrides the label so that UI and grabbing always agree
    if (this.pinching) candidate = 'pinch';
    else if (candidate === 'pinch') candidate = 'none';

    const palm = palmCenter(lm);
    const hand: TrackedHand = {
      id: this.id,
      side: this.side,
      landmarks: lm,
      palm,
      indexTip: { x: lm[LM.INDEX_TIP].x, y: lm[LM.INDEX_TIP].y },
      pinchPoint: mid(lm[LM.THUMB_TIP], lm[LM.INDEX_TIP]),
      scale: Math.hypot((lm[0].x - lm[9].x) * aspect, lm[0].y - lm[9].y),
      gesture: candidate,
      rawGesture: cls.gesture,
      confidence: cls.confidence,
      pinching: this.pinching,
      pinchStrength: this.pinching ? 1 : this.pinchStrength,
      velocity: this.velocity,
      speed: 0,
      detectionScore,
      debug: {
        fingers: { thumb: analysis.thumb, index: analysis.index, middle: analysis.middle, ring: analysis.ring, pinky: analysis.pinky },
        scores: cls.scores,
        ruleScores: cls.rule,
        mlScores: ml ?? {},
        pinchRatio: analysis.pinchRatio,
      },
    };

    // ---- velocity (exponentially smoothed) ----
    if (this.lastPalm) {
      const dt = Math.max(1e-3, t - this.lastPalm.t);
      const vx = (palm.x - this.lastPalm.p.x) / dt;
      const vy = (palm.y - this.lastPalm.p.y) / dt;
      this.velocity = { x: this.velocity.x * 0.55 + vx * 0.45, y: this.velocity.y * 0.55 + vy * 0.45 };
    }
    this.lastPalm = { t, p: palm };
    hand.velocity = this.velocity;
    hand.speed = Math.hypot(this.velocity.x * aspect, this.velocity.y);

    // ---- events ----
    if (this.pinching && !wasPinching) emit({ type: 'pinch-start', hand });
    if (!this.pinching && wasPinching) emit({ type: 'pinch-end', hand });

    if (candidate !== this.stable) {
      this.stable = candidate;
      const cd = GESTURE_CONFIG.cooldowns[candidate] ?? 0;
      const last = this.lastEventAt[candidate] ?? -Infinity;
      if (candidate !== 'none' && candidate !== 'pinch' && nowMs - last >= cd) {
        this.lastEventAt[candidate] = nowMs;
        emit({ type: 'gesture', name: candidate, hand });
      }
    }

    this.detectSwipe(palm, nowMs, aspect, hand, emit);
    return hand;
  }

  /** Dynamic gesture: fast, mostly horizontal palm travel inside a short time window. */
  private detectSwipe(palm: Vec2, nowMs: number, aspect: number, hand: TrackedHand, emit: (e: GestureEvent) => void) {
    const sw = GESTURE_CONFIG.swipe;
    const cfg = GESTURE_CONFIG.profile;
    this.palmHistory.push({ t: nowMs, p: palm });
    while (this.palmHistory.length && nowMs - this.palmHistory[0].t > sw.windowMs) this.palmHistory.shift();
    if (this.pinching || this.stable === 'fist' || this.palmHistory.length < 3) return;
    if (nowMs - this.lastSwipeAt < sw.cooldownMs) return;

    const first = this.palmHistory[0];
    const dx = (palm.x - first.p.x) * aspect;
    const dy = palm.y - first.p.y;
    const dt = (nowMs - first.t) / 1000;
    if (dt <= 0) return;
    if (Math.abs(dx) >= cfg.swipeMinDistance && Math.abs(dx) / dt >= cfg.swipeMinSpeed && Math.abs(dy) <= Math.abs(dx) * sw.maxSlope) {
      this.lastSwipeAt = nowMs;
      this.palmHistory = [];
      emit({ type: 'swipe', direction: dx > 0 ? 'right' : 'left', hand });
    }
  }

  reset() {
    this.smoother.reset();
    this.worldSmoother.reset();
    this.stable = 'none';
    this.pending = 'none';
    this.pinching = false;
    this.pinchStrength = 0;
    this.releaseFrames = 0;
    this.palmHistory = [];
    this.lastPalm = null;
    this.velocity = { x: 0, y: 0 };
  }
}
