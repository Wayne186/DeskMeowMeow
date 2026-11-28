# 内容包规范 · Pet Pack Spec v1

一个内容包（pack）就是一个文件夹。**用户把文件夹丢进 `packs/` 就能换猫**，不需要任何编辑器。

```
packs/<id>/
├── manifest.json          必需
├── art/
│   ├── body.png           必需（同尺寸全画布图层）
│   ├── head.png           必需
│   ├── ear_l.png  ear_r.png
│   ├── eye_l_open.png  eye_l_closed.png
│   ├── eye_r_open.png  eye_r_closed.png
│   ├── mouth_idle.png  mouth_open.png
│   ├── tail_01.png .. tail_03.png
│   └── paw_fl.png  paw_fr.png
├── clips/
│   ├── idle/sit.json  yawn.json  ear_flick.json ...   （可选，缺省用内置动作）
│   └── act/pounce.json ...
└── preview.png            可选，选择列表里的缩略图
```

## 1. 最重要的一条约定：全画布图层

所有 PNG **画布尺寸完全一致**（= `manifest.canvas`），图层已经在画布上摆好位置。

这一条让"自动绑骨"成立：不需要任何坐标配置，程序直接从每张图的**透明像素包围盒**推断关节位置。这也是 PSD / AI 分层导出的天然形态。

## 2. manifest.json

```json
{
  "apiVersion": 1,
  "id": "grey",
  "name": "灰灰（占位猫）",
  "author": "yuandandan",
  "version": "0.1.0",
  "canvas": { "w": 420, "h": 440 },
  "layers": [
    { "name": "body", "file": "body.png" },
    { "name": "head", "file": "head.png", "parent": "body" },
    { "name": "ear_l", "file": "ear_l.png", "parent": "head" }
  ],
  "slots": {
    "eye_l": { "open": "art/eye_l_open.png", "closed": "art/eye_l_closed.png" },
    "eye_r": { "open": "art/eye_r_open.png", "closed": "art/eye_r_closed.png" },
    "mouth": { "idle": "art/mouth_idle.png", "open": "art/mouth_open.png" }
  },
  "permissions": ["audio", "scene", "save"]
}
```

- `layers` 可以省略 → 按文件名自动推断（见 §3）。
- `slots` 是可替换图层组：`slot → variant → 文件`。运行时按 `swap` 指令在 variant 之间交叉淡入淡出。
- `tools/scan-pack.mjs` 会根据 `*_open` / `*_closed` / `*_idle` 后缀自动生成 `slots`。
- `permissions` 在用户导入第三方包时展示，v1 只做提示。

## 3. 自动绑骨规则（命名约定）

| 图层名 | 父骨骼 | 枢轴（自动） |
| --- | --- | --- |
| `body` | 根 | 包围盒底边中心 |
| `head` | `body` | 包围盒底边中心（脖子） |
| `ear_l` / `ear_r` | `head` | 包围盒底边中心（耳根） |
| `eye_l` / `eye_r` | `head` | 包围盒中心 |
| `mouth` | `head` | 包围盒顶边中心 |
| `tail_01` → `tail_02` → `tail_03` | 链式 | 包围盒离父枢轴最近的边中点 |
| `paw_fl` / `paw_fr` | `body` | 包围盒顶边中心 |

可选覆盖：在 manifest 里给任意 layer 加 `"pivot": [x, y]`（画布像素坐标）或 `"parent": "..."`。

## 4. 动画：指令序列（不是关键帧）

`clips/idle/*.json` 是一个**指令数组**，人可以写，AI 也可以写：

```json
[
  { "op": "look",   "at": "up",  "dur": 0.6 },
  { "op": "swap",   "slot": "mouth", "to": "open", "dur": 0.12 },
  { "op": "rotate", "bone": "head", "to": -14, "dur": 0.8, "ease": "outBack" },
  { "op": "spring", "bone": "tail_01", "kick": 0.6 },
  { "op": "wait",   "dur": 1.2 },
  { "op": "swap",   "slot": "mouth", "to": "closed", "dur": 0.12 }
]
```

| op | 参数 | 含义 |
| --- | --- | --- |
| `rotate` | `bone`, `to`(度), `dur`, `ease` | 骨骼转到角度 |
| `move` | `bone`, `to:[dx,dy]`, `dur` | 位移偏移（像素，画布坐标） |
| `scale` | `bone`, `to`(倍数), `dur` | 挤压/拉伸 |
| `swap` | `slot`, `to`, `dur` | 切换可替换图层（淡入淡出） |
| `spring` | `bone`, `kick` | 给骨骼一次冲量（弹簧） |
| `look` | `at`: `up`/`down`/`left`/`right`/`cursor`/`front` | 头和眼睛看过去 |
| `wait` | `dur` | 等待 |

`ease`: `linear` `in` `out` `inOut` `outBack` `outElastic`。

`dur` 单位秒。同一骨骼的指令会插队覆盖（后来者优先），带 `priority` 可抢占。

## 5. 内置动作（无需 clip）

即使一个 clip 都不写，猫也有生命感：

- 呼吸（body 缩放 1.5Hz）
- 眨眼（随机 2–6 秒，双帧切换）
- 耳朵微动（弹簧）
- 尾巴摆动（链式相位差）
- 视线跟随光标
- 打字/点击反应

这些是**叠加层**（additive），永远在跑，不占 idle 槽。

## 6. idle 槽位配置

> 状态：调度逻辑已实现（内置 10 槽，见 `src/behavior/pet.ts`），**用户可编辑的配置文件在 M2 提供**，届时落在 `~/Library/Application Support/DeskMeowMeow/idle-slots.json`。

10 个槽的结构：

```json
[
  { "id": 1, "clip": "idle/sit",  "weight": 40, "cooldown": 30, "trigger": { "type": "idle", "after": 20 } },
  { "id": 2, "clip": "idle/yawn", "weight": 10, "cooldown": 120, "trigger": { "type": "idle", "after": 60 } },
  { "id": 3, "clip": "idle/ear_flick", "weight": 8, "overlay": true, "trigger": { "type": "always" } }
]
```

- 空槽 = 空着，不影响运行。
- `weight` 加权随机；`cooldown` 秒；`overlay: true` 表示可叠加播放。
- `trigger.type`: `idle` / `always` / `hover` / `typing` / `interval`（v1 支持前四个），`expr` 留给 v2 的 DSL。
