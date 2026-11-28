/**
 * 240Hz 子步进的二阶阻尼弹簧。
 * 手感直接借鉴 KuroCat 的做法：高频（眼睛/耳尖）反应快，低频（脊柱/尾巴）跟随慢。
 */
export class Spring {
  value = 0;
  velocity = 0;

  constructor(
    public hz: number,
    public damping = 0.8,
  ) {}

  step(target: number, dt: number, maxSubstep = 1 / 240): void {
    const n = Math.max(1, Math.ceil(dt / maxSubstep));
    const h = dt / n;
    const w = 2 * Math.PI * this.hz;
    for (let i = 0; i < n; i++) {
      const accel = w * w * (target - this.value) - 2 * this.damping * w * this.velocity;
      this.velocity += accel * h;
      this.value += this.velocity * h;
    }
  }

  kick(v: number): void {
    this.velocity += v;
  }

  set(v: number): void {
    this.value = v;
    this.velocity = 0;
  }

  get settled(): boolean {
    return Math.abs(this.velocity) < 1e-3;
  }
}

/** 缓动函数（给指令序列用）。 */
export function ease(name: string | undefined, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  switch (name) {
    case 'in':
      return x * x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'inOut':
      return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
    case 'outBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
    }
    case 'outElastic': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    default:
      return x;
  }
}
