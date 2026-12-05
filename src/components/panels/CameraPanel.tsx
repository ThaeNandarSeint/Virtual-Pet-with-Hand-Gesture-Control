import { useEffect, useRef, useState } from 'react';
import { useCameraControls } from '../../hooks/useHandTracking';
import { usePetStore } from '../../store/petStore';
import { handFrameStore, useVisionStatus } from '../../store/visionStore';
import { drawHands } from '../ui/drawHands';
import { useSceneStore } from '../../store/sceneStore';
import { CURSOR_EMOJI } from '../scene/useWorld';

export const GESTURE_NAMES: Record<string, string> = {
  none: 'Hand',
  open_palm: 'Open palm',
  fist: 'Fist',
  pinch: 'Pinch',
  thumbs_up: 'Thumbs up',
  peace: 'Peace',
  point: 'Pointing',
};

export function CameraPanel() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aspect, setAspect] = useState(4 / 3);
  const { start, stop } = useCameraControls();
  const status = useVisionStatus((s) => s.status);
  const error = useVisionStatus((s) => s.error);
  const cameraOn = useVisionStatus((s) => s.cameraOn);
  const handCount = useVisionStatus((s) => s.handCount);
  const gesture = useVisionStatus((s) => s.gesture);
  const fps = useVisionStatus((s) => s.fps);
  const delegate = useVisionStatus((s) => s.delegate);
  const lastEvent = useVisionStatus((s) => s.lastEvent);
  const cameraWanted = usePetStore((s) => s.cameraWanted);
  const onboarded = usePetStore((s) => s.onboarded);

  // auto-resume the camera for returning players
  useEffect(() => {
    if (onboarded && cameraWanted && videoRef.current && useVisionStatus.getState().status === 'idle') void start(videoRef.current);
  }, [onboarded, cameraWanted, start]);

  // skeleton overlay – drawn imperatively on every hand frame
  useEffect(
    () =>
      handFrameStore.subscribe((frame) => {
        if (canvasRef.current) drawHands(canvasRef.current, frame, (g) => GESTURE_NAMES[g]);
      }),
    [],
  );

  const busy = status === 'loading-model' || status === 'starting-camera';

  return (
    <section className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h3 className="card-title">📷 Camera</h3>
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <span className={`h-2.5 w-2.5 rounded-full ${!cameraOn ? 'bg-slate-300' : handCount ? 'bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400' : 'bg-amber-400'}`} />
          <span className="text-slate-500">{!cameraOn ? 'Off' : handCount ? `${handCount} hand${handCount > 1 ? 's' : ''}` : 'No hands'}</span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-2xl bg-slate-800" style={{ aspectRatio: aspect }}>
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full -scale-x-100 object-fill"
          playsInline
          muted
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.videoWidth && v.videoHeight) setAspect(v.videoWidth / v.videoHeight);
          }}
        />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        {!cameraOn && (
          <div className="absolute inset-0 grid place-items-center p-4 text-center">
            {busy ? (
              <div className="flex flex-col items-center gap-2 text-white">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/30 border-t-white" />
                <p className="text-sm font-semibold">{status === 'loading-model' ? 'Loading hand tracking…' : 'Starting camera…'}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                {error ? <p className="text-sm font-semibold text-rose-200">{error}</p> : <p className="text-sm text-slate-300">Your pet wants to see your hands!</p>}
                <button className="btn-primary" onClick={() => videoRef.current && start(videoRef.current)}>
                  {error ? 'Try again' : 'Enable camera'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-violet-50 px-3 py-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-violet-400">Gesture</div>
          <div className="font-display text-base font-bold text-slate-700">
            {cameraOn && handCount ? `${CURSOR_EMOJI[gesture]} ${GESTURE_NAMES[gesture]}` : '—'}
          </div>
        </div>
        <div className="rounded-2xl bg-sky-50 px-3 py-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-sky-400">Last action</div>
          <div className="truncate font-display text-base font-bold capitalize text-slate-700">{cameraOn && lastEvent ? lastEvent : '—'}</div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{cameraOn ? `${fps} fps · ${delegate ?? ''}` : 'Video stays on your device'}</span>
        <div className="flex gap-1.5">
          <button className="btn-soft !py-1 text-xs" onClick={() => useSceneStore.setState({ panel: 'lab' })} title="Test and tune gesture detection">
            🧪 Gesture Lab
          </button>
          {cameraOn && (
            <button className="btn-soft !py-1 text-xs" onClick={stop}>
              Turn off
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
