import { useEffect, useRef, useState } from 'react';
import { usePetStore } from '../../store/petStore';
import { handFrameStore } from '../../store/visionStore';

type Step = 'idle' | 'pinch' | 'open' | 'done' | 'fail';

const STEP_MS = 2200;
const pct = (arr: number[], p: number) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
};

/**
 * Two-step pinch calibration: record the thumb–index distance while the user
 * pinches, then while their hand is relaxed open, and place the pinch/release
 * thresholds between the two. Hands, cameras and pinch styles differ a lot,
 * so this beats any fixed threshold.
 */
export function PinchCalibration() {
  const calibration = usePetStore((s) => s.pinchCalibration);
  const setCalibration = usePetStore((s) => s.setPinchCalibration);
  const [step, setStep] = useState<Step>('idle');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const samples = useRef<{ pinch: number[]; open: number[] }>({ pinch: [], open: [] });

  useEffect(() => {
    if (step !== 'pinch' && step !== 'open') return;
    const start = performance.now();
    const bucket = step;
    samples.current[bucket] = [];
    const iv = setInterval(() => {
      const ratio = handFrameStore.getState().hands[0]?.debug?.pinchRatio;
      if (ratio !== undefined) samples.current[bucket].push(ratio);
      const p = (performance.now() - start) / STEP_MS;
      setProgress(Math.min(1, p));
      if (p < 1) return;
      clearInterval(iv);
      if (samples.current[bucket].length < 10) {
        setMessage('I couldn\'t see your hand clearly. Keep your whole hand in view and try again.');
        setStep('fail');
      } else if (bucket === 'pinch') setStep('open');
      else finish();
    }, 50);
    return () => clearInterval(iv);
  }, [step]);

  const finish = () => {
    // a firm pinch: most frames are at or below this value
    const pinched = pct(samples.current.pinch, 0.8);
    // open hand: most frames are at or above this value
    const open = pct(samples.current.open, 0.2);
    if (open - pinched < 0.12) {
      setMessage('Pinched and open looked too similar. Touch the fingertips firmly, then spread your fingers, and try again.');
      setStep('fail');
      return;
    }
    const on = pinched + (open - pinched) * 0.35;
    const off = pinched + (open - pinched) * 0.6;
    setCalibration({ on: +on.toFixed(3), off: +off.toFixed(3) });
    setMessage(`Done! Pinch registers below ${on.toFixed(2)} and releases above ${off.toFixed(2)} (your pinch ≈ ${pinched.toFixed(2)}, open ≈ ${open.toFixed(2)}).`);
    setStep('done');
  };

  const running = step === 'pinch' || step === 'open';

  return (
    <div className="rounded-2xl bg-amber-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-bold text-slate-600">🤏 Pinch calibration {calibration && !running && <span className="ml-1 text-emerald-600">· calibrated ✓</span>}</div>
        <div className="flex gap-1.5">
          {calibration && !running && (
            <button className="btn-soft !py-1 text-xs" onClick={() => { setCalibration(null); setStep('idle'); setMessage(''); }}>
              Reset
            </button>
          )}
          {!running && (
            <button className="btn-primary !py-1 text-xs" onClick={() => { setMessage(''); setStep('pinch'); }}>
              {calibration ? 'Recalibrate' : 'Calibrate'}
            </button>
          )}
        </div>
      </div>
      {running && (
        <div className="mt-2">
          <div className="font-display text-lg font-bold text-slate-700">
            {step === 'pinch' ? '1/2 · Pinch thumb + index together and hold 🤏' : '2/2 · Now relax your hand open ✋'}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-amber-400" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      )}
      {!running && (message || !calibration) && (
        <p className={`mt-1.5 text-xs ${step === 'fail' ? 'text-rose-500' : 'text-slate-500'}`}>
          {message || 'Takes 5 seconds: pinch, then open your hand. Fixes pinches that won\'t register or that drop things.'}
        </p>
      )}
    </div>
  );
}
