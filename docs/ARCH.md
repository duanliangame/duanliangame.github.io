# 《断链》代码结构（Claude 统筹 · Codex 一起做）

> 2026-12-06 起，作者把「代码结构」和「美术」两块交给 Claude 统筹（美术见 `docs/ART.md`）。本文件是代码结构的唯一依据：动结构之前先看这里；和这里冲突时以作者的话为准，再回来改本文件。

## 现状（2026-12-06，v5.9）

- 整个游戏在一个 `index.html` 里：12,769 行、1.43 MB（含立绘以外的全部 HTML / CSS / JS）。
- 每个角色的代码分散在多处：烬 `CH_JIN` 出现在 20 个分段里，原七人每人 13–20 段，后来的五人 7–10 段；按角色 ID 分支的写法（`id === 'CH_…'`）有 41 处。
- 对战逻辑和画面混在同一段里：用到 `Math.random` / `Date.now` / `performance.now` 的分段有 23 个，确定性全靠人记住「`simStep` 里只用 `grand()`」。
- 第 1 步已做（本节下面）：拆成 81 个分段文件，产物还是一个 `index.html`。

## 为什么产物必须是单文件

这几样都只认一个 `index.html`，不能拆成多个文件发布：

1. **GitHub Pages** 直接发布仓库根目录，没有构建步骤。
2. **安卓安装包热更新**只下载 `index.html` 一个文件，`document.write` 进去（见 AGENTS.md「安卓安装包热更新」）。
3. **旧网址副本** `lianyingxue37-coder.github.io/yingxuelian/index.html` 和 jsDelivr 兜底源都是单文件。
4. `sw.js` 的离线缓存清单按单文件写。

所以「拆」只发生在源码里：平时改 `src/` 里的小文件，`tools/build.py` 拼回一个 `index.html` 再提交。两边都进仓库，CI 检查一致。

## 源码分段（第 1 步，已完成）

```
src/
  shell.html            标记以外的部分（<head> 里的加载器、<style> / <script> 外壳）
  css/00-base.css … 40-a11y.css        5 段
  html/body.html                         1 段（<body> 里的界面骨架）
  js/010-cfg.js … 750-yan-skin-motion.js 75 段（最长 464 行）
tools/build.py          只用 Python 标准库，不是打包工具，不改代码
.github/workflows/check.yml   PR 和 main 上跑 build.py check
```

`index.html` 里每段用一对注释标记圈起来，标记本身不影响运行：

```
/*@src js/090-fighter.js*/      CSS / JS
…
/*@end*/
<!--@src html/body.html-->      HTML
…
<!--@end-->
```

### 怎么改

| 你改了 | 然后跑 |
|---|---|
| `src/` 里的文件 | `python tools/build.py`（拼出 `index.html`） |
| 直接改了 `index.html` | `python tools/build.py split`（写回 `src/`） |
| 提交前 / CI | `python tools/build.py check`（不一致就报错，并告诉你跑哪条） |

两种改法都行，**提交前两边一致**就行。测试照旧打开 `index.html`，不用改。

### 规则

- **所有 JS 分段在同一个作用域里**（`<script>{ 'use strict'; … }</script>`），彼此直接用对方的变量，没有 `import` / `export`。分段里不要再写 `'use strict'`，也不要包一层函数。
- **顺序就是文件名前面的数字**，和原来在 `index.html` 里的先后一致。`const` / `class` 在定义之前用会报错，所以新代码放在它用到的东西后面。数字留了间隔，新段取中间的数（比如 `095-…` 插在 `090` 和 `100` 之间）。
- **新加一段**：在 `src/shell.html` 合适的位置加一对标记，再建同名文件；只建文件不登记，`build.py` 会报「没有登记」。
- 段路径只能在 `css/`、`html/`、`js/` 下面。
- 只拆源码，**不改任何代码**：第 1 步拆完后 `index.html` 除了 162 行标记以外一字未变。

### 合并冲突

- 两个分支都改了同一段：在 `src/` 里解决冲突，然后 `python tools/build.py` 重新生成 `index.html`（`index.html` 里的冲突不用手动解决，直接被覆盖）。`src/shell.html` 有冲突时先解决它。
- **拆分之前开的分支**（只改了 `index.html`）：先把 main 合进来——标记是单独的行，一般能自动合并——再跑 `python tools/build.py split` 把改动写回 `src/`，最后 `check`。
- 不要两边各自手动合并一遍。

## 往后的步骤（每步一个 PR，不改玩法，全套测试 + 截图对照）

### 第 2 步：按领域分目录 + 确定性检查

```
src/js/sim/       对战逻辑：CFG、角色表、Fighter、判定、连段 / 掉落 / 破链、外援、AI、回合、simStep
src/js/render/    画面：场景、角色、特效、HUD、粒子、镜头
src/js/ui/        界面：页面、设置、触屏、标题页、剧情、商城界面
src/js/net/       账户、战绩、房间、帧同步、好友、邮箱、支付
src/js/content/   纯数据：招式表、技能表、文案、图标、剧情脚本
```

- 只搬代码、不改逻辑：先把现在混在一起的段（比如技能段里既有技能实体又有画法）按函数拆开，再归到目录里。
- **确定性检查进 CI**：`sim/` 下出现 `Math.random`、`Date.now`、`performance.now`、`rand(` 就报错；画面要的随机数只能在 `render/` 里取。这样「`simStep` 里只用 `grand()`」由机器检查，不靠记。
- 验收：`test_v40` / `test_run` / 各角色测试里的确定性检查（同输入两遍哈希一致）、五组角色联机测试全部通过。

### 第 3 步：一个角色一个文件

- 现在加一个角色要改 7–20 处（招式表、技能表 `KIT`、兵器 `WP` / `WP_MOVES`、技能画法 `SK*` / `NJ_*`、专属键、AI、图标……）。改成 `src/js/content/chars/CH_JIN.js` 这样一个文件交出一个角色的全部数据和画法，由各张表在加载时登记进去。
- 41 处 `id === 'CH_…'` 分支逐步换成角色文件里的钩子（沿用已有的 `v4Tick` / `v4OnHit` / `v4DmgMul` 这类钩子的写法），判定顺序不变。
- 验收同上，另外每个角色单独跑一局人机，录哈希对照。

### 第 4 步：画法接口

- 把「怎么画一个角色」收成一个接口：对战逻辑只给一份只读的姿势快照（骨架关节、朝向、状态），画法有几种实现——默认的程序画法、立绘、**纸偶**（`docs/ART.md` 的部件规范）、以后的 **3D**（`dev/proto3d.html` 原型共用同一套关节）。
- 换画法不碰 `sim/`，联机不受影响。

## 硬性规则（和 AGENTS.md 一致，这里只列和结构有关的）

1. 产物保持单文件 `index.html`；不引入 npm / 打包工具；`tools/build.py` 只用 Python 标准库。
2. 对战逻辑只用 `grand()` / `G.rng`；画面随机数用 `rand()`。
3. `window.DUANLIAN` 的现有字段不删（测试靠它）。
4. 结构调整和玩法改动不放在同一个 PR 里。

## 分工

| 谁 | 做什么 |
|---|---|
| Claude | 定结构和规则（本文件）；拆分、搬代码、CI 检查；审 Codex 的改动是否守结构 |
| Codex | 在现有结构里改代码（按本文件放到对的段 / 目录）；美术素材放在 `shop/` 下（见 `docs/ART.md`），不直接塞进 `index.html`，除非任务里写了 |
| 作者 | 拍板；玩法和画面照常改，改 `index.html` 或 `src/` 都行，提交前跑一下 `python tools/build.py check` |

## 改动记录
- 2026-12-06：v1。第 1 步完成（81 段、`build.py`、CI）；定第 2–4 步。
