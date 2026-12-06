import type { Vec2 } from '../../vision/types';

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function emoji(g: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number, alpha = 1, rot = 0) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.font = `${Math.round(size)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 0, 0);
  g.restore();
}

export function text(g: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color = '#334155', alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.font = `800 ${Math.round(size)}px "Baloo 2", Nunito, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = Math.max(3, size / 6);
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.strokeText(str, x, y);
  g.fillStyle = color;
  g.fillText(str, x, y);
  g.restore();
}

export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 3;
    g.stroke();
  }
}

/** Expanding ring of dots – a cheap "pop" burst. */
export interface Burst {
  x: number;
  y: number;
  t0: number;
  color: string;
  r: number;
}
export function drawBursts(g: CanvasRenderingContext2D, bursts: Burst[], t: number) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    const p = (t - b.t0) / 450;
    if (p >= 1) {
      bursts.splice(i, 1);
      continue;
    }
    g.save();
    g.globalAlpha = 1 - p;
    g.fillStyle = b.color;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const rr = b.r * (0.6 + p * 1.2);
      g.beginPath();
      g.arc(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, 4 * (1 - p) + 1, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}
