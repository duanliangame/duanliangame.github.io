# AGENTS.md — 《断链》项目说明（给 Codex / 其他编码代理）

一个单文件的 HTML5 Canvas 1v1 格斗游戏：无限连段、「破链」、按阶段「掉落」结算伤害。
网页版走 GitHub Pages，安卓安装包由 GitHub Actions 用 Capacitor 打包，账户和联机用 Supabase。

- 网页：https://duanliangame.github.io/
- 安装包：https://github.com/duanliangame/duanliangame.github.io/releases/latest/download/duanlian.apk
- 后端设计、部署和流量估算见 **docs/BACKEND.md**；代码结构见 **docs/ARCH.md**，美术方向见 **docs/ART.md**。
- 当前交给 Codex 的任务在 **CODEX_TASK.md**（纸偶部件试点：烬）。

## 网址搬家（v4.8）

- 仓库在 GitHub 组织 `duanliangame` 下，名字是 `duanliangame.github.io`，网页就是 https://duanliangame.github.io/（组织站点，放在根路径）。以前是 `lianyingxue37-coder/yingxuelian`（网址 `lianyingxue37-coder.github.io/yingxuelian/`），GitHub 会把旧仓库地址（代码、Releases、API）转到新仓库。
- GitHub Pages **不会**转旧网址：作者账号下另有用户站点仓库 `lianyingxue37-coder/lianyingxue37-coder.github.io`，只放 `dev/old-url/404.html`（改名为 404.html）。旧网址 `/yingxuelian/…` 打开这一页，跳到新网址的同一路径；打开游戏时顺便把旧网址的本机存档（`duanlian.*`、`dl-ann-seen` 等，不含 `duanlian.auth`）放在 `#dl-import=` 里带过去，`index.html` 开头的小脚本只补新网址上还没有的项，然后清掉地址栏里的这段。
- 网页的本机存档按网址（域名）分开存，换网址就看不到了，所以才要搬；安装包的网址是 `https://localhost`，不受影响。热更新源 `HOT_SRC` 先查新网址，最后保留旧仓库名的 jsDelivr 兜底。
- 旧网址那个仓库里还放了一份游戏副本 `yingxuelian/index.html`（开头多一段跳转）：jsDelivr 不认改名后的旧仓库，还没更新的旧安装包就从这里热更新一次，之后改从新网址更新。**那个仓库别删**。
- 测试：`python3 dev/test_url_move.py`（不联网：两个网址都用本地文件模拟）。

## 仓库结构

| 文件 | 作用 |
|---|---|
| `index.html` | **整个游戏的发布产物**（约 12,800 行，HTML + CSS + JS 都在里面；Pages、安装包热更新、旧网址副本都只认这一个文件） |
| `src/` / `tools/build.py` | 源码分段（v5.9 起）：`src/js/010-cfg.js … 750-yan-skin-motion.js` 78 段、`src/css/` 6 段、`src/html/body.html`、外壳 `src/shell.html`；`python tools/build.py` 拼回 `index.html`，`split` 反向写回，`check` 查两边一致（只用 Python 标准库）。见 docs/ARCH.md |
| `docs/ARCH.md` / `docs/ART.md` | 代码结构 / 美术方向（2026-12-06 起 Claude 统筹）：分段规则、合并冲突怎么办、往后的步骤；颜色表、线面、剪影、纸偶部件规范 |
| `.github/workflows/check.yml` | PR 和 main 上跑 `python3 tools/build.py check`：`src/` 和 `index.html` 不一致就变红 |
| `sw.js` / `manifest.webmanifest` / `icon-*.png` | PWA |
| `download.html` | 安装包下载页（二维码） |
| `supabase_setup.sql` | 完整建库 / 升级脚本（可重复运行）：资料、战绩、服务器结算与 Elo、匹配、限流、私有对局频道、好友、服务器房间与邀请。按时间戳拼接 `supabase/migrations/` 下的迁移，增量 SQL 和完整脚本保持一致 |
| `docs/BACKEND.md` | 后端说明：表与权限、结算规则、重连、流量估算、已知限制 |
| `admin/index.html` / `docs/GM.md` | 管理后台（GM，v3.8）：玩家、物品、成就、封号、公告、操作日志；数据库函数 `gm_*`，见 `supabase/migrations/20261128000000_gm_console.sql` |
| `dev/test_gm.py` / `dev/test_gm.sql` / `dev/mock-gm.js` | 管理后台：界面流程（假后端）+ 游戏标题页公告 / 数据库权限与操作断言（回滚） |
| `.github/workflows/android.yml` | push 到 main 后自动打 APK 并发布到 Releases（版本号取自 `<div class="ver">vX.Y`） |
| `dev/mock-supabase.js` | 本地测试用的假 supabase-js（BroadcastChannel 模拟 Realtime，可调延迟、抖动、丢包） |
| `dev/test_shop.py` / `dev/test_shop.sql` / `dev/test_coins.sql` | 商城：界面流程（假 Supabase）/ 数据库断言（回滚） |
| `supabase/functions/shop/index.ts` | 商城 Edge Function：一人付断链币（余额 / 充值入口 / 扣币解锁），以及 v3.4 的爱发电路由（客户端已不用） |
| `dev/test_online.py` | Playwright：两个页面注册、进大厅、开房间、打完一整局，检查两边是否同步（含直连 / 中转、输入延迟统计） |
| `dev/test_friends.py` | Playwright：加好友 → 同意 → 邀请切磋 → 打一局（不计战绩）→ 加入好友房间 → 删除好友 |
| `dev/test_accounts_rooms.py` | Playwright：登录、邮箱验证、改密与找回、私有房间和邀请 |
| `dev/test_world_event.py` / `docs/WORLD.md` | 标题页 · 世界观 · 裂链之夜（v3.9）：界面流程测试（不联网）/ 世界观与活动设计说明 |
| `dev/test_v40.py` / `supabase/migrations/20261129000000_game_config.sql` | v4.0：手感、闪避、新角色、大决斗场、确定性、后台配置与前后端字段对齐、手机横屏（不联网）/ 游戏配置表 `game_config` + `gm_config_save` / `gm_config_list`，联机与人机战绩放开新角色 |
| `docs/MAJOR.md` | **大版本（X.0）提纲**：每个整数版本必须做的六件事、至少两名新角色、往前推的账本、自检清单、每次学到的（v7.0 起，每次大版本先读它、做完再改它） |
| `dev/test_v70.py` / `supabase/migrations/20261210000000_v70_protocol_fu_zhuan.sql` | v7.0：缚、篆、雷带电、确定性、规则表、琉璃浮层 / 协议范围放宽到 60 + 新角色白名单 |
| `dev/test_backend.sql` | 数据库断言（在测试项目或本地 Postgres 跑，结束时回滚）：权限、双边结算、争议、过期、Elo、匹配、限流、好友、切磋不计分 |

## index.html 分区（按出现顺序，搜索注释标题即可定位）

v5.9 起每个分区也是 `src/` 里的一个文件（文件名前面的数字就是先后顺序），`index.html` 里用 `/*@src js/090-fighter.js*/ … /*@end*/` 这样的注释标出每一段。


- `一、全局参数 CFG` … `七、设置项 SET`：全部数值、角色招式表（`CHARS` / `MV()` / `COMMON`）、场景、图标、按键、设置
- `输入` / `音效` / `姿势与骨架`（`POSES`、`skel`、`toWorld`）
- `角色实体`（`class Fighter`：`update` / `neutral` / `startMove` / `updMove`）
- `判定`（`hitRect` / `hurtRect` / `resolveHits`）、`核心：连段 / 暂存 / 掉落 / 破链`
- `外援 AS`、`AI`、`特效`、`回合流程`、`主循环`（`step` → `simStep`，`clampAll`）
- 绘制：场景、`角色专属技能表现 SK`、`技能化：每人三个技能`（`KIT` 技能表、冷却、技能实体 `G.ents` 里 `id: 'SK'`）、角色、粒子、HUD
- `忍术化（v1.3）`：结印（`wpose: 'sealW'`）、术名（`jn`）、各技能的画法 `NJ_DRAW` / `NJ_FRONT`、奥义演出 `G.cine`（`njUltStart` / `njCineTick` / `NJ_ULT`）、替身术 `njSubstitute`
- `兵器化（v1.4）`：每人一件兵器（`WP`）、轻击三段和重击的招式表 `WP_MOVES`（`L → L2 → L3`，靠 `move.next` 串起来）、兵器画法 `wpJian` / `wpHammer` / `wpSpear` 等、出招特效 `WP_FX`、命中追加 `WP_HIT`、兵器音效 `WP_SFX`
- 界面与事件、全屏、虚拟摇杆
- **`账户 · 战绩 · 成就 · 联机（Supabase）`**：`SUPA` / `ACC` / `REC` / `ACH` / `NET` / `ROOM` / `LS`
  - 战绩：本机记录 + 服务器结算（`onlineResult` → `submit_online_result`，待提交的报告存本机重试）
  - `房间`（数据库房号、席位和邀请，私有 Presence，`room_start` 开局）、`帧同步（lockstep）`（私有频道、批量发包、输入日志与 20 秒重连）、匹配（`mm_*`）、排行榜、`好友`（`friendships`、`fr*`、好友切磋 `ROOM.spar` → 开局参数 `setup.spar`，服务器返回 `unrated`）
- **`世界观 · 裂链之夜（活动）· 标题页（v3.9）`**：`WORLD`（世界观文案）、`EVT_NODES` / `GOALS` / `DAILY_GOALS` / `THEMES`（活动）、`EVT`（本机进度）、标题页 `buildTitle` / `titleChain` / `crackAt` / `titleWatch`、`buildWorld`、`buildEvent`、`evStart` / `evAfterMatch`
- **`v4.0 新角色 · 决斗场 · 后台配置（RULES）· 手感 HUD`**（紧跟兵器化之后）：`NEW_DEFS`、机制钩子 `v4Tick` / `v4OnHit` / `v4DmgMul`、傀儡 `pupStep` / `pupResolve` / `pupStrike`、`ARENAS` / `applyArena` / `arenaTick` / `pillarPush`、`RULE_*` / `applyRules` / `CONF` / `confLoad`、`v4HUD`、`aiV4`；机动档位 `MOB` 在角色表后面
- 最后是 `window.DUANLIAN = {...}`（调试 / 测试接口，**不要删**）

## 硬性规则

1. **产物保持单文件**：发布的仍是一个 `index.html`（Pages 直接发布仓库根目录，安装包热更新、旧网址副本都只认它），不要引入 npm / 打包工具。源码可以改 `src/` 再跑 `python tools/build.py` 拼回，也可以直接改 `index.html` 再跑 `python tools/build.py split`；**提交前 `python tools/build.py check` 必须通过**（CI 也查）。合并冲突在 `src/` 里解决后重新 build，详见 docs/ARCH.md。
2. **确定性**：`simStep` 里调用到的一切（对战逻辑）只能用 `grand()` / `G.rng` 取随机数；`rand()` / `Math.random()` 只能用于画面（粒子、震屏）。对战逻辑里不要读 `Date.now()` / `performance.now()`。联机是 lockstep，双方各自模拟，`lsHashOf()` 每 60 帧对一次 x / y / z / hp / 护架 / 破链 / 胜场 / 状态 / 连段。
3. **离线必须能玩**：`SUPA.URL` 为空时 `ACC.state === 'off'`，账户和联机显示「未开通」，其它模式完全不受影响。
4. **不要提交任何密钥**：客户端只用 anon / publishable key。`service_role`、数据库密码、签名证书一律不进仓库（用 Supabase 后台或 GitHub Secrets）。
5. 保留 `window.DUANLIAN` 现有字段（测试依赖它）。
   奥义演出 `G.cine` 期间 `simStep` 只推进演出帧（双方同一帧开始、同样长度）；改演出长度或替身落点时，两边必须仍然一致。
   通用的跳跃和空中追击已移除（只有隼能跳，协议 22，见下文）；防御只有磐的「举盾」（协议 21）。闪避依赖侧闪和后撤步（`evade()` 的统计仍记在 `stats.parries`）。被连时没有锁定，只有受击硬直，见「角力系统」。受击飞起和倒地保留，角色落地后恢复操作。联机输入的位 4（原跳跃）从协议 20 起是闪避键 `ev`，位 5（原防御）从协议 21 起是专属键 `sig`。
6. 界面文字用中文，语气和现有文案一致；手机横屏（844×390）也要能用。
7. 版本号在 `<div class="ver">v…` 里，改动发布时顺手加一位；安卓打包会自动按它打 tag。**`<head>` 开头的 `<meta name="dl-ver">` 必须同步改**（安装包热更新靠它比较版本，不一致时控制台报错、测试会失败）。v4.5 起每次发版还要在 `PATCH_NOTES` 最前面加一条这次的更新要点（`v` 要和版本号一致），老玩家更新后会在标题页看到。
8. **在分支上验证并通过 PR 发布，不要直接推 main**。以最新主线为基线，避免覆盖作者同时进行的玩法和画面改动。通过验收后直接发布正式版，作者指定保留草稿时再停在草稿。
9. 联机战绩只能由数据库认定：客户端不写 `profiles.stats / achievements / rating`，也不直接插 `matches`（权限已收紧）。

## 分工（2026-12-06 起）

作者把**代码结构**和**美术**两块交给 Claude 统筹，Claude 可以给 Codex 派活、验收 Codex 的改动。以前「立绘 / 角色美术归 Codex、Claude 不改」的约定到此为止。

| 谁 | 做什么 |
|---|---|
| Claude | 代码结构（docs/ARCH.md：分段、往后的拆分步骤、CI 检查）；美术方向（docs/ART.md）；对战画面、特效、界面的程序画法；纸偶接入、预览和验收；写 CODEX_TASK.md 派活并验收 |
| Codex | 做 CODEX_TASK.md 里的当前任务；按 docs/ART.md 出图（立绘、纸偶部件、剪影稿、过场图），放在 `shop/` 下；改代码时按 docs/ARCH.md 放到对的分段；每批在 PR 描述里交接给 Claude |
| 作者 | 拍板方向；发布、合并、正式库迁移都要作者点头；玩法和画面照常改（改 `index.html` 或 `src/` 都行，提交前跑 `check`） |

冲突时以作者的话为准，再回来改这一节和两份文档。

## 设计理念：按 apple-design skill（作者要求，所有代理都适用）

做界面、视觉、交互、动效、界面文案时，部分设计理念按 apple-design skill 来：https://github.com/dickwu/apple-design-skill （MIT，基于苹果《人机界面指南》）。Claude 已装在作者电脑的 `~/.claude/skills/apple-design`；Codex 可以 `npx skills add dickwu/apple-design-skill -a codex`，或直接读仓库里的 `SKILL.md`，按需打开 `references/hig/*.md`。

- **本文件和作者的话优先**：和上面的硬性规则、各节说明冲突时按本项目来。美术方向以 docs/ART.md 为准（分工见下一节）。
- **《断链》是网页游戏**：只用原则和基础部分（无障碍、颜色、字体、布局、文案、动效），不硬套 iOS / macOS 的控件惯例（标签栏、菜单栏、系统设置窗口等）。
- **八条原则当第一道检查**：目的、自主、负责、熟悉、灵活、简洁、手艺、愉悦（愉悦不等于装饰）。
- **无障碍是硬指标**（不达标算严重问题）：文字对比度 ≥ 4.5:1（18pt 以上或粗体 ≥ 3:1）；手机横屏（844×390）上正文尽量 ≥ 11pt、可点区域不小于 28×28（默认 44×44）；不只靠颜色传达信息（比如血条、冷却、阵营还要有形状 / 文字区别）；动画可关、不是唯一的信息来源——设置「界面过渡」可选「关」，系统「减少动画」时只淡入淡出（v5.1 已做，新界面照这个来）。
- **手艺**：每个界面只把力气花在一个标志性元素上，其余收敛；不要套生成式界面常见的模板感；改完问一句「能删掉哪一件」。
- **文案**：按钮写清会发生什么，同一个动作全程同名；报错说清哪里错了、怎么改；空状态引导下一步。和现有中文语气一致（硬性规则 6）。
- 说数字不说形容词（「#AAAAAA 在 #FFFFFF 上 2.3:1」）；引用指引要先打开对应的页，引不到就说明是自己的判断。
- 不要运行该 skill 里的 `scripts/pull-hig.mjs`。

## 联机网络（v1.8）

- **直连优先**：开局后房主通过游戏频道的 `rtc` 广播（`{k: offer|answer|ice, n, d}`）发起 WebRTC，DataChannel `in` 设为无序、不重传（`ordered:false, maxRetransmits:0`），每 33ms 发一次完整输入包。STUN 在 `RTC_ICE`，没有 TURN；对称 NAT 打不通时最多重试 4 次（`rtcTick`），之后只走 Supabase。
- **服务器中转降频**：对方最近 1.2 秒内收到过直连（包里 `k:1`），中转只每 500ms 发一次兜底；否则恢复 15 次/秒。免费版 Supabase 每秒 100 条消息（一次广播算发送 1 条 + 每个接收者 1 条），v1.7 每局约 60 条/秒，两局同时打就会超限断线；直连后每局约 5–10 条/秒。
- **自适应输入延迟**：输入按帧号打标签，双方各自改 `LS.D` 不会影响确定性。每 500ms 上报余量 `s`（这段时间里「已收到对方的最新帧 − 当前帧」的最小值，等过包记 −1）和序号 `sn`、自己的延迟 `d`。对方余量 < 1 就加延迟（等过包 +2，否则 +1，最高 20）；连续两次 ≥ 4 就按余量降（最低 `LS_D_MIN` = 2）。开局 90 帧内不调整。两边节奏不齐时，跑在前面的一方每 100ms 让出一帧（`syncDebt`）。
- **包字段**（全部向下兼容，协议仍为 15）：`f a b h done quit` 同 v1.7；新增 `s sn d`（余量）、`k`（直连在用）、`t / e`（测 RTT：`e = [对方的 t, 收到后过了多久]`）。v1.7 客户端会忽略这些字段，双方照常走中转，延迟保持开局值。
- 开局延迟用房间 RTT 的中位数 × 1.3（v1.7 用最大值），之后由自适应调整。对局里屏幕下方显示「直连 / 服务器中转 · RTT · 输入延迟」。
- 发出的每个输入都要先写进日志（`lsJournalSave()`），直连和中转都一样，否则刷新重连会对不上。
- 测试：`RTC=off python3 dev/test_online.py …` 模拟打不通直连；默认时直连延迟取中转的一半（`__RTC_LAT / __RTC_JIT / __RTC_DROP`）。结果里的 `direct dc_sent delay_range stall_ms hitch_ms` 用来对比效果。

## 角力系统（v3.0，取代 v2.0 的破绽断链）

v3.0 把底层从“轮流挨打”改成实时攻防，三处一起改：

- **受击硬直代替锁定**：被打中进入 `ST_CHAINED`，但只有 `d.stun` 帧硬直（`(CFG.HS_BASE + m.hitstop) × 角色 chainWin × 装备 / 燃链 × 重复 0.75 × max(HS_FLOOR, 1 − HS_DECAY × (连击数 − 1))`）。硬直归零就 `endChain(a, 'recover')`，守方马上回到 `ST_IDLE`，可以闪避或反打（硬直中按的键会进缓冲）。原来的连段窗口 `c.win / c.maxWin` 已删除。连击越多硬直越短，所以没有无限连（轻击循环约 20 击到头，慢招更早接不上）。
- **拆招代替破链**：被连时按破链键调用 `tryBreak`。`chaiLive(a)` 为真（攻方招式或技能施放在出手前 `CHAI_WIN` 帧到命中前，还没打中）才算拆中 → `doBreak`：震开攻方、暂存作废、势 +`TUG_CHAI`，消耗 `chaiCost`（= 破链消耗 × `CHAI_COST`）。拆空扣 `CHAI_MISS_COST`，`CHAI_MISS_LOCK` 帧内不能再拆（`d.chaiLock`）。被挣脱（recover / repeat / drop / time）时暂存照常结算，只有拆招让暂存作废。
- **整局的势 `G.tug` 代替单次连段势条**：正数偏 1P、负数偏 2P，范围 ±`TUG_MAX()`（= 终焉门槛 300）。`chainHit` 里把这一击新增的 `c.mom` 通过 `tugPush` 推上去；闪避 +`TUG_EVADE`，拆招 +`TUG_CHAI`。没人连段时每帧回中 `TUG_DECAY`。阶段 `tugLv(f)` 按自己那边的势算（压制 60 / 崩势 130 / 坠落 210），连段起手时 `c.lv` 从当前阶段开始，连段中每升一级结算一次暂存（掉落）。推到头 → `enterZY`：`f.zyT = ZY_TIME`（8 秒）终焉状态，伤害 ×1.4、奥义 ×1.8，期间势条锁死，结束回中。每回合 `startRound` 把 `G.tug` 清零。
- **奥义耗尽势（v3.2）**：`finisherHit` 末尾调用 `spendTug(a)`，把自己这边的势清零（`G.tug = 0`），终焉中放奥义会结束终焉（`zyT = 0`）。否则奥义后势还在崩势以上，下一套打一下又能放。协议 18。
- HUD：`tugHUD` 一直画在上方中间；`chainHUD` 下方的白条是对手挣脱倒计时；守方头顶在 `chaiLive` 时提示「拆！按 X」。
- AI：攻方只挑来得及在对手挣脱前打中的招；守方看到对方出新招时按难度决定拆不拆、拆得准不准，快挣脱时预输入反打或闪避。
- 平衡检查：`python3 dev/sim_balance.py http://127.0.0.1:8765/index.html 12`（AI 对 AI）。v3.0 基线：约 365 段连段，中位 3 击、P90 9 击、最长 17 击，攻守互换 200 次，拆招 88 次 / 拆空 28 次，终焉 17 次。
- 联机协议 17（数据库已接受 14–30，不用改库）。

## 安卓安装包热更新（v2.0）

- 安装包里的 `index.html` 只是保底版本。启动 3 秒后 `hotUpdate()` 从 Pages（国内连不上时换 jsDelivr）下载最新 `index.html` 存进 localStorage（`dl-hot-*`），提示「重启更新」；下次启动 `<head>` 开头的加载器用 `document.write` 换成新版。连续两次没活过 4 秒就退回安装包版本。
- `dl-shell` 是安装包外壳版本：新版需要安装包里新增文件 / 插件 / 原生改动时加一，旧安装包不会套用它，改为提示下载新 APK（`appUpdateCheck`）。
- 只在 `https://localhost`（Capacitor）里生效；测试用 `window.__HOT_FORCE`，见 `dev/test_hot_update.py`。
- 安装包目前是调试签名，每次构建签名都不同，装新 APK 前要先卸载旧版。配好 GitHub Secrets 里的正式签名后就能直接覆盖安装。

## 商城（v3.5 断链币）

- 只卖称号这类外观，**不要卖影响对战的东西**（联机是确定性帧同步，双方数值必须一致）。
- 收款：一人付（碳基圈 × 支付宝），积分包模式。玩家用支付宝买「断链币」，余额在支付宝 / 一人付那边记账；在商城花断链币解锁称号。
- 客户端：`SHOP` / `SHOP_BY` / `shopLoad` / `shopCoins` / `buildShop` / `shopBuy` / `shopUnlock` / `shopUse` / `qrMatrix`（付款码没有图片地址时本地画二维码；页面 `PG_SHOP`）；`titleOf` 同时认成就和商城称号。
- 服务器：见 `docs/BACKEND.md`「商城」。发放只能经 Edge Function `shop` → `shop_unlock_settle`，客户端没有写权限；一人付凭证 `YIRENFU_API_KEY` 只在 Edge Function Secrets 里。

## 管理后台（v3.8）

- 入口 `/admin/`，用管理员的游戏账号登录；登录会话和游戏分开存（`storageKey: duanlian-gm-auth`）。
- 权限名单 `duanlian_private.gm_admins`（owner 站长 / admin 管理员）；所有操作走 `security definer` 的 `gm_*` 函数，开头都先校验名单，写操作必须填原因并记入 `duanlian_private.gm_log`。
- 封号 = 改 `auth.users.banned_until` + 删 `auth.sessions`；踢下线 = 删 `auth.sessions`。不需要 service_role 密钥。
- 公告表 `public.announcements`：游戏 `annLoad()` 在标题页弹出，每条只弹一次（本机 `dl-ann-seen`）。
- 与 Codex 分支 `codex/admin-console` 的 `admin_*` / `dl_admin_*` 对象互不依赖（用户要求重做一个）。
- **只管正式玩家（后台改版 v2，迁移 `20261207000000_gm_formal.sql`）**：账号名 `^qa[0-9a-f]{10}[a-z]$` 的发布验收号自动算测试账号，后台也能手动设为 / 恢复（`duanlian_private.gm_testers` 覆盖自动认定，`gm_set_test`）。测试账号不进 `gm_players`（默认 `p_scope: 'formal'`，另有 `banned / admin / test`）、`gm_overview`、`gm_matches`、群发 `gm_mail`；订单不过滤。界面是左边栏分组（窄屏变顶栏）+ 总览「现在要处理」，说明见 `docs/GM.md`。服务器还没跑迁移时，后台按账号名在页面上先藏起来。

## 标题页 · 世界观 · 裂链之夜（v3.9）

- **只是界面**：不进 `simStep`，不改对战规则，`ONLINE_PROTOCOL` 不变。设计和文案说明见 `docs/WORLD.md`。
- **标题页 `PG_TITLE`**：左栏是 `.t-left`（碎片按钮 `#tShards` 在 DOM 最前面，键盘焦点先落在「对战电脑」；视觉上用 `order` 排在 logo 下面；v5.2 起其余按钮分四组，见下面「标题页分组（v5.2）」）、logo 上方可点断的天枢七链 `#tChain`、赞助作者 `#sponsor`；右栏 `.t-side` 是角色展台 `#tSpot`（用对战画法 `spotDraw` 画架势，不是立绘）、今日试炼 `#tDaily`、战绩与配色 `#tRec`；`#tCrack` 是裂纹层，点画面空处出裂纹；`#tWatch` 隐藏界面观战。演示对打的活动范围收在画面中间（`startRound` / `clampAll` 里 `G.demo` 的分支）。旧测试依赖的 `#accChip`、`#frBadge`、`#PG_TITLE [data-go="PG_SETTINGS"]`、`.ver` 都保留。
- **世界观 `PG_WORLD`**：分页 天枢 / 七相 / 地图 / 编年 / 残卷，数据都在 `WORLD`。地图上点地点可以直接在该场景开战；残卷随活动通关解锁。
- **裂链之夜 `PG_EVENT`**：七场剧情人机战（`EVT_NODES`：对手、场景、难度、对手道具外援、三个目标）。活动对战就是普通人机（`G.mode = 'cpu'`），`startMatch` 多带 `ev` / `evName` / `ai` / `day`；`G.aiLv` 记本场难度（`recMatch` 用它记战绩和「破阵」成就）。结算时 `evAfterMatch` 把结果写进 `#resEvent`，按钮改成「返回活动」。
  - 目标 `GOALS` 读 1P 的本场统计（`f.stats`）；目标可以分几场达成，赢一场才算通关（解锁下一链和一页残卷）。
  - 今日试炼 `dailyOf(日期)`：按本机日期算出当天的角色、对手、场景和目标，完成得 2 枚链印，每天只计一次，记连续天数。
  - 链印 = 活动目标数 + 每日试炼次数 × 2，只用来解锁 `THEMES`（标题页 / 世界观 / 活动页的强调色 `--acc`），**不卖、不影响对战**。
  - 进度存在本机 `localStorage['duanlian.event.v1']`（`nodes` / `daily` / `theme` / `breaks`），不上传、不跟账户走。
- 测试：`python3 dev/test_world_event.py`（标题页互动、世界观五个分页、活动通关 / 输了只记目标 / 解锁配色 / 每日试炼只计一次 / 刷新后保留，844×390 不溢出）。

## v4.0：手感 · 闪避 · 新角色 · 大决斗场 · 后台配置

- **对战规则变了，联机协议 20**（数据库从 `20261124000000_protocol_range.sql` 起接受 14–30，新旧客户端在大厅、房间、匹配里自动隔开）。
- **走路加减速**：`Fighter.neutral` 里的 `wv` / `wz` 是走路速度，按机动档位 `MOB[ch.mob]`（灵动 / 均衡 / 沉重：起步 `acc`、刹车 `dec`、反向 `turn` 帧数，冲刺距离倍率 `dash`）逼近目标速度；进入非行走状态时 `setState` 清零。
- **闪避**：后撤步 / 侧闪共用冷却 `CFG.EVADE_CD`（`f.evCD`，在 `startMove` 里拦；冲刺不算），脚下画冷却圈。独立闪避键 `ev`（1P 空格，2P 回车 / 小键盘 0，触屏「闪」）：按住的方向决定前冲 / 后撤 / 侧闪，不按方向 = 后撤步。后撤步的无敌帧过后可以直接出招（`updMove`）。左右或上下同时按住时，后按下的算数（`Input.read` 按 `Input.at` 记的按下顺序）。
- **新角色**（`NEW_DEFS`，紧跟兵器化之后加进 `CHARS` / `CHAR`）：隼 `CH_SUN`（疾羽）、磐 `CH_PAN`（磐盾 / 盾反）、弦 `CH_XIAN`（望月：远射加成、站定满弦）、傀 `CH_KUI`（缠丝：两个身体，见下文「专属键 · 傀缠丝」）。兵器和技能画法借原角色 `base`（`SK*` / `NJ_*` / `WP_*` 表直接引用），图标换成自己的配色和徽章（`IC_PAL` / `IC_FRAME`）。新角色还没有立绘（以后由 Codex 按 docs/ART.md 画）。机制钩子：`v4Tick`（每帧）、`v4DmgMul` / `v4OnHit`（`chainHit` 里）。成就「七人众」固定看原七人 `ORIG7`；头像仍只能选原七人（`profiles` 的头像约束没改）。
- **大决斗场**（`ARENAS` / `applyArena` / `arenaTick`）：宽 3600、两人最远 1500，镜头按两人距离拉远（最远 `CFG.ZOOM_MIN`），背景四边拉伸补满；场景背景按 `(场景, 宽度)` 缓存多份（`BGC`），备战页提前画好（`bgWarm`），开打第一帧不再卡。石柱 `G.pillars`（`pillarPush` 推人，挡飞行物和弓手的箭）、疾风道 / 聚气阵 `G.zones`、道具 `G.items`（只用 `G.rng` 刷新，联机一致）。经典擂台保持原规则（2400 宽，没有障碍和道具）。擂台在备战页选（`G.sel.arena`），联机由房主选（`mySlots` / `PICK_OPTIONS.arena`）；人机难度也在备战页选（`G.sel.ai` → `startMatch({ ai })`）。
- **后台配置**（`RULE_*` / `applyRules` / `CONF` / `confLoad`）：配置分 `flags`（功能开关）、`global`（全局与操作）、`mech`（机制参数）、`arena`（决斗场、道具开关、默认擂台）、`chars`（每个角色：启用、生命、走速、攻击、受伤、三个技能冷却）。`applyRules` 把任意输入整理成完整、在范围内的规则并写进 `CFG` 和角色表；**每次 `startMatch` 都重新应用**：离线用 `CONF.data`（服务器最新一版，缓存在 `localStorage['duanlian.config.v1']`），联机从服务器保存的 `setup.cfg` 读取开局配置，客机和重连都沿用同一份规则。`confLoad` 在进标题页 / 备战页时读 `public.game_config`（最多每分钟一次，另外每 5 分钟一次），表不存在或断网就用缓存 / 默认值。生命上限现在按角色（`f.maxHp`）。
- **改规则表时**：改 `RULE_*` 的范围、`RULE_BASE` 的默认值或 `applyRules` 的整理方式都算改对战规则，要递增 `ONLINE_PROTOCOL`（双方按同一份 `setup.cfg` 整理出的规则必须一样）。后台 `admin/index.html` 的 `CFG_SCHEMA` 是从游戏的 `RULE_*` 生成的。改了 `RULE_*`、新增角色或改默认值，要重新生成（生成脚本是 `dev/test_v40.py` 里的 `SCHEMA_JS`；不一致时这个测试会失败）。
- **服务器**：迁移 `supabase/migrations/20261129000000_game_config.sql` 提供配置版本和后台审计，玩家只读 `version` 与 `data`（单份配置 ≤ 6000 字节）。协议 20 通过 `room_start_v20` 开局，服务器把版本和快照存入对局。原联机和人机战绩 RPC 精确扩展四名新角色的白名单。发布 v4.0 前先验证数据库迁移。
- HUD：磐的盾量条、锐气 / 疾行 / 地形状态、傀儡耐久条、满弦、闪避冷却圈；每局开头 10 秒和训练模式里显示键位（设置 → 操作 → 对战键位提示）。
- 平衡（AI 对 AI，难度普通，经典 + 大决斗场各打一轮，新角色对全员）：隼 49%、磐 49%、傀 40%、弦约 34%～40%。电脑不会放风筝，远程和召唤角色在 AI 对打里偏吃亏，真人数据出来后再调。
- 测试：`python3 dev/test_v40.py`（加减速、闪避冷却和闪避键、后撤步取消、四名新角色机制、大决斗场、同种子同输入跑两遍哈希一致、配置夹范围 / 开关 / 联机快照、服务器读配置、后台配置页和 `CFG_SCHEMA` 对齐、844×390 备战页和触屏闪避键）。

## 专属键 · 磐举盾（协议 21）

- **专属键 `sig`**：每个角色一个“只有自己能干的事”的键，目前只有磐用。1P `H`，2P `N` / 小键盘 8，触屏在按键区外圈（`padUI` 按角色显示）。联机走输入位 5，数据包格式不变。以后影放印、澜切潮、霜收刀、雷蓄力也用它（见 `docs/CHARACTER_CARDS.md`）。
- **磐**（`ch.guard / noEvade / tugMul / holdArms`）：`ST_GUARD` 只挡正面（朝向锁住，对手绕后 `GUARD_TURN` 帧才转身），飞行物按来向、范围 / 雷球按中心判断；投技、背后、落雷、猎鹰、地面阵法挡不住（`tryGuard` 在 `resolveHits` / `skHitE` / `assistHit` 里）。格挡耗盾 = 招式伤害 × `GUARD_DRAIN`，打穿进 `ST_CRUSH`。按下后 `PERFECT_WIN` 帧内被打中 = 盾反（放下 20 帧内重按不算）。举盾按轻 = 盾击 `GB`；盾推 `push` 走 `shovePush`（不起手连段）；立盾在 `G.pillars` 里加 `own` 石柱（`wallPlant / wallPickup / wallTick`，回合开始清掉）。磐不能闪避（`startMove` 拦 `EVADE_ACTS`），进攻推势 × 0.7。
- **画面全部自己的**（不再借岳 / 铃）：`def.own` 招式表、`POSES.p*`、`panShield / panHammer`、`SK / NJ_CAST / NJ_DRAW / NJ_ULT / CH_FX` 的 `CH_PAN`、`drawWallShield`。
- **AI**：`aiGuard`（磐）、`aiVsGuard`（对手走近投技）。
- **服务器**：迁移 `supabase/migrations/20261130000000_protocol_21.sql` 让开局配置快照接受协议 20–30（原来写死 20）。**发布协议 21 前必须先在正式库执行**；同时同步作者桌面的独立后台（旧版字段表会把磐的数值写回旧值）。

## 专属键 · 隼踏风（协议 22）

- **只有隼能离地**（`ch.jumper`）：`ST_AIR`（`airborne`）和 `ST_LAND`（落地硬直，可抓）。`jumpPress`：地面起跳 / 空中蹬墙或石柱（每次腾空一次）/ 二段跳（按住后 = 空中后撤）。资源 `f.wind`（风量，落地回）。
- **空中招**：`AIR_MOVE` 把 轻 / 重 / 特技换成 `AL / AH / AS`，每次腾空最多 `AIR_ACTS` 次。下踢 `dive` 踩中或踩盾会弹回空中（`diveBounce`）；坠风刃是带 `vh` 的斜射飞行物，和风刃共用冷却（`cdSlot`）。掠空 `leap`、退风 `backflip` 走 `skillHop`。
- **反拆招**：空中招出手前按专属键 → `airFeint`，对手提前按拆招就拆空。
- **对空**：`antiAir` —— 只有当对手是腾空且没被连的隼时，别人的重击换成打高处的版本（`hbY 150 / scale`、`hbH 220`），其它对局完全不变。空中抓不到（投技要求双方着地）。
- **画面全部自己的**：`def.own`、`POSES.s*`、`sunBlade`、`SK / NJ_CAST / NJ_DRAW / NJ_ULT / CH_FX` 的 `CH_SUN`、`PDRAW.feather`。翻身用 `f.flipT`（只影响画面）。
- **AI**：`aiAir / aiJumpStart / aiVsJump`。
- **服务器**：协议 22 不需要新迁移（`20261130000000_protocol_21.sql` 接受 20–30）。发布时同步桌面独立后台（字段表换了风量参数）。

## 专属键 · 傀缠丝（协议 23）

- **两个身体**（`ch.puppeteer`）：傀儡挂在本体上（`f.pup`，不是 `G.ents` 实体），`f.ctl`（`'body'` / `'pup'`）决定操作谁。专属键换手（`pupIntake` / `pupSwap`）；傀儡在时操作归傀儡，本体收 `EMPTY`；本体一进受击类状态，控制权自动回本体（`pupStep`）。丝线最长 `THREAD_MAX`（`pupClamp`）。
- **缠丝**：傀儡招带 `pup: true`。`chainHit` 里这类伤害不立即生效、记在 `c.silk`；本体打中（含收线、奥义）`silkBurst` ×`SILK_MUL`；挣脱按原数结算；拆招作废。傀儡打中的受击硬直 ×0.7（`chainHit`），收线撞到人不能取消收招（平衡用，别顺手改回）。`c.byPup` 决定连段拖拽和锁链从谁身上走。
- **拆招**：`chaiLive` = `bodyLive || pupLive`；拆中傀儡那一下只震开傀儡（`pupStagger`），本体不受影响。
- **打傀儡**：近身招在 `resolveHits` 里没打到本体时打傀儡，飞行物 / 范围 / 落雷 / 雷球 / 弓手箭也能打到（`pupStrike`），本体按 `PUP_SHARE` 掉血。耐久 `PUP_HP` 归零 → `pupBreak`：断线 `PUP_CUT` 帧（不能换手、唤傀，走得慢），之后后 + 特技唤回。投技和终结技不打傀儡。
- **招式**：本体抽丝三段 / 鞭挞（`def.own`），丝弹（唯一飞行物）、收线（`sk.type 'reel'`，算本体打中）、唤傀（`'pup'`）；傀儡 `PL / PL2 / PH`。
- **画面全部自己的**：`POSES.k*` / `kp*`、`drawPuppet` / `drawThreads`、`SK / NJ_CAST / NJ_DRAW / NJ_ULT / CH_FX` 的 `CH_KUI`（奥义 `kuiDoll`）、`PDRAW.thread`；镜头会把傀儡框进画面。
- **AI**：`aiKui`（傀自己）、`aiVsPup`（对手打傀儡、闪扑击）。
- **v4.4 平衡（协议 24）**：傀本体起手 7 / 7 / 9 / 14、`SILK_MUL` 1.05、`THREAD_MAX` 380，`aiKui` 的 `smart` 封顶 0.6；澜 `brkGain` 1.5、`chainWin` 1.1、`atk` 1.13；弦 `atk` 1.3、`RELOAD` 12。过程和胜率表在 `docs/CHARACTER_CARDS.md`「v4.4 调整」。
- **服务器**：协议 23 不需要新迁移（20–30 都接受）。发布时同步桌面独立后台（字段表换了傀儡参数）。联机哈希里加了傀儡位置 / 耐久 / 控制权 / 缠丝。

## 专属键 · 八人重做（v4.3，设计卡见 docs/CHARACTER_CARDS.md §4）

- **按住型架势**（`ch.stance` → `STANCE[...]`，状态 `ST_STANCE`，`inStance`）：雷 `charge`（`chargeLv` / `chargeMul` / `chargeSk`，招式段数 `f.zlv`，3 段破霸体和石肤）、弦 `reload`（`f.arrows`，`moonShot` 是第 6 支）、烬 `vent`（`heatAdd` / `heatTick` / `heatBackfire`，`f.berserk`）、霜 `iai`（`iaiCatch` 挂在 `tryGuard` 前面，`IAI` 招按 `iaiK` 定伤害；`cd.Q` 是收刀冷却）。
- **按一下型**（`ch.sigAct` → `SIGACT[...]`，动作 `SIG`）：影 `mark`（`f.mark`，`SWAP` 招换位，挨一下 `markBreak`）、澜 `tide`（`TIDE_MAP` 把招式换成 `W*` 一套；`c.reach` 决定涨潮推远、退潮拉近；连段中换潮清重复）。
- **没有专属键**：岳 `GRAB`（贴身特技，`grabReady` / `grabHit`；`chaiMove` 排除 `m.grab`）、铃 节拍（`G.clock` 每帧加一，`onBeatNow`；踩拍 `f.onBeat`，联机只在画面上按 `LS.D` 提前显示）。
- 兵器化那一步会重建 `c.moves`：新增的专属招式键要在那一行带上（`GRAB` / `IAI` / `SWAP` / `W*`）。
- 测试：`python3 dev/test_redesign.py [角色ID]`。

## 专属键反馈（v4.7，协议 25）

- 站定的架势（弦「装填」、烬「散热」，`STANCE` 里 `walk: 0`）按住方向不再取消，只是原地不动——手机上拇指常搭在摇杆上，以前一碰方向就被打断，玩家以为「专属键不能用」。
- 按了专属键却用不了时，`neutral` 用架势的 `why(f)` 说明原因（箭袋已满 / 没有热量 / 收刀冷却 / 连段中不能）；澜换潮冷却、影印冷却也有提示。
- 岳：专属键 = 崩山投（`intake` 里 `GRAB_K` → `startMove` 贴身才换成 `GRAB`，远了提示「贴身才能崩山投」）；触屏专属键显示「崩山投」，不贴身时变灰。特技贴身照旧也是崩山投。
- 铃没有专属键：键盘按了提示踩拍，触屏不显示按钮。
- 测试：`python3 dev/test_sig_keys.py`（真实键盘 + 触屏按钮，十一人都要有反应；按住方向装填 / 散热；岳贴身崩山投；确定性）。

## 衍 · 观星台（协议 28）

- v5.2 的公开文案沿用《断链》观星台人物档案。角色 ID、输入、判定和联机协议沿用既有实现。v5.5 恢复原有招式名，角色显示名统一为「衍」。
- 独立服装 SKU `SHOP_YAN_OBSERVATORY` 的资产位于 `shop/yan-observatory/v1/`，通过独立背包权益装备。十一人组合包仍按其原有角色范围发放。商品默认下架，服务器按 ¥2.99 下单，使用现有固定码或通用码，核款后发放。

- **制作标准**（和磐 / 隼 / 傀一样）：`NEW_DEFS` 里用 `own` 自己的招式表，姿势 `POSES.y*`（`c.poseSet.idle = yIdle`），手上的炁 `SK_PROP.CH_YAN`，挥招特效 `SK.CH_YAN.tick`，技能画面 `NJ_DRAW.CH_YAN.*`，施术 `NJ_CAST`，奥义 `NJ_ULT` + `njCineTick`。`base` 只给图标兜底。
- **原作对照**：王也（《一人之下》）的风后奇门——以自身定中宫起局，局里的空间、时间、方位都能拨动；乱金柝是其中控制时间的术（暂停、减速、快进）；八门搬运在局里的门之间穿梭；土河车（坤字）让大地像河水一样流动；地龙游（艮字）钻地游走；萤火流光（离字）指尖弹出火星；太极阳手挑飞、阴手往回拉（手游）。浦式 / 团藏的时间倒回放在乱金柝和「时痕」里。
- **顺盘 / 逆盘**（`f.pan`，`PAN_MAP` → `YL…YBS`，`altKey(f, k)` 给出招、电脑、HUD、触屏用）：顺盘 + 萤火流光（短程 proj）/ 土河车（地面 proj，`hm.pullIn` 打中卷回身边，`skHitE` 外包）/ 天机变（ring，`panTo: 1`）；逆盘 + 八门搬运（`blink`）/ 地龙游（`burrow`：`f.burrow` 前游、无敌，出土推一个带 `spike` 的 ring）/ 乱金柝（`chrono`，`panTo: 0`）。逆盘技能 `cdSlot` 和顺盘同格（S / FS / BS 共用冷却）。
- **普通攻击 = 太极八法**（v5.0，作者要求「每个角色的攻击方式都要不同」）：轻击四段——`NEW_DEFS` 循环认 `own.L4`（`L3.next = 'L4'`，`PAN_MAP` 里 `L4 → YL4`），别的角色还是三段。顺盘四正手 掤 / 捋（`reach: 82` 带近）/ 挤 / 按（`reach: 210` 把人锁到远处，接萤火流光）；重击云手 `hua: 7`：出手前 7 帧里正面打来的一招（近身招式、飞行物，不含投 / 终结技）在 `tryGuard` 开头交给 `yanHua`——不掉血、近身的对手失衡 `YAN_HUA_STUN` 帧，飞行物散掉，每招一次（`huaSer`）。逆盘四隅手 采（`reach: 86`）/ 挒 / 肘（`reach: 70`）/ 靠（`lift`）；重击搬拦捶 `armor` + `armorText: '拦'`（`armorHit` 的字）。连段中守方被锁在攻方身前 `c.reach` 的距离（默认 `CHAIN_DIST` 100），所以推远 / 拉近靠 `reach`，光加 `cpush` 没用。画面：`SK.CH_YAN.tick` 每招一条弧光（`wpArc`）+ 手走过的炁痕，`hit` 留太极印（`PDRAW.yTaiji`），按的炁浪是 `PDRAW.yWave`。
- **专属键起局 / 收局**（`yanSig`，登记在 `SIGACT` 声明处）：九宫局是 `G.ents` 里 `sk: 'ju'` 的实体（10 秒，半径 300、纵深 150，八门字样、中宫太极），局里对手 `juSlow` 0.92，衍在局里冷却每 4 帧多减一次；收局把局里的对手挪到身前、愣 18 帧。
- **乱金柝**（`yanChrono`）：先在自己局里倒回时间（`f.hist` 每帧记位置和血量，最多 `YAN_HIST` 帧；找回掉血的三成、最多 70），再把局里（或 300 以内）的对手拉到身前，`op.chronoT` 50 帧：对手的 `Fighter.update` 隔一帧才跑（被连着不慢）。画面 `NJ_DRAW.CH_YAN.chrono` 是罩在对手身上的时盘。
- **时痕**：每回合一次，在自己局里挨了致命一击（`checkKO` 外包）留 1 血、下一帧时间倒回（找回两成五、最多 80）。
- **注意**：主脚本整体在一个大块里，外包函数（`v4Tick` / `checkKO` / `skSpawn` / `skHitE` / `drawFighterAt`）对游戏内部生效，`page.evaluate` 里直接调拿到的是块外那份——测试走真实对局。新代码放在 `const SIGACT` 前面时，不能在加载时碰它（要在声明处登记）。
- **平衡**（`atk` 0.88、`chainWin` 1.0；云手化劲 7 帧，电脑用化劲的概率压低；土河车冷却 4 秒、八门 2.5 秒、乱金柝 10 秒）：AI 对 AI 每对 16 场，普通 47% / 困难 58%。v5.0 八法初版（攻击 0.92、化劲 12 帧、电脑几乎每次都化）是 79% / 92%。v4.9 是 48% / 54%，v4.9 初版 73% / 80%。困难难度对隼一边倒（电脑的云手化掉隼的下踢），留意人测。
- **服务器**：v4.8 的 `20261205000000_char_yan.sql` 已放开 `CH_YAN`，重做不用再迁移（协议 28 在 20–30 内）。
- 测试：`dev/test_redesign.py CH_YAN`（起局 / 收局、顺盘八法四段把人推远、云手化劲（近身 / 飞行物 / 出手后不化）、逆盘八法四段靠挑飞、搬拦捶拦、萤火射程、土河车卷回、天机变入逆盘、八门到身后、地龙游无敌和出土、乱金柝拉近 + 慢放 + 回顺盘 + 局里倒回、时痕一回合一次、确定性、电脑会用）、`dev/test_sig_keys.py`（十二人）。

## 跑步 · 转身 · 大决斗场纵深（v5.9，协议 29）

- 作者反馈：人物不会主动转身、没有跑步姿势、显得呆；大决斗场左右和上下的移动距离太不匹配。
- **跑步**（`Fighter.neutral`）：按住同一方向 `CFG.RUN_DELAY`（16）帧后 `f.running`：向前 `RUN_MUL`（1.5）倍走速，往回 `RUN_BACK`（1.2；往回走仍是 0.8）；连段中（`f.chain`）和傀断线（`cutT`）不跑。冲刺 `MV_DASH` 结束时还按着前，直接接跑（`updMove` 末尾）。松开或跑着反向 → `f.skidT` 急停 `RUN_SKID` 帧（只影响姿势和尘土，减速照旧按 `MOB`）。`runDir / runT / running / skidT / look` 在 `setState` 进非走 / 站状态时清零。
- **转身跑**：往回跑时 `f.look = 方向`，`update()` 里画面朝向 `fv` 转向 `look`；`face`（判定、出招方向、`hitRect / hurtRect`）仍对着对手，出招时 4 帧转回。骨架和立绘都按 `skFv(f)` 翻，围巾跟 `look || face`。短按往回仍是面朝对手退步。
- **姿势**：`updPose` 的 `ST_WALK` 分三种——急停（后仰、前脚撑地）、跑步（前倾、大步、抬膝收小腿、曲臂和腿反向摆；磐举盾 `holdArms` 只动腿）、走路（原样）。
- **大决斗场纵深**（`Z_CLASSIC` / `Z_GRAND`，`applyArena` 里 `Object.assign(CFG, …)`）：`Z_MAX` 200（原 100）、`Z_Y1` 780、缩放 0.84～1.1、`Z_SPEED` 3（原 2.3）。每单位仍是 0.9 像素，所以 `Z_HIT` 等判定宽度看上去不变。石柱、阵、道具点按 `Z_MAX / 100` 放；开局站 `Z_MAX / 2`；没有 z 的实体按 `Z_MAX / 2` 算（`zNear`、绘制、`dust`）；电脑侧闪按 `Z_MAX` 的比例判断靠里 / 靠外。**经典擂台不变**。
- **镜头和地面**：大决斗场有人站到最外侧时 `render()` 把镜头往上抬（和触屏 `liftT` 取大的），脚不出画；地面压暗从 y 812 起（原来从 720），大决斗场的地面花纹铺到外侧。
- 不是后台规则（`RULE_*` 没变，不用重新生成 `CFG_SCHEMA`），但改了对战逻辑，所以联机协议 29（数据库接受 20–30，不用迁移）。
- 测试：`dev/test_run.py`（跑、退步、转身跑、出招转回、急停、冲刺接跑、两种擂台的纵深和横穿时间、石柱 / 阵 / 道具点、镜头上抬、同输入两遍哈希一致、844×390 最外侧脚在画面里）。

## 纵深再加倍（v6.0，协议 30）

- 作者要求「增加一下 y 轴距离，增加至原来两倍」，选的是两种擂台都在 v5.9 的基础上翻倍。上面 v5.9 一节里的数字以这里为准。
- **数值**（`Z_CLASSIC` / `Z_GRAND`，`applyArena` 里套进 `CFG`）：经典擂台 `Z_MAX` 200、`Z_Y1` 780、缩放 0.84～1.1、`Z_SPEED` 3（就是 v5.9 大决斗场的值，`CFG` 默认值同步改了）；大决斗场 `Z_MAX` 400、`Z_Y1` 960、缩放 0.78～1.16、`Z_SPEED` 3.6。每单位仍是 0.9 像素，`Z_HIT` / `Z_BODY` / `SIDE_DIST`、石柱的 `rz` 都没变（看上去一样宽）；石柱、阵、道具点照旧按 `Z_MAX / 100` 放。
- **镜头**（`render()`）：有人站到外侧时往上抬（两种擂台都这样，和触屏 `liftT` 取大的），脚下留 28 像素；一前一后站开时按 `camSpanV()`（最靠里那人的头顶到最靠外那人的脚下，含傀儡）竖向拉远，给顶上血条留 `CAM_HUD`（118）像素，最远 `ZOOM_MIN`。KO 特写和奥义演出不受这条限制。
- **地面**：高度按纵深算（`flHOf(Z_Y1)` = 画到最外侧脚下再往下 60），缓存键带 `Z_Y1`；花纹按纵深铺满（`yk`），横线 `hl` 按纵深拉开，最外侧再往外压暗（`Z_Y1 + 32` 起）。地面图以下 `drawStage` 补一块压暗的底色，镜头上抬多少都不露底。选关缩略图仍按原来的纵深（690）画。
- **标题页演示**：只在靠里的一半打（`Z_DEMO` = 100，开局站 50，`clampAll` 里按住），镜头不跟着上抬，看上去和以前一样。
- 联机协议 30：**数据库接受 20–30，这是最后一个不用迁移的号**；下次改对战规则前先写迁移放宽协议范围（`20261124000000_protocol_range.sql` / `20261130000000_protocol_21.sql` 里那几处 30）。
- 测试：`dev/test_run.py`（两种擂台的纵深、横穿时间、石柱 / 阵 / 道具点、经典擂台外侧镜头上抬、一前一后两头站开时头不进血条脚不出画、844×390 大决斗场最外侧）。

## v7.0 大版本：缚 · 篆 · 雷带电 · 琉璃浮层（协议 31）

- 按 `docs/MAJOR.md` 的提纲做：两名新角色、旧功能往前推（账本表）、自检清单。下一个整数版本先读那份提纲。
- **缚**（`src/js/272-fu.js`，`ch.tether`，专属键 `sigAct: 'fu'`）：飞钩 `FH` 是普通飞行物，带 `hm.hook`；`skHitE` 外包把它交给 `fuHookHit`：只蹭血、顿 `FU_HOOK_STUN` 帧、`fuTie`，**不开连段**（v7.0 平衡：原来开连段 + 远距离硬直加成 + 链子拴住，几乎每钩满连段）。冷却是 `FH.cd` 的 getter → `CFG.FU_HOOK_CD`（后台可调）。`fuTie` 设 `f.teth = { len, t, life, nail, nx, nz, strain, taut }`。`clampAll` 外包 `fuConstrain`：两人距离超过链长按体重（`FU_MASS` 灵动 1 / 均衡 2 / 沉重 3）分摊，被连中的全算对手、自己被连全算自己、钉住时全算对手；一下拉开超 160（换位、瞬移）直接崩断；往外挣的量累计到 `FU_STRAIN` 也断。拴住时专属键 = 拽 `FY`（`fuYankStart`：被连中 / 比自己轻 → 对手被拽到身前踉跄；比自己重且没被连 → 自己被拽过去；隼在空中 → `land`），前 / 后 + 特技换成顺链 `FT` / 钉链 `FN`（`FU_MAP`，`Fighter` 里和 `PAN_MAP` 同一处）；钉住后专属键收链。被拴的一方没被连时按破链键 → `fuSnapTry`（`simStep` 里，被连时仍是拆招）。链子画在一个 `sk: 'teth'` 实体里（`done: true`，不参与打碎影印），`fuTick` 每帧把它放到两人之间、画在两人前面。
- **篆**（`src/js/274-zhuan.js`，`ch.scribe`，`sigAct: 'zhuan'`）：每个招式带 `m.stroke`（h 横 / s 竖 / p 撇 / n 捺 / d 点），`skStart` 外包 `zhuanStroke` 记到 `f.strokes`（接不上任何字就从这一笔重写），`f.inkT` 墨干计时 `ZHUAN_DRY`。专属键：写成字 → `ZS` 落款（`zhuanCast`，冷却 `cd.Z`），没写成 → `ZB` 墨团。七个字 `ZHUAN_WORDS`：十、大（字从天落下）、三（三道地面墨）、人（一步跨到身后）、川（河往篆这边冲）、火（火圈）、木（`G.pillars` 里一棵 `tree: true` 的树，挡路、`ZHUAN_TREE_LIFE` 后消失）。字的命中 `ZHUAN_HIT` 带 `near: true`：`skHitE` 里不吃「远距离命中硬直加成」（v7.0 平衡）。挨打（`chainedBy`）笔断。头顶米字格只画不进逻辑（`276-v7.js` 的 `zhuanGrid`，放在招式横幅上方）。
- **雷**（`276-v7.js` 的 `onHit` 外包）：`CHARGE_TIME` 72 → 60；蓄到 2 段起，蓄力中挨的第一下 `armorHit`（只掉血），近身出招的对手 `ST_STAGGER` `LEI_ZAP_STUN` 帧；每次进蓄力重置 `zapUsed`。`chainWin` 1.0 → 1.1（对照里电麻时长、蓄力时间、走速、受伤倍率都不动胜率，只有这个从 38% 到 50%）。电脑只在对手没冲过来时蓄。
- **电脑**（`aiVs7`，在 `aiSigAct` 之后）：被拴住找机会断链；篆的字影落下时侧闪（不再「冲上去打断写字」：实测对手反被打反击）；远程角色（`ch.ranged`：弦、篆）被贴身时后撤步 / 侧闪拉开。`aiFu` / `aiZhuan` 是两人自己的打法（篆按计划写字，七个字都会用）。
- **琉璃浮层**（`src/css/50-glass.css`，`#app.glass`，设置 · 画面「琉璃浮层」`CFG.GLASS`）：只给暂停菜单、弹窗、提示条加 `backdrop-filter`；对战页开着时弹窗和提示条用实色。`prefers-reduced-transparency` / `prefers-contrast: more` → 实色，`prefers-reduced-motion` → 不扫高光，不支持 `backdrop-filter` → 原样。
- 后台规则：`RULE_MECH` 加 `FU_* / ZHUAN_* / LEI_ZAP_STUN`，`CFG_SCHEMA` 已重新生成（`CHARGE_TIME` 基准值 60）；后台 `CHARS` 加缚、篆。
- 联机协议 31。**数据库迁移** `20261210000000_v70_protocol_fu_zhuan.sql`：协议上限 30 → 60（约束 + `make_room` / `mm_join` / `mm_poll` / `room_start_v20`），`online_open` / `record_cpu_match` 白名单加 `CH_FU|CH_ZHUAN`。和 `char_yan` 一样只替换完全匹配的文字，对不上就报错回滚。**发布前先在正式库跑**，否则 v7.0 客户端开不了房、记不了人机战绩。
- 联机哈希 `lsHashOf` 加了链子（长度 / 计时 / 钉点 / 张力）、笔画、墨、落款冷却、树。
- 测试：`dev/test_v70.py`（上面全部 + 6 组同输入两遍哈希一致）；`dev/test_sig_keys.py` 扩到 14 人。

## 装立绘提速（v4.8）

- 立绘数据在 `shop/portrait-edition.html` 里（约 7 MB）。`loadPortraitAssets` 先查本机 Cache Storage `duanlian-portraits`（键带 `PORTRAIT_REV`，Codex 改立绘时加一），没有再下载：安装包先读包里自带的一份，网页版读网站上的；下载中英雄页 `#heroDl` 显示已下载多少 MB。`sw.js` 不再把这 7 MB 存进离线包，也不会在升级时删掉 `duanlian-portraits`。
- **商城不再试招**（v5.9，作者要求删掉试招、改成演示）：立绘包卡片上只有「观看演示」（`data-edition-demo` → `openEditionDemo`），弹窗 `#editionDemo` 播放 `shop/demo/edition-demo.mp4`（Codex 做的七人奥义 + 七人专属断链实战动图按原帧时长转成的影片，约 17 秒、2.2 MB，封面 `edition-demo.jpg`；点了才加载，系统「减少动画」时不自动播放，关掉就暂停）。原来的 `#editionTrial` iframe 和已拥有时的人机 / 双人入口都删了，装备立绘走背包 / 英雄页。`sw.js` 不缓存 `shop/demo/*.mp4`；安装包热更新到新版时影片从网站读（`demoURL` 用 `HOT_SRC[0]`）。`portrait-edition.html` 仍是立绘数据来源（`editionURL` / `loadPortraitAssets`），由 Codex 按 docs/ART.md 出图。有弹窗打开时全局键盘处理直接让给弹窗（Esc 只关弹窗，不会连页面一起退）。
- `updateWardrobe` 只等保存到账号这一次联网（两分钟内同步过背包就不再重查），立绘在后台下载；开战前 `warmPortrait` 会再等一次。
- 测试：`dev/test_skin_speed.py`（下载放慢 4 秒时点装备 2.5 秒内显示「已装备」、显示进度、刷新后不再下载、开战画立绘）。

## 触屏按键布局（v4.3）

- 右手拇指布局（CSS `#touch .b-*`）：「轻」在右下角；重 / 特 / 闪 / 破链在离「轻」同样远的一圈弧线上；专属键、外援、终结在外圈。位置固定，所有角色一致。
- 不能闪避的角色（磐）：`padUI` 给按键区加 `noev`，「举盾」和变灰的「闪」换位。
- 改位置时注意四种尺寸（667×375、844×390、926×428、1180×820）不重叠、不出屏。

## 画面精度与界面（v4.4）

- **模块位置**：`index.html` 里紧跟主循环 `loop` / `dynRes` 之后的「v4.4 画面精度」区块。只动画面（`G.parts`、绘制函数），随机数用 `rand()`，不碰对战状态和联机哈希；`CFG.GRAPHICS === 'low'` 时全部退回原来的画法（`FXHI()`）。
- **粒子**：`FX_DRAW` 接管 `spark`（带光晕的头粗尾尖光痕）、`ring`（外晕 + 主环 + 白芯）、`slash`（两头尖的刀光），新增 `bloom`（命中光团，和 v4.3.1 的 `drawDuelImpact` 冲击星形配合）、`glint`（十字星芒，目前没用上）、`gust`（地面气旋）、`streak`（风痕）。包装 `drawParts` / `hitFx` / `drawEnt`（飞行物拖尾和光晕，轨迹记在 `ENT_TRAIL` 这个 WeakMap 里）/ `drawFighterAt`（隼在空中的风带，`AIR_TRAIL`）/ `PDRAW.arc`（刀光弧外晕）。
- **重做的特效**：弦「月影阵」（`NJ_DRAW.CH_XIAN.trap`，地上的月光法阵）、影「退影斩」（`SK.CH_YING` 的 BS：沿路留烟 + 回斩新月）、隼「掠空 / 退风」起跳（`SK.CH_SUN`：气旋、风痕、羽毛）。
- **分辨率**：`resizeBattleCanvas` 自动档按设备像素比画（电脑最宽 2048、手机 1600），`dynRes` 在对战中实际帧间隔持续慢三成以上约 2 秒就把 `renderDyn` 降一档（最低 0.55）；改画质设置时复位。地面贴图倍率上限 2。
- **界面**：`drawPops` 让飘字互相避让（新的在原位、旧的往上让）；`drawBanner` 亮相后淡到半透明，手机上缩小上移，暂停时不画；暂停页加深加模糊；手机上血条下方的外援 / 特性 / 技能冷却两行放大 1.22 倍。

## 背包与英雄 · 装备立绘（v4.5，Codex 起头、Claude 接手）

- 后台发放「十一人立绘演武包」（`SHOP_PORTRAIT_EDITION`）后，玩家在「背包」同步道具，在「英雄」页按角色装备 / 卸下。装备记在账号资料 `user_metadata.duanlian_skin_<角色ID>`，装备时先向服务器确认背包里有这件道具；`skinOwned` 只认最近一次同步到的背包，同步失败按没有处理。
- 只改画面：`wearingPortrait(f)` 只对「自己这一边」生效，对手看不到，也不经过联机；判定用的骨架照旧由对战逻辑更新，所以不影响同步。进备战页会重新同步背包，后台回收后下一局就恢复默认外观。
- 测试：`dev/test_shop.py`（背包、英雄、装备、实战立绘、回收）、`dev/test_skin_revoke.py`（回收后恢复默认）、`dev/test_online_skin.py`（两边都装备立绘的联机，含丢包和刷新重连）。

## 剧情 · 邮箱 · 公告（v4.5）

- **剧情「断链纪」**（`STORY`，页面 `PG_STORY`，播放层 `#storyLayer`）：卷一八章，节拍有影片 `{v, subs}`、旁白 `{n}`、剧情战 `{fight, pre, post}`、尾钩 `{eye}`。剧情战用 `startMatch({ ..., story })` 开局，开场白期间 `G.paused` 并收起「第 1 回合」横幅；`endMatch` 里 `storyAfterMatch` 接管：赢了直接说收尾（不进结算页），输了在结算页给「再战 / 返回剧情」，连输两场能跳过。进度存本机 `duanlian.story.v1`。
- **副本（v5.3，作者要求「剧情里影片只是辅助，要有副本等实际环节」）**：第一章起每章过场之后是一个 `{dun: {name, p1, rooms}}` 节拍，房间按顺序打：`foe` 链影（一回合，`roundsToWin: 1`；`elite` 显示「精英」，可带 `g2 / a2 / arena`）、`trial` 试炼（`goal` 用 `GOALS` 的 `[种类, 参数]`，对战中 `#stObj` 每 0.2 秒显示进度，达成当场结束这一间——`stTrialDone` 只停对战、不进结算、不记战绩；赢了没达成目标算没过）、`relic` 遗物（`pick` 两件行装选一件，记在 `ST.relic`，这一章后面的战斗当 `g1`）、`boss` 首领（原来的剧情战，带 `pre / post`）。地图是 `#stDun`（`stDunShow`），开局参数多带 `room`（房间序号），`storyAfterMatch` 按 `o.room` 判过没过；再战直接重打这一间，连输两场跳过这一间。进度 `STS.run`（一章一份：房间、遗物、有没有跳过），中途退出再进直接回副本。星 `STS.stars[章] = [通关, 一间不跳, 首领战一回合不丢]`，`stStars()` 计入 `evSeals`（每颗 1 枚链印）。全部是界面层，不进 `simStep`，`ONLINE_PROTOCOL` 不变。
- **影片**在 `story/`。v5.3 起用 `v3-*.mp4`（作者的 duanlian-v3-full 水墨版按镜头切成十段：forge / snap / fall / bamboo / bell / ice / lantern / waste / tianshu / end，720p、24fps、crf 24，封面是同名 `.jpg`；`v3-fall`、`v3-end` 没有封面，影片节拍里的 `pic` 指定加载失败时用哪张）。旧的 forge / snap / fall-a / fall-b / bamboo / bell 留着给还没更新的旧版本用，别删。安装包不带影片，`storySrc` 在安装包里改从网站加载；离线缓存（`sw.js`）不缓存 `story/*.mp4`；加载失败或卡住 9 秒就把字幕改成旁白继续。
- **邮箱**（页面 `PG_MAIL`，标题页右上角 `#mailChip` 带未读角标）：本机信件 `duanlian.mail.v1`（欢迎信、每章通关的来信，附链印，领了计入 `evSeals`）+ 联网信件（表 `public.mail`，迁移 `supabase/migrations/20261202000000_mail.sql`：只读删自己收到的；`mail_send` 只能寄给好友、限流；`mail_read`；`gm_mail` 官方发信）。联网表不存在或出错时只显示本机信件。
- **公告**：`PATCH_NOTES` 写每个版本的要点；老玩家更新后回到标题页弹一次（`duanlian.notes.v1` 记看过的版本，全新安装直接记成看过、不弹）；邮箱「公告」页列出全部版本，加上后台发布的公告（`announcements` 表）。
- 测试：`dev/test_story.py`（公告只弹一次、解锁顺序、影片 + 字幕、旁白、剧情战开场 / 收尾、再战、跳过、来信、链印、影片失败改文字、手机横屏）、`dev/test_mail.py`（好友互寄、已读、回信、删除、官方群发、限流、退出登录）。

## 扫码购买（v4.6，半自动）

- 作者用自己的**固定金额收款码**收款（微信「收款码 → 设置金额」/ 支付宝「收钱码 → 设置金额」），在管理后台「订单」页上传。个人收款码不会通知服务器，所以**没有自动到账**：玩家下单拿到 6 位订单号 → 付款时备注订单号 → 点「我已付款」→ 管理员对照账单点「确认到账」，服务器才发货（`inventory`）并寄到账信（`mail`）。v5.7 起服务器先按订单自动审批，对得上就直接发货（见下面「自动审批」），审不过的才等管理员。不要做监听手机通知之类的自动确认（违反微信 / 支付宝规则）。
- 表和函数：`supabase/migrations/20261203000000_qrpay.sql`。`pay_codes`（渠道 + 金额一张图，玩家只读启用中的）、`pay_orders`（玩家只读自己的；同一商品只留一张未完成订单；最多 5 张）；`pay_order_create / claim / cancel`（点过「我已付款」不能取消）；`gm_pay_orders / gm_pay_decide / gm_pay_codes / gm_pay_code_save / gm_item_price`，都写操作日志。`gm_catalog` 多返回 `price_cny`。
- 客户端：`PAY` / `payLoad` / `payButton` / `payPick` / `payCreate` / `payOpen` / `payShow` / `payTick` / `payExpired` / `payClaim` / `payCancel`；商品卡在有对应金额的收款码时显示「购买 ¥X」（v5.8 前是「扫码购买 ¥X」），订单在商城货架的「我的订单」里（v5.1 前在商城上方）。表还没建时一切照旧（显示「即将上线」）。矮屏幕上收款码在左、说明在右，一屏放得下。
- 测试：`dev/test_pay.py`（游戏端全流程，电脑 + 手机横屏）、`dev/test_gm.py`（订单页确认 / 驳回、上传 / 停用收款码、改价）。
- **v4.7 通用码 + 限时优惠**（迁移 `supabase/migrations/20261204000000_pay_sale.sql`）：`pay_codes.amount` 为空 = 通用码（微信「收款码」/ 支付宝「收钱码」本身，玩家扫码后自己输金额），每个渠道一张；同价有固定金额码时优先用固定码。`shop_items.sale_cny / sale_until` 是优惠价和截止时间（为空 = 不限时），现价规则 `duanlian_private.pay_price` 和客户端 `payPrice` / 后台 `nowPrice` 一致；`pay_order_create` 按现价下单，点过「我已付款」的订单金额不再变。后台「订单」页「价格与优惠」：单件优惠（优惠价或折扣）、全场优惠、取消优惠，走 `gm_item_sale(p_ids, p_sale, p_pct, p_until, p_reason)`。客户端在 `shop_items` 还没有优惠列时自动退回老查询。
- **内置收款码**（v4.9，作者要求内置）：作者的微信 / 支付宝通用收款码（不定金额）放在 `pay/wechat.png`、`pay/alipay.png`，已写进正式库 `pay_codes`（金额为空 = 通用码）。换码时可以在后台「订单」页重新上传（会覆盖库里那张），也可以替换这两个文件后照 v4.9 的做法在 SQL 编辑器里从仓库原始地址读图写库。游戏只从库里读码，安装包不需要这两个文件。
  - **只放码，不放头像和名字**（作者要求）：微信 / 支付宝导出的收款码图片中间嵌着头像、底下印着昵称和打码的实名。换码时先把码里的链接解出来（微信 `wxp://…`、支付宝 `https://qr.alipay.com/…`），再重新生成一张纯黑白的码（例如 Python `zxing-cpp` 解码、`segno` 生成：纠错 M、留白 4 格），并核对新码缩到 120 像素时扫出来的内容和原码一样。玩家扫码后，微信 / 支付宝的付款页仍会显示收款人的昵称（这是它们的规定，图片上藏不掉）。旧的带头像图片还在 git 历史里（提交 80522b8）。
- **自动审批**（v5.7，作者要求「对得上就发，无需人工」；迁移 `supabase/migrations/20261208000000_pay_auto.sql`）：玩家第一次点「我已付款」时触发器 `pay_orders_auto`（名字排在 `pay_orders_notify` 前面）→ `duanlian_private.pay_auto_try` 审一遍：商品在售、金额等于价格、有收款码、没拥有过、单笔上限、下单到点击至少 N 秒、（可选）付款人昵称、没封禁、（可选）注册时长、没有被驳回 / 撤回过的订单、每个账号每天单数、全站每天总额。全过就当场发货（`inventory` 带 `QR` + 订单号、到账信、`gm_log` 动作 `pay_auto`，操作人「自动审批」），否则订单留给人工、原因记在 `duanlian_private.pay_auto_log`（玩家读不到）。**服务器仍然看不到钱到没到账**：这是按订单核对 + 限额的自动发货，不是到账确认；仍然不要做监听手机通知。后台「订单」页：「自动审批」卡片（站长改条件 / 开关，`gm_pay_auto_get / gm_pay_auto_set`）、筛选「自动发货待抽查」、「对上了」（`gm_pay_check`）、「撤回」（`gm_pay_revoke`：收回这单发的道具、摘称号、寄信，以后不再自动发）。推送按审核结果写「已自动发货」或「待确认 + 没过的原因」。游戏 v5.7 的 `payClaim` 发现订单已经 paid 就刷新背包、显示「已到账」。测试：`dev/test_pay_auto.py`（后台，假后端 `__GM_CLAIM(id, note)` 先自动审批再推送；`window.__GM_NOAUTO` 模拟没跑迁移）、`dev/test_pay.py` 末尾（游戏端，`mock.t.pay_auto`）、`dev/test_gm.sql` 的「自动审批」一节。
- **先选商品 · 再选付款方式 · 付款限时**（v5.8，作者要求「用户先选，点开后在选择的商品下端出现微信和支付宝两个支付选项，点击哪个再弹出收款码，并给出限时」；迁移 `supabase/migrations/20261209000000_pay_limit.sql`）：商品上的「购买」（`data-qrpick`，称号卡整张也能点，`data-pickcard`）点开后，商品下面出现 `.qpick`（`data-qrch` + `data-qritem`，微信在前），一次只展开一件（`SHOP.pick`，进商城 / 换分区时清空）；点哪个就 `payCreate` 下单并弹收款码。没付的订单再点一次（或「我的订单」里「去付款」，`payOpen`）= 重新出码：服务器沿用订单号、把 `created_at` 改成现在。`pay_order_create` 多返回 `created_at / limit_s / auto`；弹窗里 `.qtimer` 倒计时（`PAY.due` 是本机时钟的截止时间，`payTick` 每秒一次，最后 60 秒加 `.low` 换提醒色（剩余时间一直是文字），关掉弹窗就停）；到时间 `payExpired` 收起收款码，给「重新付款」/「我已付过」。服务器 `pay_auto_try` 多一条 `slow`：下单后超过 `max_minutes` 分钟 + 60 秒才点「我已付款」不自动发。限时存在 `duanlian_private.pay_auto.max_minutes`（默认 10，1～120），后台「自动审批」卡片里站长改（`gm_pay_auto_set` 多了 `p_max_minutes`，旧的 7 参数签名删掉）；服务器没跑迁移时后台不显示这一项、游戏按 10 分钟倒计时。测试：`dev/test_pay.py`（`mock.t.pay_limit` 改限时秒数、`mock.t.pay_grace` 改宽限）、`dev/test_pay_auto.py`、`dev/test_gm.sql` 的「付款限时」一节。
- **订单提醒**（迁移 `supabase/migrations/20261206000000_pay_notify.sql`，只动后台和数据库，游戏不用发版）：玩家**第一次**点「我已付款」时，`pay_orders` 上的触发器 `pay_orders_notify` → `duanlian_private.pay_notify_send` 用 pg_net（`net.http_post`，事务提交后才发出）推到作者手机；推送出错只记警告，玩家的「我已付款」照常成功。推送地址按网址认格式：企业微信 / 钉钉 / 飞书群机器人、Server酱、PushPlus（token 从网址里取出放进 JSON）、Bark，其他网址发通用 JSON `{title, text, data}`；钉钉机器人的安全设置要选「自定义关键词：断链」。每小时最多 30 条，超出的只计数（`skipped`）。玩家自己填的昵称、付款人昵称进推送前去掉换行和 `[]()<>` 等符号（`pay_notify_plain`）。
  - 推送地址带密钥：存在 `duanlian_private.pay_notify`（单行；玩家和 API 都读不到），返回值和操作日志里只有打码后的样子（`pay_notify_mask`：域名 + 末 4 位）。**由站长在后台「订单」页的「订单提醒」卡片里自己填，不进仓库、不发聊天**。推送记录 `duanlian_private.pay_notify_log`（pg_net 请求号，留 7 天），结果从 `net._http_response` 读。
  - 函数：`gm_pay_pending()`（待确认数量 + 最近 5 单，后台每 30 秒查一次）、`gm_notify_get()`（打码的设置 + 最近 5 次推送结果）、`gm_notify_set(p_url, p_enabled)`（只限站长；`p_url` 为 null 不改地址、'' 清除；只收 https 域名地址，不收 IP / localhost / supabase 自己的域名）、`gm_notify_test()`（只限站长，返回请求号）、`gm_notify_result(p_id)`（只能查 `pay_notify_log` 里有的）。日志动作 `notify_set`。
  - 后台（`PEND` / `pollPending` / `notifyCard` / `pushResult`）：「订单」页签数字角标、标题带 (N)、来新单时提示条 + WebAudio 提示音（可关）+ 桌面通知（要点「开启」；被拒绝或本地文件打开时退回响铃和标题）；正在看订单页、没在填东西时自动刷新列表。服务器还没跑迁移时只在卡片里提示，订单页照常，也不再轮询。
  - 测试：`dev/test_pay_notify.py`（后台，假后端；`__GM_CLAIM(id)` 模拟玩家点「我已付款」）、`dev/test_gm.sql` 末尾（触发器、只推一次、暂停、上限、打码、权限、推送出错不影响玩家）。

## 分步备战 · 商城货架 · 界面过渡（v5.1）

- **只是界面**：不进 `simStep`，`ONLINE_PROTOCOL` 不变。
- **备战 `PG_SELECT` 分步**：所有原来的元素（`#sideP1/2`、`#aiRow`、`#dummyRow`、`#stageRow`、`#arenaRow`、`#roundRow`、`#pick*`、`#btnFight`）都还在 `#selStage` 里，只是一次只显示当前这一步（`.sf-on`）。步骤由 `selSteps()` 按模式给出：人机 英雄 → 行装 → 对手 → 场地；双人 1P 英雄 → 1P 行装 → 2P 英雄 → 2P 行装 → 场地；训练的第三步是木桩；联机只挑自己的（英雄 → 行装 → 场地），对手放在 `#foeCard`。`SEL.step` 是当前步，`selGo(i)` 换步（带过渡），顶上的链节 `#selSteps [data-selstep]` 点了回到那一步。`#btnFight` 每一步都在（最后一步变主按钮），所以测试和老玩家可以直接开打；进页面（`go('PG_SELECT')`）或换模式时回到第一步。测试里要选对手 / 场地，先点 `#selSteps [data-selstep="n"]`。
- **商城 `PG_SHOP` 货架**：`SHOP.cat` 为空是货架（`#shopBody[data-cat=shelf]`，`[data-shopcat]` 卡片），点进去是 `edition / pack / titles / orders`。从标题页进来回到货架，去登录再回来留在原来那一类；英雄页「查看商城」带 `data-shopwant="edition"` 直接进立绘演武包。`#shopBack` 在分区里是「上一步」（没有 `data-go`）。
- **过渡 `fxSwap(host, mutate, dir)`**：先把 `host` 拍一份不带 id、`inert` 的快照（`.fx-ghost`）放在原位，执行 `mutate` 改内容，新内容按 `CFG.UI_FX`（设置「界面过渡」：`push` 推进 / `blade` 刀光 / `chain` 断链 / `off`）进场；系统「减少动画」时一律淡入淡出（`fxKind()` 返回 `fade`）。整页切换在 `go()` 里调 `fxPage`（按 `FX_PATH` 判断前进 / 返回方向）。快照带原来的 class，测试里按 class 找元素时可以先等 `!document.querySelector('.fx-ghost, .fx-fly')`。
- **训练模式**底部那行招式数据（发生 / 持续 / 收招 / 伤害 / 势）在 v5.1 按作者要求删了，`G.lastMove` 还在记。

## 标题页分组（v5.2）

- **只是界面**：不进 `simStep`，`ONLINE_PROTOCOL` 不变。
- `#tShards` 里「对战电脑」（`.sh-main`，`data-mode=cpu`）一直在最上面；其余 12 个按钮原样（id、`data-go` / `data-mode`、class 都没改）搬进 `#tGArea`：先显示四张分组卡 `#tGroups [data-tgrp=duel|lore|bag|sys]`（出战 / 江湖 / 行囊 / 系统），点一张展开 `#tGPane` 里对应的 `.t-gbtns[data-tgrp]`（`.g-on`），顶上链节 `#tGChain`（`#tGBack`「壹 分组」→「贰 组名」）。
  - 出战：联机对战（`#frBadge`）/ 双人对战 / 训练模式；江湖：剧情 `.sh-story` / 裂链之夜 `.sh-ev` / 世界观；行囊：商城 / 背包 / 英雄；系统：设置 / 招式与系统 / 观战 `#tWatch`。
- `TG.grp`（空 = 看分组）、`titleGroupGo(g, from)`（`fxSwap(#tGArea)` 换，分组卡飞进链节）、`titleGroupApply()`（`buildTitle` 里调，去别的页再回来停在原来那一组）、`titleGroupMarks()`（分组卡小字 = 组里还显示的按钮名；`#frBadge` 亮时出战卡亮点，`.sh-ev` 显示时江湖卡标「活动」；`MutationObserver` 盯着 `hidden` 变化）。Esc 在组里时点 `#tGBack` 回到分组。
- 测试：组里的按钮先点开那一组再点（`dev/test_world_event.py` 的 `title_open`、`test_shop` / `test_story` 同名函数、`test_online*` / `test_battle_rules` 的 `open_title_settings`）；收起时 `.fx-ghost` 带原来的 `data-go`，先等 `!document.querySelector('.fx-ghost, .fx-fly')` 再按属性点。

## 待办（给 Codex）

- **当前任务**：见 CODEX_TASK.md（纸偶部件试点：烬）。下面是更早的后端待办，状态不变。
- **v4.0 后端（作者要求：Codex 先优化、确认后端，再商量上正式服；在那之前不合并、不在正式库跑迁移）**：
  1. `dev/test_gm.sql` 覆盖管理权限、原因、字节上限、审计、版本变更、联机快照和新角色。正式部署前在目标 Supabase 测试项目复验。
  2. 生产库有仓库外的改动（见交接文档）：上线前只读确认 `online_open` / `record_cpu_match` 的名单与 `room_start` 的开局路径。迁移仅替换现有 RPC 中两处完全匹配的角色白名单。
  3. 协议 20 的开局请求不携带规则，服务端保留版本和原始快照，供客机和重连一次读取。
  4. 头像继续沿用原七人，和现有客户端选项一致。
  5. 作者桌面上的独立后台还没有「游戏配置」页；上正式服时按仓库的 `admin/index.html` 同步一份。
- **联机协议**：v4.0 使用协议 20（v3.6 是 19，移除了场上拾取物；v4.0 的道具只在大决斗场出现）。战斗规则随客户端版本固定，好友切磋只同步双方确认的赛制。数据库从 `20261124000000_protocol_range.sql` 起接受 14–30，修改确定性对战规则时递增客户端 `ONLINE_PROTOCOL`（大厅、房间、匹配随之隔开）。

## 正式发布与 Claude 交接

- 每项优化从最新的 `origin/main` 建立或更新相应分支。通过本地和相关联机验证后，合并到 `main` 并检查 GitHub Pages 与安卓构建，确认网页和安装包均为本次版本。
- 在 PR 描述中交接给 Claude。写明分支和提交号、改动摘要、关键文件路径、验证命令及实际结果、部署步骤和发布链接。
- 如果暂时无法推送，保留本地分支，并提供源码或可应用的补丁，以及包含相同信息的交接说明。打包时排除 `.git` 和本机凭据。

## 本地运行与测试

```bash
python3 tools/build.py check          # src/ 和 index.html 一致（改了 src/ 先跑 python3 tools/build.py）
python3 -m http.server 8765          # 在仓库根目录
# 浏览器打开 http://localhost:8765/index.html
pip install playwright && playwright install chromium
python3 dev/test_online.py 60 30          # 延迟 60ms、抖动 30ms
python3 dev/test_online.py 50 40 no 0.15  # 再加 15% 丢包
python3 dev/test_online.py 50 40 reload 0.15  # 对局中断线、刷新后恢复
python3 dev/test_online.py 50 40 quick 0.15   # 快速匹配 + 844×390 排行榜
RTC=off python3 dev/test_online.py 100 40 no 0.1  # 直连打不通，只走服务器中转
python3 dev/test_friends.py
python3 dev/test_accounts_rooms.py
python3 dev/test_gm.py                   # 管理后台：登录权限、玩家、物品、成就、封号、公告、管理员；游戏标题页公告
python3 dev/test_shop.py                 # 商城：通道未开通、充值付款码、余额不足、到账、解锁、设称号、立绘包实战演示
python3 dev/test_skin_revoke.py          # 立绘演武包：装备后开局画立绘，后台回收后进备战恢复默认外观
python3 dev/test_story.py                # 剧情「断链纪」：过场、副本（链影 / 试炼 / 遗物 / 首领、中途退出接着打、跳过、三颗星）、本机信件、更新公告（SHOTS=目录 时保存截图）
python3 dev/test_mail.py                 # 联网邮箱：好友互寄、已读、回信、删除、官方群发、限流
python3 dev/test_pay.py                  # 扫码购买：先选商品再选付款方式、倒计时 / 超时、下单、收款码、订单号、我已付款、确认后到账 + 到账信、取消、通用码、限时优惠、v5.7 自动审批当场到账（SHOTS=目录 时截图）
python3 dev/test_pay_notify.py           # 订单提醒（后台）：待确认角标 / 标题 / 新单响铃和提示 / 推送地址保存、打码、测试、暂停、清除 / 只限站长
python3 dev/test_pay_auto.py             # 自动审批（后台）：自动发货、没过的原因、待抽查、对上了、撤回、站长改条件 / 开关、服务器没升级
python3 dev/test_url_move.py             # 网址搬家：旧网址跳转、带本机存档（不带登录信息、不覆盖）
python3 dev/test_skin_speed.py           # 装立绘提速：先存装备、后台下载立绘、本机缓存
python3 dev/test_sig_keys.py             # 专属键：十二人键盘 + 触屏都有反应、按住方向装填 / 散热、岳崩山投、用不了时的原因
python3 dev/test_online_skin.py 60 30    # 两边都装备立绘的联机：只看得到自己的立绘、两端结果一致（C1 / C2 选角色，reload 测重连）
python3 dev/test_hot_update.py           # 安装包热更新：新版接管、坏版本退回、旧缓存清理
python3 dev/test_world_event.py          # 标题页 · 世界观 · 裂链之夜：互动、活动进度、每日试炼、844×390
python3 dev/test_v40.py                  # v4.0：手感、闪避、新角色、大决斗场、确定性、后台配置、手机横屏
python3 dev/test_run.py                  # v5.9 / v6.0：跑步、转身跑、急停、冲刺接跑、两种擂台纵深、镜头上抬和拉远、确定性、手机横屏
python3 dev/test_guard.py                # 专属键 · 磐举盾：格挡、盾反、破盾、盾击、盾推、立盾、确定性、手机按键
python3 dev/test_jump.py                 # 专属键 · 隼踏风：起跳、二段跳、蹬墙、空中招、反拆招、对空、确定性、手机按键
python3 dev/test_redesign.py             # 其余八人：蓄力、箭袋、过热、指令投、居合、影印、潮汐、节拍
python3 dev/test_puppet.py               # 专属键 · 傀缠丝：换手、缠丝结算与引爆、拆傀儡招、打傀儡、断线唤傀、收线、确定性、手机按键
python3 dev/sim_balance.py http://127.0.0.1:8765/index.html 12   # AI 对 AI 平衡统计（连段长度、拆招、终焉次数）
```

`dev/test_online.py` 会用 `dev/mock-supabase.js` 替换真实的 supabase-js，不需要联网，也不需要 Supabase 项目。
控制台里可以直接用 `window.DUANLIAN`：例如 `DUANLIAN.startMatch({mode:'cpu', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_01'})`，`DUANLIAN.simStep(inA, inB)` 手动推进一帧。
