import { useEffect, useRef, useState } from 'react';
import { usePetStore } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import { handFrameStore, useVisionStatus } from '../../store/visionStore';
import { SENSITIVITY, pinchThresholds } from '../../vision/gestureEngine';
import { PinchCalibration } from './PinchCalibration';
import { tracker, type GestureSensitivity, type StaticGesture, type TrackedHand } from '../../vision';
import { CURSOR_EMOJI } from '../scene/useWorld';
import { drawHands } from '../ui/drawHands';
import { Modal } from '../ui/Modal';
import { GESTURE_NAMES } from './CameraPanel';

const CHECKS: { id: string; label: string; emoji: string; tip: string }[] = [
  { id: 'open_palm', label: 'Open palm', emoji: '✋', tip: 'Fingers spread, palm facing the camera' },
  { id: 'fist', label: 'Fist', emoji: '✊', tip: 'Curl every finger, thumb over the front' },
  { id: 'pinch', label: 'Pinch', emoji: '🤏', tip: 'Touch thumb and index tips together' },
  { id: 'thumbs_up', label: 'Thumbs up', emoji: '👍', tip: 'Hand sideways, thumb pointing at the ceiling' },
  { id: 'peace', label: 'Peace', emoji: '✌️', tip: 'Index + middle up in a V, others folded' },
  { id: 'point', label: 'Point', emoji: '☝️', tip: 'Only the index finger out' },
  { id: 'swipe-left', label: 'Swipe left', emoji: '👈', tip: 'Quick sideways sweep, ~1/5 of the screen' },
  { id: 'swipe-right', label: 'Swipe right', emoji: '👉', tip: 'Quick sideways sweep the other way' },
];

const SCORE_ROWS: StaticGesture[] = ['open_palm', 'fist', 'pinch', 'thumbs_up', 'peace', 'point'];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;

const SENS_TEXT: Record<GestureSensitivity, string> = {
  relaxed: 'Reacts quickly and accepts sloppier poses. Best for dim rooms, low-res webcams or kids.',
  normal: 'Balanced.',
  strict: 'Needs clear poses held a little longer. Fewer accidental triggers.',
};

const Bar = ({ v, color, marker }: { v: number; color: string; marker?: number }) => (
  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
    <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%` }} />
    {marker !== undefined && <div className="absolute top-0 h-full w-0.5 bg-slate-500" style={{ left: `${marker * 100}%` }} />}
  </div>
);

/**
 * Live diagnostics for hand tracking: camera view with skeleton, what each
 * finger looks like to the classifier, per-gesture scores from both signals,
 * a pinch meter, a practice checklist, and the sensitivity setting.
 */
export function GestureLab() {
  const open = useSceneStore((s) => s.panel === 'lab');
  const cameraOn = useVisionStatus((s) => s.cameraOn);
  const mode = useVisionStatus((s) => s.mode);
  const fps = useVisionStatus((s) => s.fps);
  const sensitivity = usePetStore((s) => s.gestureSensitivity);
  const setSensitivity = usePetStore((s) => s.setGestureSensitivity);
  const [hand, setHand] = useState<TrackedHand | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // camera + skeleton, redrawn every animation frame while open
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (canvasRef.current) drawHands(canvasRef.current, handFrameStore.getState(), (g) => GESTURE_NAMES[g], tracker.videoElement);
    };
    draw();
    // numbers refresh ~10×/s – plenty to read, cheap to render
    const iv = setInterval(() => setHand(handFrameStore.getState().hands[0] ?? null), 100);
    const off = tracker.events.on((e) => {
      const id = e.type === 'gesture' ? e.name : e.type === 'pinch-start' ? 'pinch' : e.type === 'swipe' ? `swipe-${e.direction}` : null;
      if (id) setDone((d) => (d.has(id) ? d : new Set(d).add(id)));
    });
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
      off();
    };
  }, [open]);

  usePetStore((s) => s.pinchCalibration); // re-render when calibration changes
  const pinchCfg = pinchThresholds();
  const d = hand?.debug;
  const minConf = SENSITIVITY[sensitivity].minConfidence;
  // pinch meter: 0 = far apart (ratio ≥ 1), 1 = touching
  const pinchMeter = d ? 1 - Math.min(1, d.pinchRatio) : 0;

  return (
    <Modal open={open} onClose={() => useSceneStore.setState({ panel: null })} title="🧪 Gesture Lab" wide>
      <div className="grid gap-4 md:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-800">
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
            {!cameraOn && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">Turn on the camera in the Camera panel to use the lab.</p>}
          </div>
          <div className="text-xs text-slate-400">
            {cameraOn ? `${fps} fps · ${mode === 'gesture' ? 'AI gesture model + hand geometry' : 'Hand geometry only (gesture model unavailable)'}` : ''}
          </div>

          <div>
            <div className="mb-1.5 text-sm font-bold text-slate-600">Sensitivity</div>
            <div className="flex gap-1.5">
              {(['relaxed', 'normal', 'strict'] as GestureSensitivity[]).map((s) => (
                <button key={s} onClick={() => setSensitivity(s)} className={`${sensitivity === s ? 'btn-primary' : 'btn-soft'} flex-1 capitalize`}>
                  {s}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">{SENS_TEXT[sensitivity]}</p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-bold text-slate-600">
              <span>Practice checklist</span>
              <button className="text-xs text-slate-400 hover:text-slate-600" onClick={() => setDone(new Set())}>
                reset
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CHECKS.map((c) => (
                <div key={c.id} title={c.tip} className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm ${done.has(c.id) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'}`}>
                  <span>{done.has(c.id) ? '✅' : c.emoji}</span>
                  <span className="font-semibold">{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-violet-50 px-4 py-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-violet-400">Detected</div>
            <div className="font-display text-2xl font-extrabold text-slate-700">
              {hand ? `${CURSOR_EMOJI[hand.gesture]} ${GESTURE_NAMES[hand.gesture]}` : 'No hand'}
            </div>
            {hand && hand.rawGesture !== hand.gesture && !hand.pinching && (
              <div className="text-xs text-slate-400">
                seeing {GESTURE_NAMES[hand.rawGesture]} – hold it a moment…
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-bold text-slate-600">
              <span>Gesture scores</span>
              <span className="text-[11px] font-semibold text-slate-400">line = needed · geo / AI</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {SCORE_ROWS.map((g) => {
                const v = d?.scores[g] ?? 0;
                const ml = d?.mlScores[g];
                return (
                  <div key={g} className="flex items-center gap-2 text-xs">
                    <span className="w-24 font-semibold text-slate-600">
                      {CURSOR_EMOJI[g]} {GESTURE_NAMES[g]}
                    </span>
                    <Bar v={v} color={v >= minConf ? 'bg-emerald-400' : 'bg-pink-300'} marker={g === 'pinch' ? undefined : minConf} />
                    <span className="w-16 text-right tabular-nums text-slate-400">
                      {Math.round((d?.ruleScores[g] ?? 0) * 100)} / {ml === undefined ? '–' : Math.round(ml * 100)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-sm font-bold text-slate-600">Pinch distance</div>
            <div className="flex items-center gap-2 text-xs">
              <Bar v={pinchMeter} color={hand?.pinching ? 'bg-amber-400' : 'bg-sky-300'} marker={1 - pinchCfg.on} />
              <span className="w-16 text-right font-semibold text-slate-500">{hand?.pinching ? 'PINCHED' : 'open'}</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Pinches when the bar passes the line{d ? ` (now ${d.pinchRatio.toFixed(2)}, needs < ${pinchCfg.on.toFixed(2)})` : ''}. Releases once you open past {pinchCfg.off.toFixed(2)}.
            </p>
          </div>
          <PinchCalibration />

          <div>
            <div className="mb-1.5 text-sm font-bold text-slate-600">Fingers (green = straight, red = curled)</div>
            <div className="flex flex-col gap-1.5">
              {FINGERS.map((f) => (
                <div key={f} className="flex items-center gap-2 text-xs">
                  <span className="w-14 font-semibold capitalize text-slate-600">{f}</span>
                  <Bar v={d?.fingers[f].extended ?? 0} color="bg-emerald-400" />
                  <Bar v={d?.fingers[f].curled ?? 0} color="bg-rose-400" />
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            Tips: light your hand from the front (not a window behind you), keep it 40–80 cm from the camera with the whole hand in view, and face your palm to the camera. If
            one gesture's bar never reaches the line, try <b>Relaxed</b>.
          </p>
        </div>
      </div>
    </Modal>
  );
}
