import { FilesetResolver, GestureRecognizer, HandLandmarker, type Category, type Landmark, type NormalizedLandmark } from '@mediapipe/tasks-vision';
import { ML_MAP } from './gestureClassifier';
import { Emitter } from './emitter';
import { HandGestureEngine, setSensitivity } from './gestureEngine';
import type { GestureEvent, GestureSensitivity, HandFrame, HandSide, StaticGesture, TrackedHand } from './types';

export const WASM_BASE = '/mediapipe/wasm';
/** Trained gesture model (includes the hand landmarker) – preferred. */
export const GESTURE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
/** Landmarks-only fallback if the gesture model can't be loaded. */
export const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

interface DetectionResult {
  landmarks: NormalizedLandmark[][];
  worldLandmarks: Landmark[][];
  handedness: Category[][];
  gestures?: Category[][];
}

interface Detector {
  detect(video: HTMLVideoElement, now: number): DetectionResult;
}

export type CameraErrorKind = 'permission' | 'not-found' | 'in-use' | 'model' | 'unsupported' | 'unknown';

/** how long a hand may be missing before it counts as gone */
const HAND_LOST_MS = 350;

export class TrackerError extends Error {
  constructor(
    public kind: CameraErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface TrackerOptions {
  /** cap on detections per second – lowers CPU usage on weak machines */
  maxDetectionsPerSecond: number;
  numHands: number;
}

/**
 * Owns the webcam stream and the MediaPipe HandLandmarker. Runs detection in a
 * requestAnimationFrame loop (only when a new video frame is available and the
 * detection budget allows), runs each hand through its gesture engine and
 * publishes frames + gesture events. Contains no UI code.
 */
export class HandTracker {
  readonly frames = new Emitter<HandFrame>();
  readonly events = new Emitter<GestureEvent>();
  readonly fps = new Emitter<number>();

  private detector: Detector | null = null;
  private loading: Promise<Detector> | null = null;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private raf = 0;
  private lastVideoTime = -1;
  private lastDetectAt = 0;
  private engines = new Map<string, { engine: HandGestureEngine; lastSeen: number; wrist: { x: number; y: number } }>();
  private nextHandId = 1;
  private fpsCount = 0;
  private fpsWindowStart = 0;
  delegate: 'GPU' | 'CPU' | null = null;
  /** 'gesture' = trained gesture model + geometry, 'landmarks' = geometry only */
  mode: 'gesture' | 'landmarks' | null = null;

  constructor(private opts: TrackerOptions = { maxDetectionsPerSecond: 30, numHands: 2 }) {}

  async loadModel(): Promise<Detector> {
    if (this.detector) return this.detector;
    if (!this.loading) {
      this.loading = (async () => {
        const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
        const common = {
          runningMode: 'VIDEO' as const,
          numHands: this.opts.numHands,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        };
        const withDelegate = async <T,>(make: (d: 'GPU' | 'CPU') => Promise<T>) => {
          try {
            const r = await make('GPU');
            this.delegate = 'GPU';
            return r;
          } catch (gpuErr) {
            // No WebGL / GPU available – the CPU (WASM) path still runs fine on most laptops.
            console.warn('[AirPet] GPU delegate unavailable, falling back to CPU', gpuErr);
            const r = await make('CPU');
            this.delegate = 'CPU';
            return r;
          }
        };
        try {
          const rec = await withDelegate((delegate) =>
            GestureRecognizer.createFromOptions(fileset, {
              ...common,
              baseOptions: { modelAssetPath: GESTURE_MODEL_URL, delegate },
              // return every category so scores can be fused with the geometric rules
              cannedGesturesClassifierOptions: { maxResults: -1, scoreThreshold: 0 },
            }),
          );
          this.mode = 'gesture';
          this.detector = { detect: (v, now) => rec.recognizeForVideo(v, now) };
        } catch (err) {
          console.warn('[AirPet] gesture model unavailable, using landmarks only', err);
          const lm = await withDelegate((delegate) =>
            HandLandmarker.createFromOptions(fileset, { ...common, baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate } }),
          );
          this.mode = 'landmarks';
          this.detector = { detect: (v, now) => lm.detectForVideo(v, now) };
        }
        return this.detector;
      })().catch((err) => {
        this.loading = null;
        throw new TrackerError('model', `Could not load the hand tracking model (${(err as Error).message ?? err}).`);
      });
    }
    return this.loading;
  }

  setSensitivity(s: GestureSensitivity) {
    setSensitivity(s);
  }

  /** The live camera <video>, e.g. for drawing previews elsewhere. */
  get videoElement() {
    return this.video;
  }

  async startCamera(video: HTMLVideoElement): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new TrackerError('unsupported', 'This browser does not support webcam access.');
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
    } catch (err) {
      const name = (err as DOMException).name;
      if (name === 'NotAllowedError' || name === 'SecurityError')
        throw new TrackerError('permission', 'Camera permission was denied. Allow camera access in your browser to play with hands.');
      if (name === 'NotFoundError' || name === 'OverconstrainedError')
        throw new TrackerError('not-found', 'No webcam was found. Plug one in and try again.');
      if (name === 'NotReadableError' || name === 'AbortError')
        throw new TrackerError('in-use', 'The webcam is being used by another app. Close it and try again.');
      throw new TrackerError('unknown', `Could not start the camera (${name}).`);
    }
    this.video = video;
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    this.lastVideoTime = -1;
    this.fpsWindowStart = performance.now();
    this.loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
    for (const id of this.engines.keys()) this.events.emit({ type: 'hand-leave', handId: id });
    this.engines.clear();
    this.frames.emit({ hands: [], timestamp: performance.now(), aspect: 4 / 3 });
  }

  /** Greedy nearest-wrist matching of detections to known hands; unmatched detections get new ids. */
  private matchHands(wrists: { x: number; y: number }[], now: number): string[] {
    const known = [...this.engines.entries()].filter(([, e]) => now - e.lastSeen <= HAND_LOST_MS);
    const pairs: { i: number; id: string; d: number }[] = [];
    wrists.forEach((w, i) => known.forEach(([id, e]) => pairs.push({ i, id, d: Math.hypot(w.x - e.wrist.x, w.y - e.wrist.y) })));
    pairs.sort((a, b) => a.d - b.d);
    const out: string[] = new Array(wrists.length);
    const usedIds = new Set<string>();
    for (const p of pairs) {
      if (p.d > 0.3 || out[p.i] || usedIds.has(p.id)) continue;
      out[p.i] = p.id;
      usedIds.add(p.id);
    }
    for (let i = 0; i < wrists.length; i++) if (!out[i]) out[i] = `hand-${this.nextHandId++}`;
    return out;
  }

  setMaxDetectionsPerSecond(n: number) {
    this.opts.maxDetectionsPerSecond = n;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const video = this.video;
    const detector = this.detector;
    if (!video || !detector || video.readyState < 2) return;
    const now = performance.now();
    if (video.currentTime === this.lastVideoTime) return; // no new camera frame
    if (now - this.lastDetectAt < 1000 / this.opts.maxDetectionsPerSecond - 2) return;
    this.lastVideoTime = video.currentTime;
    this.lastDetectAt = now;

    let result: DetectionResult;
    try {
      result = detector.detect(video, now);
    } catch (err) {
      console.warn('[AirPet] detection failed for a frame', err);
      return;
    }
    const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3;
    const seen = new Set<string>();
    const hands: TrackedHand[] = [];
    const emit = (e: GestureEvent) => this.events.emit(e);

    // Identify hands by *position*, not by MediaPipe's left/right label: that label
    // flickers from frame to frame, which used to reset the hand's state (dropping a
    // pinch mid-grab). Each detection is matched to the nearest recently-seen hand.
    const wrists = result.landmarks.map((raw) => ({ x: 1 - raw[0].x, y: raw[0].y }));
    const ids = this.matchHands(wrists, now);

    result.landmarks.forEach((raw, i) => {
      const cat = result.handedness[i]?.[0];
      // MediaPipe labels handedness as if the image were mirrored; for a raw
      // front-camera frame the label is swapped relative to the user's real hand.
      const side: HandSide = cat?.categoryName === 'Left' ? 'Right' : 'Left';
      const id = ids[i];
      seen.add(id);

      let entry = this.engines.get(id);
      const isNew = !entry;
      if (!entry) {
        entry = { engine: new HandGestureEngine(id, side), lastSeen: now, wrist: wrists[i] };
        this.engines.set(id, entry);
      }
      entry.lastSeen = now;
      entry.wrist = wrists[i];
      entry.engine.side = side;
      // mirror x so coordinates match the selfie view the user sees
      const mirrored = raw.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
      const world = result.worldLandmarks[i]?.map((p) => ({ x: p.x, y: p.y, z: p.z })) ?? null;
      let ml: Partial<Record<StaticGesture, number>> | null = null;
      const cats = result.gestures?.[i];
      if (cats?.length) {
        ml = {};
        for (const c of cats) {
          const g = ML_MAP[c.categoryName];
          if (g) ml[g] = Math.max(ml[g] ?? 0, c.score);
        }
      }
      const hand = entry.engine.process(mirrored, world, ml, aspect, now, cat?.score ?? 1, emit);
      if (isNew) this.events.emit({ type: 'hand-enter', hand });
      hands.push(hand);
    });

    // A hand that briefly disappears (motion blur, fingers hiding each other) keeps
    // its state for a moment, so a grab survives a few missed frames.
    for (const [id, entry] of this.engines) {
      if (!seen.has(id) && now - entry.lastSeen > HAND_LOST_MS) {
        entry.engine.reset();
        this.engines.delete(id);
        this.events.emit({ type: 'hand-leave', handId: id });
      }
    }

    this.frames.emit({ hands, timestamp: now, aspect });

    this.fpsCount++;
    if (now - this.fpsWindowStart >= 1000) {
      this.fps.emit((this.fpsCount * 1000) / (now - this.fpsWindowStart));
      this.fpsCount = 0;
      this.fpsWindowStart = now;
    }
  };
}
