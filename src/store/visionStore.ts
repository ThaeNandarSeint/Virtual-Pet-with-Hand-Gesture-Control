import { create } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { CameraErrorKind } from '../vision/handTracker';
import type { HandFrame, StaticGesture, TrackerStatus } from '../vision/types';

/**
 * Per-frame hand data lives in a *vanilla* store: the game loop and the
 * skeleton overlay read it imperatively, so React never re-renders at 30 fps.
 */
export const handFrameStore = createStore<HandFrame>(() => ({ hands: [], timestamp: 0, aspect: 4 / 3 }));

/** Low-frequency status for the UI – only updated when a value actually changes. */
interface VisionStatus {
  status: TrackerStatus;
  error: string | null;
  errorKind: CameraErrorKind | null;
  cameraOn: boolean;
  fps: number;
  handCount: number;
  gesture: StaticGesture;
  confidence: number;
  delegate: 'GPU' | 'CPU' | null;
  mode: 'gesture' | 'landmarks' | null;
  lastEvent: string | null;
}

export const useVisionStatus = create<VisionStatus>(() => ({
  status: 'idle',
  error: null,
  errorKind: null,
  cameraOn: false,
  fps: 0,
  handCount: 0,
  gesture: 'none',
  confidence: 0,
  delegate: null,
  mode: null,
  lastEvent: null,
}));
