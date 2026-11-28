import type { Bone } from '../pack/types';
import type { PetPack } from '../pack/loader';

export class CatRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private scale = 1;
  /** slot -> variant -> 不透明度 */
  private alphas: Record<string, Record<string, number>> = {};
  private targets: Record<string, string> = {};
  private matrices = new Map<string, DOMMatrix>();
  /** 绘制顺序（z 升序） */
  private order: Bone[];

  constructor(
    private canvas: HTMLCanvasElement,
    private pack: PetPack,
  ) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('canvas 2d 不可用');
    this.ctx = ctx;
    this.order = [...pack.bones.values()].sort((a, b) => a.z - b.z);
    for (const [slot, variants] of Object.entries(pack.slots)) {
      this.alphas[slot] = {};
      const initial = 'open' in variants ? 'open' : Object.keys(variants)[0];
      for (const v of Object.keys(variants)) this.alphas[slot][v] = v === initial ? 1 : 0;
      this.targets[slot] = initial;
    }
  }

  debugInfo(): string {
    const r = this.canvas.getBoundingClientRect();
    return `bm=${this.canvas.width}x${this.canvas.height} css=${Math.round(r.width)}x${Math.round(r.height)} scale=${this.scale.toFixed(3)} dpr=${this.dpr}`;
  }

  setSlotVariant(slot: string, variant: string, instant = false): void {
    const map = this.alphas[slot];
    if (!map || !(variant in map)) return;
    this.targets[slot] = variant;
    if (instant) {
      for (const key of Object.keys(map)) map[key] = key === variant ? 1 : 0;
    }
  }

  resize(): void {
    const { w, h } = this.pack.canvas;
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    // 布局未就绪时 clientWidth 可能是 0：退回 CSS 声明的尺寸
    const cssW = rect.width || this.canvas.clientWidth || w;
    const cssH = rect.height || this.canvas.clientHeight || h;
    this.canvas.width = Math.max(1, Math.round(cssW * this.dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * this.dpr));
    this.scale = Math.min(cssW / w, cssH / h);
  }

  private baseMatrix(): DOMMatrix {
    const { w, h } = this.pack.canvas;
    const sw = this.scale * this.dpr;
    return new DOMMatrix().translateSelf(
      (this.canvas.width - w * sw) / 2,
      (this.canvas.height - h * sw) / 2,
    ).scaleSelf(sw);
  }

  private worldMatrix(bone: Bone): DOMMatrix {
    const cached = this.matrices.get(bone.id);
    if (cached) return cached;
    const parent = bone.parent ? this.pack.bones.get(bone.parent) : null;
    const m = parent ? this.worldMatrix(parent).multiply(new DOMMatrix()) : new DOMMatrix();
    if (parent) {
      m.translateSelf(bone.pivot.x - parent.pivot.x, bone.pivot.y - parent.pivot.y);
    } else {
      m.translateSelf(bone.pivot.x, bone.pivot.y);
    }
    m.rotateSelf(bone.rot).scaleSelf(bone.scale, bone.scale).translateSelf(bone.x, bone.y);
    this.matrices.set(bone.id, m);
    return m;
  }

  render(dt: number): void {
    const { ctx, pack } = this;
    this.matrices.clear();

    // slot 交叉淡入淡出
    const fade = Math.min(1, dt * 14);
    for (const [slot, map] of Object.entries(this.alphas)) {
      const target = this.targets[slot];
      for (const key of Object.keys(map)) {
        const goal = key === target ? 1 : 0;
        map[key] += (goal - map[key]) * fade;
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const base = this.baseMatrix();

    for (const bone of this.order) {
      const m = base.multiply(this.worldMatrix(bone));
      ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      const slot = pack.slots[bone.id];
      if (slot) {
        for (const [variant, img] of Object.entries(slot)) {
          const a = this.alphas[bone.id]?.[variant] ?? 0;
          if (a <= 0.02) continue;
          ctx.globalAlpha = Math.min(1, a);
          ctx.drawImage(img, -bone.pivot.x, -bone.pivot.y);
        }
        ctx.globalAlpha = 1;
      } else {
        const img = pack.images.get(bone.id);
        if (img) ctx.drawImage(img, -bone.pivot.x, -bone.pivot.y);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** 调试：骨骼枢轴 + 父子连线。 */
  debugSkeleton(): void {
    const { ctx, pack } = this;
    const base = this.baseMatrix();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 1.5 * this.dpr;
    for (const bone of pack.bones.values()) {
      const p = base.multiply(this.worldMatrix(bone)).transformPoint(new DOMPoint(0, 0));
      const parent = bone.parent ? pack.bones.get(bone.parent) : null;
      if (parent) {
        const pp = base.multiply(this.worldMatrix(parent)).transformPoint(new DOMPoint(0, 0));
        ctx.strokeStyle = 'rgba(96, 190, 255, 0.6)';
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 90, 90, 0.9)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
