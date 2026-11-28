import type { Bone, PackLayerDef, PackManifest } from '../pack/types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 每类骨骼的弹簧性格（Hz + 阻尼）：数字是抄 kurocat 那套手感调出来的。 */
const SPRING_BY_KIND: Record<string, { hz: number; damping: number }> = {
  body: { hz: 1.9, damping: 0.82 },
  head: { hz: 2.6, damping: 0.78 },
  ear: { hz: 5.2, damping: 0.42 },
  eye: { hz: 9.5, damping: 0.92 },
  mouth: { hz: 8.0, damping: 0.9 },
  tail: { hz: 2.0, damping: 0.4 },
  paw: { hz: 6.0, damping: 0.5 },
  shadow: { hz: 2.0, damping: 1 },
  other: { hz: 3.0, damping: 0.7 },
};

export function boneKind(name: string): string {
  if (name === 'body') return 'body';
  if (name === 'head') return 'head';
  if (name.startsWith('ear')) return 'ear';
  if (name.startsWith('eye')) return 'eye';
  if (name === 'mouth' || name === 'face') return 'mouth';
  if (name.startsWith('tail')) return 'tail';
  if (name.startsWith('paw') || name.startsWith('leg') || name.startsWith('arm')) return 'paw';
  if (name === 'shadow') return 'shadow';
  return 'other';
}

/** 命名约定 → 父骨骼。tail_NN 自动成链。 */
export function inferParent(name: string, allNames: string[]): string | null {
  if (name === 'shadow' || name === 'body') return null;
  if (name === 'head') return allNames.includes('body') ? 'body' : null;
  if (/^ear_/.test(name) || /^eye/.test(name) || name === 'mouth' || name === 'face' || name === 'whisker' || /^whisker/.test(name)) {
    return allNames.includes('head') ? 'head' : null;
  }
  const tail = /^tail_?(\d+)$/.exec(name);
  if (tail) {
    const n = Number(tail[1]);
    if (n <= 1) return allNames.includes('body') ? 'body' : null;
    const prev = `tail_${String(n - 1).padStart(tail[1].length, '0')}`;
    return allNames.includes(prev) ? prev : allNames.includes('body') ? 'body' : null;
  }
  if (/^(paw|leg|arm)_/.test(name) || /^paw/.test(name)) {
    return allNames.includes('body') ? 'body' : null;
  }
  return allNames.includes('body') ? 'body' : null;
}

/** 命名约定 + 包围盒 → 枢轴。 */
export function inferPivot(name: string, bbox: Rect, parentPivot: { x: number; y: number } | null): { x: number; y: number } {
  const cx = bbox.x + bbox.w / 2;
  const cy = bbox.y + bbox.h / 2;
  if (name === 'head' || name === 'body' || /^ear_/.test(name)) {
    return { x: cx, y: bbox.y + bbox.h };
  }
  if (/^eye/.test(name) || name === 'shadow') return { x: cx, y: cy };
  if (name === 'mouth' || name === 'face') return { x: cx, y: bbox.y };
  if (/^paw|^leg|^arm/.test(name)) return { x: cx, y: bbox.y };
  if (/^tail/.test(name) && parentPivot) {
    const left = { x: bbox.x, y: cy };
    const right = { x: bbox.x + bbox.w, y: cy };
    const dl = (left.x - parentPivot.x) ** 2 + (left.y - parentPivot.y) ** 2;
    const dr = (right.x - parentPivot.x) ** 2 + (right.y - parentPivot.y) ** 2;
    return dl <= dr ? left : right;
  }
  return { x: cx, y: cy };
}

export function buildBones(
  manifest: PackManifest,
  layers: PackLayerDef[],
  bboxes: Map<string, Rect>,
): Map<string, Bone> {
  const names = layers.map((l) => l.name);
  const bones = new Map<string, Bone>();

  // 第一遍：形状 + 父级 + 枢轴
  for (const layer of layers) {
    const bbox = bboxes.get(layer.name) ?? { x: 0, y: 0, w: manifest.canvas.w, h: manifest.canvas.h };
    const parent = layer.parent !== undefined ? layer.parent : inferParent(layer.name, names);
    const parentBone = parent ? bones.get(parent) : null;
    const pivot = layer.pivot
      ? { x: layer.pivot[0], y: layer.pivot[1] }
      : inferPivot(layer.name, bbox, parentBone ? parentBone.pivot : null);
    const kind = boneKind(layer.name);
    const spring = SPRING_BY_KIND[kind] ?? SPRING_BY_KIND.other;
    bones.set(layer.name, {
      id: layer.name,
      parent,
      pivot,
      children: [],
      z: layer.z ?? 0,
      static: layer.static ?? false,
      baseRot: 0,
      baseScale: 1,
      baseX: 0,
      baseY: 0,
      clipRot: 0,
      clipScale: 1,
      clipX: 0,
      clipY: 0,
      clipW: 0,
      rot: 0,
      rotV: 0,
      scale: 1,
      scaleV: 0,
      x: 0,
      xV: 0,
      y: 0,
      yV: 0,
      hz: spring.hz,
      damping: spring.damping,
    });
  }

  // 第二遍：children
  for (const bone of bones.values()) {
    if (bone.parent && bones.has(bone.parent)) bones.get(bone.parent)!.children.push(bone.id);
  }

  // 根骨骼的枢轴如果依赖父级（理论上不该发生），兜底成画布中心
  for (const bone of bones.values()) {
    if (!bone.parent && (bone.pivot.x === 0 || bone.pivot.y === 0)) {
      bone.pivot = { x: manifest.canvas.w / 2, y: manifest.canvas.h };
    }
  }
  return bones;
}
