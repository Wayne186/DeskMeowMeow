import type { Bone, Clip, ClipOp, IdleSlot } from '../pack/types';
import type { PetPack } from '../pack/loader';
import { loadClip } from '../pack/loader';
import type { CatRenderer } from '../render/renderer';
import { ease } from '../rig/spring';

interface Override {
  rot?: number;
  scale?: number;
  x?: number;
  y?: number;
}

interface CompiledOp {
  op: ClipOp;
  start: number;
  dur: number;
  fired: boolean;
}

/** 把指令序列编译成时间轴，然后每帧采样（纯函数，可随时打断）。 */
class ClipPlayer {
  private ops: CompiledOp[] = [];
  private t = 0;
  duration = 0;
  playing = false;
  name = '';

  onSwap: ((slot: string, variant: string) => void) | null = null;
  onSpring: ((bone: Bone, kick: number) => void) | null = null;

  play(name: string, clip: Clip): void {
    this.name = name;
    this.ops = [];
    this.t = 0;
    let cursor = 0;
    for (const op of clip) {
      if (op.op === 'wait') {
        cursor += op.dur;
        continue;
      }
      const dur = 'dur' in op && typeof op.dur === 'number' ? op.dur : 0.4;
      this.ops.push({ op, start: cursor, dur, fired: false });
      if (op.op === 'spring' || op.op === 'swap') {
        // 瞬时指令：不推进时间轴
      } else {
        cursor += dur;
      }
    }
    this.duration = Math.max(cursor, 0.2);
    this.playing = true;
  }

  stop(): void {
    this.playing = false;
    this.ops = [];
  }

  update(dt: number, bones: Map<string, Bone>): void {
    if (!this.playing) return;
    this.t += dt;
    for (const item of this.ops) {
      if (item.fired || this.t < item.start) continue;
      item.fired = true;
      if (item.op.op === 'spring') {
        const bone = bones.get(item.op.bone);
        if (bone) this.onSpring?.(bone, item.op.kick);
      } else if (item.op.op === 'swap') {
        this.onSwap?.(item.op.slot, item.op.to);
      }
    }
    if (this.t > this.duration + 0.45) this.stop();
  }

  /** 采样当前覆盖值 + 权重（结束后 0.35s 内淡出）。 */
  sample(): { weight: number; values: Map<string, Override> } {
    const values = new Map<string, Override>();
    if (!this.playing) return { weight: 0, values };
    const weight = this.t <= this.duration ? 1 : Math.max(0, 1 - (this.t - this.duration) / 0.35);
    for (const item of this.ops) {
      if (this.t < item.start) continue;
      const p = item.dur > 0 ? Math.min(1, (this.t - item.start) / item.dur) : 1;
      const e = ease('ease' in item.op ? item.op.ease : undefined, p);
      const op = item.op;
      if (op.op === 'rotate') {
        const cur = values.get(op.bone) ?? {};
        cur.rot = op.to * e;
        values.set(op.bone, cur);
      } else if (op.op === 'scale') {
        const cur = values.get(op.bone) ?? {};
        cur.scale = 1 + (op.to - 1) * e;
        values.set(op.bone, cur);
      } else if (op.op === 'move') {
        const cur = values.get(op.bone) ?? {};
        cur.x = op.to[0] * e;
        cur.y = op.to[1] * e;
        values.set(op.bone, cur);
      } else if (op.op === 'look') {
        // 语义动作：头转 + 眼珠偏移（骨头名字沿用约定）
        const dir = {
          up: { rot: -7, ex: 0, ey: -2 },
          down: { rot: 5, ex: 0, ey: 2 },
          left: { rot: -9, ex: -3, ey: 0 },
          right: { rot: 9, ex: 3, ey: 0 },
          front: { rot: 0, ex: 0, ey: 0 },
          cursor: { rot: 0, ex: 0, ey: 0 },
        }[op.at];
        const head = values.get('head') ?? {};
        head.rot = dir.rot * e;
        values.set('head', head);
        for (const eye of ['eye_l', 'eye_r']) {
          const cur = values.get(eye) ?? {};
          cur.x = dir.ex * e;
          cur.y = dir.ey * e;
          values.set(eye, cur);
        }
      }
    }
    return { weight, values };
  }
}

export interface PetInputState {
  /** 光标归一化坐标（0..1，相对画布） */
  cursorX: number;
  cursorY: number;
  overCat: boolean;
  typing: boolean;
}

const DEFAULT_SLOTS: IdleSlot[] = [
  { id: 1, clip: 'idle/look_around', weight: 30, cooldown: 18, trigger: { type: 'idle', after: 12 } },
  { id: 2, clip: 'idle/yawn', weight: 14, cooldown: 60, trigger: { type: 'idle', after: 35 } },
  { id: 3, clip: 'idle/ear_flick', weight: 10, cooldown: 12, overlay: true, trigger: { type: 'always' } },
  { id: 4, clip: 'idle/tail_flick', weight: 10, cooldown: 16, overlay: true, trigger: { type: 'always' } },
  { id: 5, clip: 'idle/stretch', weight: 8, cooldown: 90, trigger: { type: 'idle', after: 55 } },
  { id: 6, clip: 'idle/sit', weight: 20, cooldown: 25, trigger: { type: 'idle', after: 20 } },
  { id: 7, clip: 'idle/curious', weight: 24, cooldown: 30, trigger: { type: 'hover' } },
  { id: 8 },
  { id: 9 },
  { id: 10 },
];

export class Pet {
  readonly input: PetInputState = { cursorX: 0.5, cursorY: 0.5, overCat: false, typing: false };
  private player = new ClipPlayer();
  private overlayPlayer = new ClipPlayer();
  /** 预热后缓存，调度器可以同步播放（避免每帧都走异步加载） */
  private clips = new Map<string, Clip>();
  private slots: IdleSlot[] = DEFAULT_SLOTS;
  private cooldowns = new Map<number, number>();
  private t = 0;
  private lastInput = 0;
  private lastTyping = -99;
  private blinkAt = 2.5;
  private blinking = 0;
  private earKick = { l: 0, r: 0 };
  private pawPress = { l: 0, r: 0 };
  private lookX = 0;
  private lookY = 0;
  private lookLockUntil = 0;
  currentClip = '—';
  /** 播放日志（调试/自测用） */
  readonly log: string[] = [];

  constructor(
    private pack: PetPack,
    private renderer: CatRenderer,
  ) {
    for (const p of [this.player, this.overlayPlayer]) {
      p.onSwap = (slot, variant) => this.renderer.setSlotVariant(slot, variant);
      p.onSpring = (bone, kick) => bone.rotV += kick;
    }
    for (const slot of Object.keys(pack.slots)) this.renderer.setSlotVariant(slot, 'open', true);
    this.renderer.setSlotVariant('mouth', 'idle', true);
  }

  /** 异步预载所有 idle clip（失败就跳过，不阻塞启动）。 */
  async warmup(): Promise<void> {
    const refs = new Set(this.slots.filter((s) => s.clip).map((s) => s.clip!));
    await Promise.all(
      [...refs].map(async (ref) => {
        try {
          this.clips.set(ref, await loadClip(this.pack, ref));
        } catch {
          /* 缺 clip 不影响启动 */
        }
      }),
    );
  }

  private playNow(ref: string, overlay = false): void {
    const clip = this.clips.get(ref);
    if (!clip) return;
    const target = overlay ? this.overlayPlayer : this.player;
    target.play(ref, clip);
    if (!overlay) this.currentClip = ref;
    this.log.push(`${this.t.toFixed(1)}s${overlay ? '(叠加)' : ''} ${ref}`);
  }

  keyDown(): void {
    this.lastInput = this.t;
    this.lastTyping = this.t;
    this.input.typing = true;
    this.pawPress.l += 1.6;
    this.pawPress.r += 1.6;
    const head = this.pack.bones.get('head');
    if (head) head.rotV += (Math.random() - 0.5) * 6;
  }

  keyUp(): void {
    this.input.typing = false;
  }

  pointerDown(): void {
    this.lastInput = this.t;
    const body = this.pack.bones.get('body');
    if (body) body.scaleV += 0.8;
  }

  pointerUp(): void {
    const body = this.pack.bones.get('body');
    if (body) body.scaleV -= 0.4;
  }

  pointerMove(nx: number, ny: number, overCat: boolean): void {
    this.input.cursorX = nx;
    this.input.cursorY = ny;
    this.input.overCat = overCat;
    this.lastInput = this.t;
  }

  private setBasePose(): void {
    const { bones, canvas } = this.pack;
    const breath = Math.sin(this.t * 2.1) * 0.012;
    const sway = Math.sin(this.t * 1.15) * 1.2;

    const body = bones.get('body');
    if (body) {
      body.baseScale = 1 + breath;
      body.baseRot = sway * 0.25;
      body.baseY = -Math.sin(this.t * 2.1) * 0.6;
    }

    // 视线：光标优先，打字时轻微晃动
    const dx = (this.input.cursorX - 0.5) * 2;
    const dy = (this.input.cursorY - 0.5) * 2;
    const targetLookX = this.t < this.lookLockUntil ? this.lookX : Math.max(-1, Math.min(1, dx)) * 0.8;
    const targetLookY = this.t < this.lookLockUntil ? this.lookY : Math.max(-1, Math.min(1, dy)) * 0.6;
    this.lookX += (targetLookX - this.lookX) * 0.08;
    this.lookY += (targetLookY - this.lookY) * 0.08;

    const typingWiggle = this.input.typing ? Math.sin(this.t * 18) * 1.8 : 0;
    const head = bones.get('head');
    if (head) {
      head.baseRot = this.lookX * 9 + typingWiggle + sway * 0.4;
      head.baseY = this.lookY * 2.2 - Math.sin(this.t * 2.1 + 0.4) * 0.5;
    }

    for (const side of ['ear_l', 'ear_r'] as const) {
      const ear = bones.get(side);
      if (!ear) continue;
      const dir = side === 'ear_l' ? 1 : -1;
      ear.baseRot = this.lookX * 3.5 * dir + typingWiggle * 0.6;
    }

    for (const side of ['eye_l', 'eye_r'] as const) {
      const eye = bones.get(side);
      if (!eye) continue;
      eye.baseX = this.lookX * 3.2;
      eye.baseY = this.lookY * 1.8;
    }

    const mouth = bones.get('mouth');
    if (mouth) {
      mouth.baseX = this.lookX * 2.4;
      mouth.baseY = this.lookY * 1.6;
    }

    // 尾巴：三节相位差，越靠尾尖幅度越大
    let i = 0;
    for (const [name, bone] of bones) {
      if (!name.startsWith('tail')) continue;
      i += 1;
      bone.baseRot = Math.sin(this.t * 1.3 + i * 0.75) * (2.5 + i * 2.2) + this.lookX * (1.5 + i);
    }

    // 前爪：敲键盘时轮流压一下
    const pawL = bones.get('paw_fl');
    const pawR = bones.get('paw_fr');
    if (pawL) pawL.baseY = -Math.max(0, this.pawPress.l) * 0.8;
    if (pawR) pawR.baseY = -Math.max(0, this.pawPress.r) * 0.8;
    this.pawPress.l *= 0.86;
    this.pawPress.r *= 0.86;
    void canvas;
  }

  /** 眨眼：随机 2.5–6.5s 一次，闭眼 0.12s。 */
  private updateBlink(dt: number): void {
    this.blinkAt -= dt;
    if (this.blinking > 0) {
      this.blinking -= dt;
      if (this.blinking <= 0) {
        this.renderer.setSlotVariant('eye_l', 'open');
        this.renderer.setSlotVariant('eye_r', 'open');
      }
      return;
    }
    if (this.blinkAt <= 0) {
      this.blinking = 0.12;
      this.blinkAt = 2.5 + Math.random() * 4;
      this.renderer.setSlotVariant('eye_l', 'closed');
      this.renderer.setSlotVariant('eye_r', 'closed');
    }
  }

  private updateScheduler(dt: number, busy: boolean): void {
    for (const [id, left] of this.cooldowns) {
      const next = left - dt;
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }
    if (busy) return;

    const idleFor = this.t - this.lastInput;
    const typingFor = this.t - this.lastTyping;
    const candidates: IdleSlot[] = [];
    for (const slot of this.slots) {
      if (!slot.clip || this.cooldowns.has(slot.id)) continue;
      const trigger = slot.trigger ?? { type: 'idle', after: 10 };
      const ok =
        trigger.type === 'always' ||
        (trigger.type === 'idle' && idleFor >= (trigger.after ?? 10)) ||
        (trigger.type === 'hover' && this.input.overCat) ||
        (trigger.type === 'typing' && typingFor < 0.7);
      if (ok) candidates.push(slot);
    }
    if (!candidates.length) return;

    // 每秒触发概率，按权重随机
    if (Math.random() > dt * 0.9) return;
    const total = candidates.reduce((sum, s) => sum + (s.weight ?? 1), 0);
    let roll = Math.random() * total;
    let picked = candidates[0];
    for (const slot of candidates) {
      roll -= slot.weight ?? 1;
      if (roll <= 0) {
        picked = slot;
        break;
      }
    }
    const ref = picked.clip!;
    this.cooldowns.set(picked.id, picked.cooldown ?? 20);
    if (this.clips.has(ref)) {
      if (this.player.playing && !picked.overlay) return;
      this.playNow(ref, picked.overlay);
    } else {
      void loadClip(this.pack, ref).then(
        (clip) => {
          this.clips.set(ref, clip);
          if (this.player.playing && !picked.overlay) return;
          this.playNow(ref, picked.overlay);
        },
        () => this.cooldowns.set(picked.id, 999),
      );
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.setBasePose();
    this.updateBlink(dt);
    this.updateScheduler(dt, this.player.playing);

    this.player.update(dt, this.pack.bones);
    this.overlayPlayer.update(dt, this.pack.bones);
    const main = this.player.sample();
    const over = this.overlayPlayer.sample();
    // 叠加层覆盖主层（权重更高者优先，同骨骼相加）
    const weight = Math.max(main.weight, over.weight);
    const values = new Map(main.values);
    for (const [bone, v] of over.values) {
      const cur = values.get(bone) ?? {};
      values.set(bone, { ...cur, ...v });
    }
    void values;

    for (const bone of this.pack.bones.values()) {
      const ov = values.get(bone.id);
      let targetRot = bone.baseRot;
      let targetScale = bone.baseScale;
      let targetX = bone.baseX;
      let targetY = bone.baseY;
      if (ov && weight > 0) {
        if (ov.rot !== undefined) targetRot = targetRot * (1 - weight) + ov.rot * weight;
        if (ov.scale !== undefined) targetScale = targetScale * (1 - weight) + ov.scale * weight;
        if (ov.x !== undefined) targetX = targetX * (1 - weight) + ov.x * weight;
        if (ov.y !== undefined) targetY = targetY * (1 - weight) + ov.y * weight;
      }
      // 240Hz 弹簧跟随
      const w = 2 * Math.PI * bone.hz;
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        bone.rotV += (w * w * (targetRot - bone.rot) - 2 * bone.damping * w * bone.rotV) * h;
        bone.rot += bone.rotV * h;
        bone.scaleV += (w * w * (targetScale - bone.scale) - 2 * bone.damping * w * bone.scaleV) * h;
        bone.scale += bone.scaleV * h;
        bone.xV += (w * w * (targetX - bone.x) - 2 * bone.damping * w * bone.xV) * h;
        bone.x += bone.xV * h;
        bone.yV += (w * w * (targetY - bone.y) - 2 * bone.damping * w * bone.yV) * h;
        bone.y += bone.yV * h;
      }
    }

    // 耳朵的随机抖动
    if (Math.random() < dt * 0.18) {
      const ear = this.pack.bones.get(Math.random() < 0.5 ? 'ear_l' : 'ear_r');
      if (ear) ear.rotV += (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 120);
    }
    void this.earKick;
  }

  /** 载入 clip 并确定性推进 seconds 秒（截图/回归测试用）。 */
  async playAndAdvance(name: string, seconds: number): Promise<void> {
    const clip = await loadClip(this.pack, name);
    this.player.play(name, clip);
    this.currentClip = name;
    this.log.push(`${this.t.toFixed(1)}s ${name}`);
    const step = 1 / 120;
    for (let t = 0; t < seconds; t += step) this.update(step);
  }

  playByName(name: string): void {
    void loadClip(this.pack, name).then((clip) => {
      this.player.play(name, clip);
      this.currentClip = name;
    });
  }
}
