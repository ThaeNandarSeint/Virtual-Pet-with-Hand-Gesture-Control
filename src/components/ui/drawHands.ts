import { HAND_CONNECTIONS, type HandFrame, type StaticGesture } from '../../vision';

const HAND_COLORS = ['#ff6fae', '#5ab8ff'];

/** Draws hand skeletons (and optionally the mirrored camera image) onto a canvas sized by CSS. */
export function drawHands(canvas: HTMLCanvasElement, frame: HandFrame, label: (g: StaticGesture) => string, video?: HTMLVideoElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (video && video.readyState >= 2) {
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();
  }
  frame.hands.forEach((hand, hi) => {
    const color = HAND_COLORS[hi % 2];
    const lm = hand.landmarks;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    lm.forEach((p, i) => {
      ctx.beginPath();
      ctx.fillStyle = i === 4 || i === 8 ? (hand.pinching ? '#ffd23f' : '#ffffff') : color;
      ctx.arc(p.x * w, p.y * h, i === 4 || i === 8 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });
    const wrist = lm[0];
    ctx.font = '600 12px Nunito, sans-serif';
    const text = `${hand.side} · ${label(hand.gesture)} ${Math.round(hand.confidence * 100)}%`;
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(wrist.x * w - tw / 2 - 6, wrist.y * h + 8, tw + 12, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillText(text, wrist.x * w - tw / 2, wrist.y * h + 21);
  });
}
