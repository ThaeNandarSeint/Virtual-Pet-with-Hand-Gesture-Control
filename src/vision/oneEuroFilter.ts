/**
 * One Euro Filter (Casiez et al. 2012) – low latency smoothing for noisy
 * landmark positions: heavy smoothing when the hand is still, light when it moves fast.
 */
class LowPass {
  private y: number | null = null;
  filter(x: number, alpha: number): number {
    this.y = this.y === null ? x : alpha * x + (1 - alpha) * this.y;
    return this.y;
  }
  last(): number | null {
    return this.y;
  }
  reset() {
    this.y = null;
  }
}

const alphaFor = (cutoff: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuroFilter {
  private x = new LowPass();
  private dx = new LowPass();
  private lastT: number | null = null;

  constructor(
    private minCutoff = 1.2,
    private beta = 3,
    private dCutoff = 1,
  ) {}

  filter(value: number, tSeconds: number): number {
    const dt = this.lastT === null ? 1 / 30 : Math.max(1e-3, tSeconds - this.lastT);
    this.lastT = tSeconds;
    const prev = this.x.last();
    const dValue = prev === null ? 0 : (value - prev) / dt;
    const edx = this.dx.filter(dValue, alphaFor(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    return this.x.filter(value, alphaFor(cutoff, dt));
  }

  reset() {
    this.x.reset();
    this.dx.reset();
    this.lastT = null;
  }
}

/** Smooths all 21 x/y/z landmark coordinates of one hand. */
export class LandmarkSmoother {
  private filters: OneEuroFilter[] = [];
  constructor(count = 21) {
    for (let i = 0; i < count * 3; i++) this.filters.push(new OneEuroFilter());
  }
  smooth(points: { x: number; y: number; z: number }[], tSeconds: number) {
    return points.map((p, i) => ({
      x: this.filters[i * 3].filter(p.x, tSeconds),
      y: this.filters[i * 3 + 1].filter(p.y, tSeconds),
      z: this.filters[i * 3 + 2].filter(p.z, tSeconds),
    }));
  }
  reset() {
    this.filters.forEach((f) => f.reset());
  }
}
