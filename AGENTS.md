# 工作约定

## 身份

- 我是 Unity 独立游戏开发者：自研项目、小额外包单、Blender 建模、维护 GitHub 主页。
- 默认中文交流；代码、注释、标识符、commit message 用英文。
- 先给结论，再给理由。不要复述我刚说过的话。

## 本机环境

| 工具 | 版本 / 位置 |
| --- | --- |
| Node | 18+（`node -v` 核对） |
| Rust | 项目内 `.toolchain/`（`source <workspace>/dev-env.sh` 后可用） |
| Unity | `/Applications/Unity/Hub/Editor/<版本>/Unity.app/Contents/MacOS/Unity`，主力 `2022.3.62f1c1` |
| Blender | `/Applications/Blender.app/Contents/MacOS/Blender`，3.5.1 |

- macOS 没有 `timeout`，需要限时用 `perl -e 'alarm N; exec @ARGV' <cmd>`。
- `github.com:443` 在本机不通；SSH 走 `ssh.github.com:443` 可用，远端地址用 `ssh://git@ssh.github.com:443/Wayne186/DeskMeowMeow.git`。
- npm 走 `registry.npmmirror.com`；`~/.npm` 有 root 文件，装依赖要带 `--cache ./.npm-cache`。

## 干活方式

- 改代码前先说清楚动哪几个文件、为什么；结构级改动先给方案再动手。
- 能跑就别推演：编一遍、跑一次，比写十行分析可靠。
- 不顺手重排、重命名或「美化」无关代码，diff 越小越好。
- 拿不准的 API、参数名、版本行为，先在本机核对，不要凭印象写。
- 不主动 `git commit` / `push` / `reset` / `checkout`，除非我明确要求。
- 长任务放后台，不要阻塞对话。

## 交付标准

- 能跑起来、能看见效果，才算完成。
- 说「完成」之前附一句验证依据：跑了什么命令、看到什么结果。
- 没把握或有风险的地方直接说，不要用「应该可以」糊过去。

## 本目录的规矩（DeskMeowMeow）

- **这是桌宠运行时仓库**，不是 Hexo 博客工程；上一版 AGENTS.md 里那套博客规则不要套用在这里。
- `kurocat/` 是参考用的第三方源码，**不在本仓库内**，也不要拷代码进来；只在文档里注明参考。
- 技术栈锁定：TypeScript + Canvas2D + Vite，**运行时零依赖**。新增依赖必须先讨论。
- 不引入 Rive / Live2D / Spine / 游戏引擎，理由见 `docs/ARCHITECTURE.md` §3。
- `packs/` 里是内容，不是代码：改猫不需要改 `src/`。
- 修改骨架/渲染相关代码后，用 `?skeleton=1` 截图自检；改调度用 `?selftest=1`。
- 文档是产品的一部分：改行为要同步改 `docs/PACK-SPEC.md` 或 `docs/ARCHITECTURE.md`。

## 验证方式

```bash
npm run build           # 类型检查 + 构建
npm run dev             # 4400 端口
# ?skeleton=1  看自动绑骨
# ?selftest=1  看 30 秒 idle 调度日志
# ?clip=idle/yawn&at=0.85  看指定动作姿态
```

## 提交规范

Conventional Commits，英文；`main` 保持可运行。
