import type { Bone, Clip, PackLayerDef, PackManifest } from './types';
import { buildBones, type Rect } from '../rig/autoRig';

export interface PetPack {
  id: string;
  baseUrl: string;
  manifest: PackManifest;
  layers: PackLayerDef[];
  bones: Map<string, Bone>;
  /** boneId -> 当前显示的图（slot 会随 variant 变） */
  images: Map<string, HTMLImageElement>;
  slots: Record<string, Record<string, HTMLImageElement>>;
  /** 画布尺寸 */
  canvas: { w: number; h: number };
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const hit = imageCache.get(url);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败: ${url}`));
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

/** 透明像素包围盒（自动绑骨的关键输入）。 */
export function alphaBBox(img: HTMLImageElement): Rect {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = c.width;
  let minY = c.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < c.height; y++) {
    const row = y * c.width * 4;
    for (let x = 0; x < c.width; x++) {
      if (data[row + x * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: c.width, h: c.height };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export async function loadPack(id: string): Promise<PetPack> {
  const baseUrl = `packs/${id}/`;
  const res = await fetch(`${baseUrl}manifest.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`找不到内容包 ${id}（${res.status}）`);
  const manifest = (await res.json()) as PackManifest;

  if (manifest.apiVersion !== 1) {
    throw new Error(`内容包 apiVersion=${manifest.apiVersion}，本程序只支持 1`);
  }

  const layers: PackLayerDef[] =
    manifest.layers ??
    [{ name: 'body', file: 'art/body.png' }]; // 没有任何图层信息时的兜底

  // 1) 载入每层的图 + 包围盒
  const images = new Map<string, HTMLImageElement>();
  const bboxes = new Map<string, Rect>();
  await Promise.all(
    layers.map(async (layer, i) => {
      if (layer.z === undefined) layer.z = i;
      const img = await loadImage(baseUrl + layer.file);
      images.set(layer.name, img);
      bboxes.set(layer.name, alphaBBox(img));
    }),
  );

  // 2) 自动绑骨
  const bones = buildBones(manifest, layers, bboxes);

  // 3) slot 变体（眼/嘴等可切换图层）
  const slots: Record<string, Record<string, HTMLImageElement>> = {};
  for (const [slot, variants] of Object.entries(manifest.slots ?? {})) {
    slots[slot] = {};
    await Promise.all(
      Object.entries(variants).map(async ([variant, file]) => {
        slots[slot][variant] = await loadImage(baseUrl + file);
      }),
    );
  }

  return {
    id,
    baseUrl,
    manifest,
    layers,
    bones,
    images,
    slots,
    canvas: manifest.canvas,
  };
}

const clipCache = new Map<string, Promise<Clip>>();

/** clip 的引用形如 "idle/yawn"，相对 packs/<id>/clips/。 */
export function loadClip(pack: PetPack, ref: string): Promise<Clip> {
  const url = `${pack.baseUrl}clips/${ref}.json`;
  const hit = clipCache.get(url);
  if (hit) return hit;
  const p = fetch(url, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`clip 不存在: ${ref}`))))
    .then((json) => json as Clip);
  clipCache.set(url, p);
  return p;
}
