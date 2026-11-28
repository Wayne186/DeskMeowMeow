---
name: deskmeowmeow-dev
description: Use when working inside the DeskMeowMeow desktop-pet repository — adding or debugging a cat content pack (layered PNGs, auto-rig, manifest), authoring instruction-based idle clips, extending the Canvas2D renderer or 240Hz spring rig, wiring the Tauri shell / global input / click-through mask, or verifying the pet renders before claiming done. 中文触发词：桌宠、加一只猫、内容包、自动绑骨、idle、动作、弹簧、穿透、Tauri 壳、元元旦旦、DeskMeowMeow。
---

# DeskMeowMeow · 桌宠仓库工作手册

## 何时用

- 往 `packs/` 加一只新猫、改某只猫的素材或动作
- 改渲染 / 骨架 / 弹簧 / idle 调度
- 接 Tauri 桌面壳、全局键鼠、点击穿透
- 改完要自证"真的跑起来了"

## 先读这三样，别凭印象

1. `docs/ARCHITECTURE.md` —— 已定型的决定（为什么不用 Rive、为什么零依赖 Canvas2D、穿透掩码方案）
2. `docs/PACK-SPEC.md` —— 包格式与动作语法的唯一事实来源
3. `AGENTS.md` —— 本仓库的干活规矩（零依赖、不拷 `kurocat/` 代码、提交规范）

## 仓库地图

| 路径 | 职责 |
| --- | --- |
| `src/pack/` | manifest 加载、图片 alpha 包围盒、clip 拉取 |
| `src/rig/autoRig.ts` | 命名约定 → 父骨骼 + 枢轴 |
| `src/rig/spring.ts` | 240Hz 子步进弹簧、缓动 |
| `src/render/renderer.ts` | 矩阵栈分层渲染、slot 交叉淡入 |
| `src/behavior/pet.ts` | 基础姿态、指令播放器（主层/叠加层）、10 槽调度 |
| `src/input/` | 输入适配器（web 已实现，tauri 待补） |
| `packs/<id>/` | 一只猫的全部素材与动作 |
| `tools/` | `gen_placeholder.py`、`scan-pack.mjs` |

## 加一只猫（最短路径）

1. 分层 PNG 放进 `packs/<id>/art/`，**所有图层画布尺寸一致、位置已在画布上摆好**。
2. 按约定命名：`body head ear_l ear_r eye_l_open/closed eye_r_open/closed mouth_idle/open tail_01..03 paw_fl paw_fr shadow`。
3. `node tools/scan-pack.mjs packs/<id>` 生成 `manifest.json`，再手动补 `canvas` 实际尺寸、`name`、`author`。
4. 在 `packs/<id>/clips/idle/` 加动作 JSON（可省略，内置动作兜底）。
5. 验证：`npm run dev` → `?pack=<id>&skeleton=1`。

素材要点：耳朵/尾巴/爪子接缝处多留 8–12px 重叠；alpha 要干净（枢轴靠它算）；阴影层标 `static: true`。

## 写动作（不要写关键帧）

```json
[
  { "op": "look",   "at": "up",  "dur": 0.6 },
  { "op": "swap",   "slot": "mouth", "to": "open", "dur": 0.12 },
  { "op": "rotate", "bone": "head", "to": -14, "dur": 0.8, "ease": "outBack" },
  { "op": "spring", "bone": "tail_01", "kick": 0.6 },
  { "op": "wait",   "dur": 1.2 }
]
```

`spring` 是瞬时冲量不占时间轴；动作结束 0.35s 内淡出回基础姿态。

## 验证（不跑不算完成）

```bash
npm run build                  # tsc --noEmit + vite build，必须过
npm run dev                    # 4400
```

| 参数 | 看什么 |
| --- | --- |
| `?skeleton=1` | 骨骼枢轴/父子链是否落在关节上 |
| `?selftest=1` | 30 秒固定步长模拟，输出 idle 调度日志 |
| `?clip=idle/yawn&at=0.85` | 某个动作在指定时刻的姿态 |
| `?cursor=0.2,0.3` | 视线跟随 |

无头截图（本机 Chrome）可用：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-sandbox \
  --disable-gpu --disable-crash-reporter --disable-breakpad --no-first-run \
  --user-data-dir=/tmp/dm-shot --hide-scrollbars --window-size=760,700 \
  --virtual-time-budget=2500 --screenshot=/tmp/pet.png "http://localhost:4400/?skeleton=1"
```

## 三个已经踩过的坑

1. **DOMMatrix**：`translate()` / `scale()` / `rotate()` 返回**新矩阵**；必须用 `translateSelf()` 等才会原地生效。用错的表现是整只猫缩在画布角落。
2. **Canvas 尺寸**：`resize()` 必须在布局稳定后调用（`ResizeObserver` + 首帧），否则拿到 CSS 生效前的尺寸。
3. **叠加层**：主层与叠加层共用覆盖通道，同骨骼同时驱动时是覆盖不是相加。

## 改动边界

- 运行时零依赖；新增依赖先问。
- 不引入 Rive / Live2D / Spine / 游戏引擎。
- 不把 `kurocat/`（第三方参考源码）拷进仓库。
- 改行为就同步改 `docs/PACK-SPEC.md` 或 `docs/ARCHITECTURE.md`；改完在 `NOTES.md` 记一笔阶段结论。
