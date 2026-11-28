# 元元 & 旦旦 桌宠 · 前期调研笔记

## 目录

| 路径 | 说明 |
| --- | --- |
| `kurocat/` | KuroCat v5.1.0 源码（git 仓库，remote 已指向 `qianyiai/kurocat`，MIT 协议） |
| `installers/KuroCat.app` | 官方 v5.1.0 macOS 通用版（已解压、已 `xattr -cr`，可直接双击） |
| `installers/KuroCat-v5.1.0-macos-universal.dmg` | 原始安装包 |
| `.toolchain/` | 装在项目内的 Rust 工具链（rustup + cargo，走 rsproxy 镜像） |
| `dev-env.sh` | 让当前 shell 找到上面这套 cargo 的环境脚本 |
| `shots/` | 网页引擎试玩截图 |

## 怎么跑

### 1) 只看效果（网页引擎，最快）

```bash
cd kurocat
./node_modules/.bin/vite preview --config vite.web.config.ts --host 127.0.0.1 --port 4310
# 打开 http://127.0.0.1:4310/kurocat/
```

在浏览器里直接敲键盘 / 点鼠标左右键 / 摸猫头都能触发动画，不需要任何系统权限。
（我在 `dist-web/index.html` 里塞了一段仅供截图的 `?mode=2d&skin=N&lang=zh` 调试脚本，重建 dist-web 即失效。）

### 2) 真正的桌宠（编译版）

```bash
open installers/KuroCat.app        # 直接跑官方包
```

或从源码跑：

```bash
source dev-env.sh
cd kurocat
npm run tauri:dev                  # 开发模式，热更新
npm run tauri:build                # 出安装包
```

首次运行要去「系统设置 → 隐私与安全性」把 `KuroCat` 同时勾上 **辅助功能** 和 **输入监控**，
否则猫能显示但收不到全局按键（代码里 `input_hook.rs` 会检测并弹授权引导）。

## 这台机器的网络情况

- `github.com` 直连超时；`codeload.github.com` 能通但只有 ~20 KB/s。
- 可用加速：`https://ghfast.top/https://github.com/...`（实测 1 MB/s 以上）。
- crates.io 走 `rsproxy.cn`（已写进 `.toolchain/cargo/config.toml`）。
- npm 走 `registry.npmmirror.com`；`~/.npm` 有 root 文件，需用 `--cache ./.npm-cache` 绕开。

## 版本基线

- KuroCat `v5.1.0`，Tauri v2 + Rust + TypeScript，MIT。
- 前端约 1.4 万行 TS，Rust 约 1.2 万行；安装包 ~2.16 MB（Windows）/ 5.96 MB（macOS）。

## 2026-11-29 · 自研桌宠 M1 开始

- 新建 `pet/`：内容包驱动的桌宠原型（Vite + TS + Canvas2D，零运行时依赖）。
- 内容包规范见 [docs/PACK-SPEC.md](docs/PACK-SPEC.md)；占位猫在 `packs/grey/`。
- 已跑通：自动绑骨、240Hz 弹簧、指令式 clip、10 槽 idle 调度、叠加层。
- 未接：Tauri 桌面壳、全局输入、点击穿透掩码、小游戏。

## 2026-11-29 · 仓库化（命名定稿）

- 项目名定为 **DeskMeowMeow / 桌喵喵**：Desk + MeowMeow 直指"桌面上的猫"，12 字符、Dock 不截断；各平台命名均可用（有一点撞名：`DeskMeow` 0 星）。
- 目录 `pet/` 改名为仓库根 `DeskMeowMeow/`；`kurocat/` 只作参考，不进库，只在文档里注明。
- 补齐：`LICENSE`(MIT) / `README` / `AGENTS.md` / `docs/{PACK-SPEC,ARCHITECTURE,ROADMAP,CONTRIBUTING}` / `.dsh/skills/deskmeowmeow-dev`。
- 推送方式：`github.com:443` 本机不通，但 `ssh.github.com:443` 认证通过，origin 用
  `ssh://git@ssh.github.com:443/Wayne186/DeskMeowMeow.git`。
- 下一阶段：M1 收尾（Tauri 壳 + 穿透掩码）→ M2（包导入 / 热重载 / 10 槽 UI / 元元旦旦美术）。
