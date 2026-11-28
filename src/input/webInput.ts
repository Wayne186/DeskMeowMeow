import type { Pet } from '../behavior/pet';

/**
 * 浏览器输入适配器（开发/预览用）。
 * 桌面端会用 Tauri 的全局钩子替换掉这里：同一套 Pet 接口，事件源不同。
 */
export function bindWebInput(pet: Pet, canvas: HTMLCanvasElement): () => void {
  let lastHitTest = 0;

  const sampleAlpha = (clientX: number, clientY: number): boolean => {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    try {
      const d = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      return d[3] > 24;
    } catch {
      return false;
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    pet.keyDown();
  };
  const onKeyUp = () => pet.keyUp();

  const onMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const now = performance.now();
    let over = false;
    if (now - lastHitTest > 40) {
      lastHitTest = now;
      over = sampleAlpha(e.clientX, e.clientY);
    }
    pet.pointerMove(nx, ny, over);
    canvas.style.cursor = over ? 'pointer' : 'default';
  };

  const onDown = () => pet.pointerDown();
  const onUp = () => pet.pointerUp();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
  };
}
