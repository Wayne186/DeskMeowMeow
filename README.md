# DeskMeowMeow

**桌喵喵** — 一只住在你桌面上的猫。轻量、透明、置顶，跟着你敲键盘。

A lightweight **desktop pet** for macOS / Windows / Linux. Drop a folder of layered PNGs in, and the cat on your screen becomes your own cat.

> 状态：`0.1.0` · 运行时骨架已完成，Tauri 桌面壳进行中。当前可在浏览器里试玩。

![自动绑骨：每一层的枢轴都由程序从 alpha 包围盒推断](docs/assets/skeleton.png)

## 它是什么

- **不是"内置几只皮肤"，而是内容包驱动**：一只猫 = 一个文件夹（分层 PNG + 动作 JSON）。没有代码里写死的猫。
- **不需要绑骨编辑器**：按文件名命名图层（`head` / `ear_l` / `tail_01`…），程序自动推断骨骼、父子关系和枢轴。
- **动起来靠物理**：240Hz 子步进弹簧，眼睛快、耳尖快、头慢、尾巴慢；呼吸、眨眼、视线跟随、打字反应都是叠加层。
- **动作是数据**：`clips/idle/yawn.json` 就是几条 `rotate` / `swap` / `spring` 指令，人能写、AI 也能写。
- **轻**：零运行时依赖的 Canvas2D 渲染，没有游戏引擎，没有商业授权。

## 快速开始

```bash
npm install
npm run dev          # http://localhost:4400
```

在浏览器里直接敲键盘、点鼠标、来回摸猫头。

## 加一只自己的猫

```bash
# 1. 把分层 PNG 放进 packs/<你的猫>/art/（所有图层同尺寸、位置已摆好）
# 2. 生成 manifest（命名约定见规范）
node tools/scan-pack.mjs packs/<你的猫>
# 3. 刷新浏览器
```

完整的图层命名、导出规格、动作语法见 [PACK-SPEC.md](docs/PACK-SPEC.md) 和 [CONTRIBUTING.md](docs/CONTRIBUTING.md)。

## 调试参数

| 参数 | 作用 |
| --- | --- |
| `?skeleton=1` | 显示自动绑骨结果 |
| `?selftest=1` | 固定步长模拟 30 秒，输出 idle 调度日志 |
| `?clip=idle/yawn&at=0.85` | 确定性播放到某一时刻 |
| `?cursor=0.2,0.3` | 指定光标位置，验证视线跟随 |
| `?pack=grey` | 指定内容包 |

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/PACK-SPEC.md](docs/PACK-SPEC.md) | 内容包规范 v1：图层约定、自动绑骨规则、动作语法、槽位配置 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 分层架构、技术选型理由、穿透掩码、安全模型、决策记录 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | M1–M4 里程碑与验收标准 |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | 参与开发、加自己的猫、代码约定、已知坑 |
| [NOTES.md](NOTES.md) | 开发过程笔记（环境、踩坑、阶段性结论） |

## 致谢

- 动画手感与"剪影命中 + 点击穿透"的思路参考了 [KuroCat](https://github.com/qianyiai/kurocat)（MIT）。本项目不复用其代码。
- 内置占位猫的素材由 `tools/gen_placeholder.py` 生成，可随意替换。

## 许可

[MIT](LICENSE) © 2026 Wayne186
