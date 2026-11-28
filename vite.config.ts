import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 把仓库里的 packs/ 目录原样暴露到 /packs/。
 * 这样桌宠的内容包和代码是分开的：用户往 packs/ 里丢一个文件夹，刷新就能换猫。
 * （打包成 Tauri 之后，这里换成从 App 数据目录读取，dev 期用同一个路径语义。）
 */
function packsPlugin(): Plugin {
  const root = path.resolve(__dirname, 'packs');
  const mime: Record<string, string> = {
    '.json': 'application/json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
  };
  return {
    name: 'pet-packs',
    configureServer(server) {
      server.middlewares.use('/packs', (req, res, next) => {
        const urlPath = decodeURIComponent((req.url ?? '').split('?')[0]);
        const file = path.join(root, urlPath);
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
          next();
          return;
        }
        res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(file).pipe(res);
      });
    },
    // 构建时把内容包一起拷进 dist/packs
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist/packs');
      fs.rmSync(dist, { recursive: true, force: true });
      fs.cpSync(root, dist, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [packsPlugin()],
  server: { port: 4400, strictPort: true },
  build: {
    target: 'safari15',
    assetsInlineLimit: 0,
  },
});
