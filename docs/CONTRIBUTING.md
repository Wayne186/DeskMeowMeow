# 参与开发

## 跑起来

```bash
npm install
npm run dev            # http://localhost:4400
npm run build          # tsc 类型检查 + vite 构建
```

要求 Node 18+。当前只有前端运行时，Tauri 桌面壳在 M1 收尾阶段接入。

## 目录职责

| 目录 | 放什么 | **不要**放什么 |
| --- | --- | --- |
| `src/pack/` | 内容包类型、加载、校验 | 具体某只猫的逻辑 |
| `src/rig/` | 自动绑骨规则、弹簧、缓动 | 绘制代码 |
| `src/render/` | 分层矩阵渲染、slot 淡入 | 行为决策 |
| `src/behavior/` | 姿态、指令播放器、idle 调度 | DOM / 平台 API |
| `src/input/` | 平台输入适配器 | 业务逻辑 |
| `packs/<id>/` | 一只猫的全部素材与动作 | 代码 |
| `tools/` | 生成素材、扫描内容包 | 运行时依赖 |

## 加一只自己的猫

1. **导出分层 PNG**：所有图层**画布尺寸完全一致**，位置就在画布上摆好（PSD 导出的形态）。
2. **按约定命名**（详见 [PACK-SPEC.md](./PACK-SPEC.md)）：

   ```
   body  head  ear_l  ear_r
   eye_l_open  eye_l_closed  eye_r_open  eye_r_closed
   mouth_idle  mouth_open
   tail_01  tail_02  tail_03
   paw_fl  paw_fr
   shadow（可选，静态层）
   ```

   `xxx_open` / `xxx_closed` / `xxx_idle` 会自动归并成同一个 slot。

3. **生成 manifest**：

   ```bash
   node tools/scan-pack.mjs packs/<你的猫>
   ```

   然后手动补 `name`、`author` 和真实的 `canvas` 尺寸。

4. **写 idle 动作**（可选）：在 `packs/<你的猫>/clips/idle/` 下放 JSON 指令序列，格式见规范 §4。一个都不写也能跑，内置动作会兜底。

5. **验证**：`npm run dev` → 打开 `?skeleton=1` 看骨骼是否正确、`?selftest=1` 看 idle 是否触发。

### 素材注意事项

- 耳朵、尾巴、爪子的**接缝处要多留 8–12px 重叠**，否则旋转时会出现缝隙。
- 透明通道要干净（不要半透明白边），自动绑骨靠 alpha 包围盒算枢轴。
- 阴影单独一层，标 `static: true`，不参与骨骼动画。

## 写一个 idle 动作

```json
[
  { "op": "look",   "at": "up",  "dur": 0.6 },
  { "op": "swap",   "slot": "mouth", "to": "open", "dur": 0.12 },
  { "op": "rotate", "bone": "head", "to": -14, "dur": 0.8, "ease": "outBack" },
  { "op": "spring", "bone": "tail_01", "kick": 0.6 },
  { "op": "wait",   "dur": 1.2 },
  { "op": "swap",   "slot": "mouth", "to": "idle", "dur": 0.12 }
]
```

- `dur` 单位是秒；`ease` 可选 `linear` / `in` / `out` / `inOut` / `outBack` / `outElastic`。
- `spring` 是瞬时冲量，不占时间轴。
- 动作结束后 0.35 秒内会淡出回基础姿态。

## 代码约定

- TypeScript `strict`，不用 `any` 兜底；新增依赖要先讨论（当前运行时依赖为零）。
- 不用框架，不引入状态管理库。
- 注释解释**为什么**，不解释"这行在做什么"。
- 提交前必须 `npm run build` 通过（含类型检查）。

## 验证清单

| 场景 | 命令 / 参数 |
| --- | --- |
| 类型检查 + 构建 | `npm run build` |
| 自动绑骨是否正确 | `?skeleton=1` |
| idle 调度是否触发 | `?selftest=1` |
| 某个动作的姿态 | `?clip=idle/yawn&at=0.85` |
| 视线跟随 | `?cursor=0.2,0.3` |

改渲染或骨架相关代码时，附一张截图或自测日志到 PR 里。

## 提交规范

Conventional Commits，英文：

```
feat(rig): infer tail chain pivots from alpha bounds
fix(render): use translateSelf so layer offsets apply
docs(architecture): record why Rive was dropped
chore(tools): add pack scanner
```

范围常用：`pack` `rig` `render` `behavior` `input` `tools` `docs`。

## 分支与 PR

- `main` 保持可运行。
- 功能分支 `feat/<short-name>`，PR 描述里写：改了什么 / 为什么 / 验证方式。
- 不提交 `node_modules/`、`dist/`、`shots/`。

## 已知坑

- **DOMMatrix**：`translate()` / `scale()` / `rotate()` 返回**新矩阵**，必须用 `translateSelf()` / `scaleSelf()` / `rotateSelf()` 才会原地生效。M1 踩过，整只猫画到画布角落就是这个原因。
- **Canvas 尺寸**：`resize()` 必须在布局稳定后跑（用 `ResizeObserver`），否则拿到的是 CSS 生效前的尺寸。
- **叠加层**：主层与叠加层共用覆盖通道，同骨骼同时驱动是覆盖不是相加，改动作时注意。
