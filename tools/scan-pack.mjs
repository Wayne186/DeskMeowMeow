#!/usr/bin/env node
/**
 * 扫描一个内容包文件夹，自动生成 manifest.json（图层清单 + slot 识别）。
 *
 *   node tools/scan-pack.mjs packs/yuanyuan
 *
 * 约定（见 PACK-SPEC.md）：
 *   - art/*.png 必须是同一画布尺寸的全画布图层
 *   - 文件名决定骨骼名与父级：head / ear_l / ear_r / eye_l_* / mouth_* / tail_01.. / paw_*
 *   - xxx_open / xxx_closed / xxx_idle 会自动归并成 slot
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('用法: node tools/scan-pack.mjs packs/<id>');
  process.exit(1);
}
const root = path.resolve(dir);
const artDir = path.join(root, 'art');
if (!fs.existsSync(artDir)) {
  console.error(`没有找到 ${artDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(artDir)
  .filter((f) => f.toLowerCase().endsWith('.png'))
  .sort();

const VARIANT_RE = /^(.*)_(open|closed|idle|open_mouth|happy|angry|sleep)$/;

const slots = {};
const layers = [];
for (const file of files) {
  const base = path.basename(file, '.png');
  const m = VARIANT_RE.exec(base);
  const name = m ? m[1] : base;
  if (m) {
    slots[name] ??= {};
    slots[name][m[2]] = `art/${file}`;
  }
  if (!layers.some((l) => l.name === name)) {
    layers.push({ name, file: `art/${file}` });
  }
}

// z 顺序：尾巴最底 → 身体 → 爪子 → 头 → 耳朵 → 眼睛 → 嘴
const ORDER = ['shadow', 'tail_03', 'tail_02', 'tail_01', 'body', 'paw_fl', 'paw_fr', 'head', 'ear_l', 'ear_r', 'eye_l', 'eye_r', 'mouth'];
layers.sort((a, b) => {
  const ia = ORDER.indexOf(a.name);
  const ib = ORDER.indexOf(b.name);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
});
layers.forEach((l, i) => {
  l.z = i;
  if (l.name === 'shadow') {
    l.static = true;
    l.parent = null;
  }
});

const id = path.basename(root);
const manifest = {
  apiVersion: 1,
  id,
  name: id,
  version: '0.1.0',
  canvas: { w: 420, h: 440 },
  layers,
  slots,
  permissions: [],
};

fs.writeFileSync(path.join(root, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`已写入 ${path.join(root, 'manifest.json')}`);
console.log(`图层 ${layers.length} 个，slot ${Object.keys(slots).length} 组`);
console.log('提示：canvas 尺寸请改成实际导出尺寸；角色名/作者可以手动补。');
