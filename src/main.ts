import './style.css';
import { loadPack, type PetPack } from './pack/loader';
import { CatRenderer } from './render/renderer';
import { Pet } from './behavior/pet';
import { bindWebInput } from './input/webInput';

const CLIPS = ['idle/sit', 'idle/yawn', 'idle/look_around', 'idle/ear_flick', 'idle/tail_flick', 'idle/stretch', 'idle/curious'];

function showError(err: unknown): void {
  const box = document.createElement('pre');
  box.id = 'errbox';
  box.textContent = `⚠️ ${String(err)}\n${(err as Error)?.stack ?? ''}`;
  box.style.cssText =
    'position:fixed;left:12px;right:12px;bottom:12px;max-height:40vh;overflow:auto;z-index:9;' +
    'background:#2b1013;color:#ffb4b4;border:1px solid #a33;border-radius:8px;padding:10px;' +
    'font:11px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap';
  document.body.append(box);
}
window.addEventListener('error', (e) => showError(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason));

async function boot(): Promise<void> {
  const canvas = document.getElementById('pet') as HTMLCanvasElement;
  const hud = document.getElementById('hud') as HTMLDivElement;
  const params = new URLSearchParams(location.search);
  const requested = params.get('pack') ?? 'grey';

  let packIds: string[] = [];
  try {
    packIds = (await (await fetch('packs/index.json', { cache: 'no-store' })).json()) as string[];
  } catch {
    packIds = ['grey'];
  }
  const packId = packIds.includes(requested) ? requested : packIds[0];

  let pack: PetPack;
  try {
    pack = await loadPack(packId);
  } catch (err) {
    hud.innerHTML = `<b>内容包加载失败</b><br>${String(err)}`;
    return;
  }

  const renderer = new CatRenderer(canvas, pack);
  const pet = new Pet(pack, renderer);
  // 首帧后布局才稳定，这里用 ResizeObserver 兜住 CSS 尺寸变化
  new ResizeObserver(() => renderer.resize()).observe(canvas);
  requestAnimationFrame(() => renderer.resize());
  void pet.warmup();
  bindWebInput(pet, canvas);

  window.addEventListener('resize', () => renderer.resize());

  // —— 顶部工具条（原型期用来验证内容包/动作，正式版会收回托盘菜单）——
  const bar = document.createElement('div');
  bar.className = 'toolbar';
  const select = document.createElement('select');
  for (const id of packIds) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = id;
    opt.selected = id === packId;
    select.append(opt);
  }
  select.onchange = () => {
    location.search = `?pack=${encodeURIComponent(select.value)}`;
  };
  bar.append(select);
  for (const [i, clip] of CLIPS.entries()) {
    const btn = document.createElement('button');
    btn.textContent = `${i + 1} ${clip.split('/')[1]}`;
    btn.onclick = () => pet.playByName(clip);
    bar.append(btn);
  }
  const skeletonBtn = document.createElement('button');
  skeletonBtn.textContent = '骨骼';
  let showSkeleton = params.has('skeleton');
  skeletonBtn.onclick = () => {
    showSkeleton = !showSkeleton;
    skeletonBtn.classList.toggle('active', showSkeleton);
  };
  skeletonBtn.classList.toggle('active', showSkeleton);
  bar.append(skeletonBtn);
  document.getElementById('stage')!.prepend(bar);

  // 确定性截图用：?clip=idle/yawn&at=0.8 先把动作推进到指定时刻再渲染
  const clipParam = params.get('clip');
  const atParam = Number(params.get('at') ?? 0);
  const cursorParam = params.get('cursor');
  if (cursorParam) {
    const [cx, cy] = cursorParam.split(',').map(Number);
    pet.pointerMove(cx, cy, true);
  }
  if (clipParam) {
    await pet.playAndAdvance(clipParam, Number.isFinite(atParam) ? atParam : 0);
  }

  // 自动化自测：?selftest=1 用固定步长模拟 30 秒，打印 idle 调度日志
  if (params.has('selftest')) {
    await pet.warmup();
    const step = 1 / 60;
    for (let i = 0; i < 60 * 30; i++) {
      // 前 8 秒模拟打字，之后完全静止，观察 idle 调度
      if (i < 60 * 8 && i % 60 === 30) pet.keyDown();
      if (i < 60 * 8 && i % 60 === 40) pet.keyUp();
      pet.update(step);
    }
    const lines = pet.log.length ? pet.log.slice(-14).join('\n') : '(30 秒内没有触发任何 idle)';
    hud.textContent = `selftest · 触发 ${pet.log.length} 次 idle\n${lines}`;
    hud.style.whiteSpace = 'pre';
    return;
  }

  let debug = new URLSearchParams(location.search).has('debug');
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'd') debug = !debug;
    const n = Number(e.key);
    if (n >= 1 && n <= CLIPS.length) pet.playByName(CLIPS[n - 1]);
  });

  // —— 主循环 ——
  hud.innerHTML = `<div><b>${pack.manifest.name}</b> <span class="dim">加载中…</span></div>`;
  let last = performance.now();
  let fps = 60;
  let frames = 0;
  let fpsAt = last;

  const frame = (now: number) => {
    try {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      pet.update(dt);
      renderer.render(dt);
      if (showSkeleton) renderer.debugSkeleton();

      frames += 1;
      if (frames === 1 || now - fpsAt > 500) {
        if (now - fpsAt > 500) {
          fps = (frames * 1000) / (now - fpsAt);
          frames = 0;
          fpsAt = now;
        }
        hud.innerHTML = `
          <div><b>${pack.manifest.name}</b> <span class="dim">${pack.layers.length} 层 · ${pack.bones.size} 骨骼</span></div>
          <div class="dim">${fps.toFixed(0)} fps · ${pet.currentClip}</div>
          <div class="dim mono">${renderer.debugInfo()}</div>
        `;
      }
    } catch (err) {
      showError(err);
      return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void boot();
