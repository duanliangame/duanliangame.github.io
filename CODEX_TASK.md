# CODEX_TASK.md — 纸偶部件试点：烬（CH_JIN）

> 派活：Claude（2026-12-06；作者把代码结构和美术交给 Claude 统筹，由 Claude 指导 Codex）。
> **状态：已验收（2026-12-06）。** Codex 交付提交 `024fa1a`；Claude 用 `dev/rig_preview.html` / `dev/rig_shots.py` 看了十二个姿势，没有露缝、比例和立绘一致。验收时补了飘带挂点 `anchor`（规格升到 v1.1，见 docs/ART.md 改动记录）。已合进集成分支 `transform`（不上正式服）。下一批（其余十一人）等烬接进对战、作者看过再排。
> 上一轮任务「后端优化 v2」已在 v1.2 合并，原文见这个文件的 git 历史（`git log -p -- CODEX_TASK.md`）。

先读：`AGENTS.md`（硬性规则、分工）、`docs/ART.md`（美术方向；其中 **「纸偶部件规范 v1」就是这次的规格**）。

## 要做什么

把烬的立绘拆成**纸偶部件**：一张张单独的身体部件图，由游戏挂在现有骨架上用程序驱动，取代对战里现在的 6 帧切图。走、跑、急停、转身、出招都由骨架带动，不用再画姿势帧。

这次只做烬一个人，先把规范跑通；验收通过后再排其余十一人。

## 参考

- 烬的立绘数据在 `shop/portrait-edition.html` 的 `<script type="application/json" id="portraitAssets">` 里，都是 base64 WebP：
  - `CH_JIN.portrait`：立绘；
  - `CH_JIN.sheet` 加 `frames`：6 帧姿势，`standHeight` 254；
  - 还有 `motion` 和 `between` 两组。
- 造型、服装、发型以这些图为准，**画风往 `docs/ART.md` 收**：
  - 墨线外轮廓，色 `#141110`，不用纯黑；
  - 两阶平涂，不渐变；
  - 主色 `#e8432b` 只放在头巾、腰带、拳套火光这类小面积上；
  - 衣料用暗色 `#8f2414` 或去饱和的主色（饱和度 ≤ 60%）。
- 兵器是**朱炎拳套**（`index.html` 的兵器表 `WP.CH_JIN`），游戏里从肘画到手，两只手都有。所以烬**没有单独的 `weapon.png`**：拳套画在前臂和手上（`armF_low` / `handF` / `armB_low` / `handB`）。

## 交付：`shop/rig/CH_JIN/`

### 部件

部件 PNG 共 16 张（`skirt` 可选，没有下摆就不交）：

- 头身：`head`、`torso`、`skirt`
- 前臂：`armF_up`、`armF_low`、`handF`
- 后臂：`armB_up`、`armB_low`、`handB`
- 前腿：`legF_up`、`legF_low`、`footF`
- 后腿：`legB_up`、`legB_low`、`footB`
- 飘带：`ribbon`，可选，例如头巾的带子

### 比例和画法

- **1 骨架单位 = 3 像素**。关节到关节的长度：

| 部件 | 骨架单位 | 像素 |
|---|---|---|
| 躯干（髋 → 颈） | 56 | 168 |
| 大腿、小腿 | 44 | 132 |
| 上臂 | 32 | 96 |
| 前臂 | 30 | 90 |
| 头心在颈上方 | 18 | 54 |
| 头半径 | 15 | 45 |

- 整个人站直约 530 像素高。外轮廓线约 6 像素（身高的 1/90），内部结构线约 3 像素。
- **方向**：
  - 肢体竖着画，关节在上、末端在下；
  - 躯干髋在下、颈在上；
  - 角色朝右。
- **接缝**：关节画圆头，两端各多出约 1/4 段长的重叠；转到 150 度也不露缝。
- **后侧**（`*B_*`）整体压暗一阶。
- 背景透明，裁掉空白边，不带阴影。所有部件加起来 **≤ 500 KB**。

### `rig.json`

格式照 `docs/ART.md`。每个部件写：

- `pivot`：挂点，像素坐标；
- `tip`：下一个关节，像素坐标。

具体规则：

- `torso`：`pivot` 是髋，`tip` 是颈。
- `head`：`pivot` 是颈，`tip` 是头心。
- 手、脚：`pivot` 是腕或踝，`tip` 写指尖或脚尖方向。

另外：

- 加一个 `"unit": 3`。
- 加一个 `"source"` 字段，写这次参考了哪几帧。

### `assembled.png`

按 `rig.json` 把部件拼成竖直站姿：所有肢体竖直向下，前后两侧错开一点。这张给你自己查接缝和比例，不进游戏，≤ 200 KB。

## 不要做

- 不改 `index.html`、`src/`、`tools/`。接进游戏是 Claude 的事：预览页 `dev/rig_preview.html`、图集、对战画法都由 Claude 来做。
- 不改 `shop/portrait-edition.html` 和 `PORTRAIT_REV`。
- 生成用的脚本如果要留，放 `dev/rig/` 并写清依赖；不要加进发布路径。
- 不提交任何密钥或本机凭据。

## 分支与交接

- **下一批起**：从最新 `origin/transform` 开分支，PR 的目标分支选 `transform`，不要选 main（转型的东西先不上正式服，见 AGENTS.md「转型集成分支」）。
- （这一批）从最新 `origin/main` 开分支 `codex/rig-jin`。如果 main 里还没有 `docs/ART.md`，就从 `origin/claude/arch-art` 开。
- 在 PR 描述里交接给 Claude，写清楚：
  - 分支和提交号；
  - 文件清单和每个文件的大小；
  - `assembled.png`；
  - 参考了哪几帧；
  - 还没解决的问题。
- 推不上去时，留着本地提交，把同样的交接写在最后的回复里。

## 验收（Claude 做）

用 `dev/rig_preview.html` 把部件套在骨架上，播这几种动作：

- 站立、走、跑、急停；
- 转身跑、出拳、重击；
- 受击、倒地、起身；
- 奥义起手、胜利。

十二个关键姿势的截图里看不到缝、比例和立绘一致，才算过。

没过的话，Claude 在 PR 里写明是哪个部件、哪个姿势、要怎么改。
