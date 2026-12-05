export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 extends Vec2 {
  z: number;
}

/** Static (single-frame) gestures. Dynamic gestures (swipe, stroke) are derived over time. */
export type StaticGesture =
  | 'none'
  | 'open_palm'
  | 'fist'
  | 'pinch'
  | 'thumbs_up'
  | 'peace'
  | 'point';

export type HandSide = 'Left' | 'Right';

/**
 * One tracked hand in *screen space*: x is already mirrored so that 0 = left
 * edge of what the user sees (selfie view), 1 = right edge. y: 0 = top.
 */
export interface TrackedHand {
  id: string;
  side: HandSide;
  landmarks: Vec3[];
  palm: Vec2;
  indexTip: Vec2;
  pinchPoint: Vec2;
  /** wrist → middle-MCP distance (aspect corrected), used to normalise thresholds */
  scale: number;
  /** temporally stabilised gesture */
  gesture: StaticGesture;
  /** single-frame classification (for debugging / overlay) */
  rawGesture: StaticGesture;
  confidence: number;
  pinching: boolean;
  /** palm velocity in normalised units / second */
  velocity: Vec2;
  speed: number;
  detectionScore: number;
  /** 0 = fingers apart, 1 = fully pinched (continuous, for UI feedback) */
  pinchStrength: number;
  /** diagnostics for the Gesture Lab */
  debug: HandDebug;
}

export interface FingerDebug {
  /** 0..1 */
  extended: number;
  curled: number;
}

export interface HandDebug {
  fingers: { thumb: FingerDebug; index: FingerDebug; middle: FingerDebug; ring: FingerDebug; pinky: FingerDebug };
  /** fused score per gesture */
  scores: Record<StaticGesture, number>;
  /** geometric rule score per gesture */
  ruleScores: Record<StaticGesture, number>;
  /** trained-model score per gesture (empty when the model isn't available) */
  mlScores: Partial<Record<StaticGesture, number>>;
  /** thumb–index distance relative to palm size (3D) */
  pinchRatio: number;
}

export type GestureSensitivity = 'relaxed' | 'normal' | 'strict';

export type GestureEvent =
  | { type: 'hand-enter'; hand: TrackedHand }
  | { type: 'hand-leave'; handId: string }
  | { type: 'gesture'; name: StaticGesture; hand: TrackedHand }
  | { type: 'pinch-start'; hand: TrackedHand }
  | { type: 'pinch-end'; hand: TrackedHand }
  | { type: 'swipe'; direction: 'left' | 'right'; hand: TrackedHand };

export interface HandFrame {
  hands: TrackedHand[];
  timestamp: number;
  aspect: number;
}

export type TrackerStatus = 'idle' | 'loading-model' | 'starting-camera' | 'running' | 'error';
