import { useCallback, useEffect } from 'react';
import { usePetStore } from '../store/petStore';
import { handFrameStore, useVisionStatus } from '../store/visionStore';
import { tracker, TrackerError, type StaticGesture } from '../vision';
import { setPinchCalibration } from '../vision/gestureEngine';

const GESTURE_LABEL: Record<string, string> = {
  'pinch-start': 'Pinch',
  'pinch-end': 'Release',
};

/**
 * Bridges the framework-free HandTracker to the app's stores. Mount once.
 * Per-frame data goes to the vanilla handFrameStore; the React status store
 * only changes when a displayed value changes.
 */
export function useHandTrackingBridge() {
  useEffect(() => {
    const offFrame = tracker.frames.on((frame) => {
      handFrameStore.setState(frame, true);
      const primary = frame.hands[0];
      const gesture: StaticGesture = primary?.gesture ?? 'none';
      const confidence = Math.round((primary?.confidence ?? 0) * 10) / 10;
      const s = useVisionStatus.getState();
      if (s.handCount !== frame.hands.length || s.gesture !== gesture || s.confidence !== confidence) {
        useVisionStatus.setState({ handCount: frame.hands.length, gesture, confidence });
      }
    });
    const offFps = tracker.fps.on((fps) => useVisionStatus.setState({ fps: Math.round(fps) }));
    const offEvents = tracker.events.on((e) => {
      let label: string | null = null;
      if (e.type === 'gesture') label = e.name.replace('_', ' ');
      else if (e.type === 'swipe') label = `swipe ${e.direction}`;
      else label = GESTURE_LABEL[e.type] ?? null;
      if (label) useVisionStatus.setState({ lastEvent: label });
    });
    // keep the tracker's sensitivity in sync with the saved setting
    tracker.setSensitivity(usePetStore.getState().gestureSensitivity);
    setPinchCalibration(usePetStore.getState().pinchCalibration);
    const offSens = usePetStore.subscribe((st, prev) => {
      if (st.gestureSensitivity !== prev.gestureSensitivity) tracker.setSensitivity(st.gestureSensitivity);
      if (st.pinchCalibration !== prev.pinchCalibration) setPinchCalibration(st.pinchCalibration);
    });
    return () => {
      offSens();
      offFrame();
      offFps();
      offEvents();
    };
  }, []);
}

export function useCameraControls() {
  const start = useCallback(async (video: HTMLVideoElement) => {
    const st = useVisionStatus.getState();
    if (st.status === 'loading-model' || st.status === 'starting-camera' || st.cameraOn) return;
    try {
      useVisionStatus.setState({ status: 'loading-model', error: null, errorKind: null });
      await tracker.loadModel();
      useVisionStatus.setState({ status: 'starting-camera', delegate: tracker.delegate, mode: tracker.mode });
      await tracker.startCamera(video);
      useVisionStatus.setState({ status: 'running', cameraOn: true });
      usePetStore.getState().setCameraWanted(true);
    } catch (err) {
      const e = err instanceof TrackerError ? err : new TrackerError('unknown', String((err as Error)?.message ?? err));
      tracker.stop();
      useVisionStatus.setState({ status: 'error', error: e.message, errorKind: e.kind, cameraOn: false });
    }
  }, []);

  const stop = useCallback(() => {
    tracker.stop();
    useVisionStatus.setState({ status: 'idle', cameraOn: false, handCount: 0, gesture: 'none', fps: 0 });
    usePetStore.getState().setCameraWanted(false);
  }, []);

  return { start, stop };
}
