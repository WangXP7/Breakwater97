# 烈港 ’97

打开 [index.html](index.html) 即可玩。这个单文件内含画面、程序和配乐，可以单独拷走。建议在桌面 Edge 或 Chrome 用 16∶9 横屏运行。浏览器第一次收到输入后才会播放声音。

1997 年，赤湾自由格斗大赛开播。转播信号正在撬动港底的封印。选一名拳手，穿过货港、夜市与广播塔天台，在月蚀之前找出失踪拳手的下落。

## 第一局

1. 在「拳手整备」中选陆骁、叶澜或岳磐，选择重招、绝技、超杀和信物。默认整备可以直接开打。
2. 选「街机闯关」和难度，按「出发参赛」。点击路线牌可自动走近，移动会取消。用键盘时，左右键选路线，E 或回车确认。
3. 第一站走左路，向对手靠近，按住 J 连击。站进金圈抢到加赛奖励，可以多学一招。红色预警将至时按 F，再按 J 反击。
4. 每区第 4 站有委托，第 8 站有商店或特训，第 9 站挑战擂主。三份线索可以解开另一种结局。落败或退赛后，声望可用于下一届的永久特训。

## 先练一场

标题页的「擂主对练」可以直接挑战三名擂主。选用当前整备的拳手和招式，固定为街头难度，开场有 100 斗志和两瓶汽水。每名擂主各有一项星标挑战。更快的成绩会保留此前获得的星标。对练不动闯关进度，也不消耗闯关的汽水、港币或声望。

| 擂主 | 拿到星标的办法 |
| --- | --- |
| 樊钊 | 红圈快满时格挡，接连击反击命中并获胜 |
| 卓鸦 | 迎着飞弹闪身，触发一次擦身并获胜 |
| 阎彻 | 避开冲击波，整场不喝汽水并获胜 |

闯关时，精准格挡或擦身后接连击命中对手，胜利多得 12 港币。每场只发一次。

## 操作与存档

| 按键 | 功能 |
| --- | --- |
| WASD | 在场地内八向移动 |
| 鼠标 / 左键或 J | 指向对手，按住连击，近距离自动锁敌 |
| Shift 或 F / 空格 | 格挡 / 闪身，可接反击或追击 |
| 按住 C / R | 加速跑动 / 重招破防 |
| 右键或 K / Q | 冷却绝技 / 斗志满 100 后释放超杀 |
| E | 分段喝汽水，首口前闪身取消不消耗 |
| B / M / Esc | 看本局整备 / 规划路线 / 暂停和退出 |

手柄和手机横屏布局见游戏内「出招指南」。触屏技能键会显示冷却，追击可用时连击键变色。本地存档包含当前关卡入口、已选强化、战绩、特训及声音选项。离线存档键为 `breakwater97:1`，网页存档键为 `liegang:97:1`。同一浏览器、同一网址下沿用原来的进度。另存一份上次有效的备份，对练纪录独立存放。如果另一个标签页先更新了存档，当前页会停止写入并提醒刷新。中途退出战斗会从这场开打前恢复。移动 HTML 路径、换浏览器或使用隐私浏览可能无法读取原进度。

## 继续修改

在项目目录运行下列命令。本机的开发依赖已装好，新环境解包后先运行 `npm ci`。直接改 `src` 和 `assets` 即可，构建会重新生成 `index.html`。

```powershell
npm run build
npm run build:web
npm test
npm run test:browser
npm run test:full
npm run test:duels
npm run test:devices
npm run test:figures
npm run test:web
node tests/ending.mjs
node tests/release.mjs
```

规则验证依赖 Node.js。浏览器回归使用 Playwright 与本机 Edge 的临时用户环境。`test:figures`、`test:web` 和 `tests/release.mjs` 依赖最近一次网页构建。`test:web` 仅在本机回环地址临时提供待发布文件，结束后关闭服务。

### 换人物或调动作

[原画](art/refit/sources) 和 [提示词](art/refit/prompts) 按头像、头部、服装、手臂、裤腿、护具分开。场上造型和头像共用 [人物图集](assets/cast.png)。[九人动作表](art/poses.png)、[招式对照](art/refit/techniques.png) 与 [精修说明](art/refit/plan.md) 可用于检查换装结果。仅调整姿势时修改 `src/fighters.js`，无需重新生成原画。

使用 `node scripts/pack-cast.mjs art/refit/sources .review/check-art` 生成图集，输出目录需为新路径。先检查切片和动作，再把产物 `cast.png`、`cast.json`、`master.json` 分别放到 `assets`、`src`、`art/refit`，完成两种构建并重跑测试。脚本依赖 FFmpeg 和 FFprobe。

网页发布时运行 `npm run build:web`，需要带 libwebp 的 FFmpeg。将新生成的 `dist` 目录作为站点根目录。网页版本独立加载场景和音乐，使用单独的存档键，并关闭测试入口。离线版仍用 `npm run build` 单独生成。

## 自动发布

推送到 `main` 后，GitHub Actions 的 **Publish game** 会在 Linux 上安装锁定版本的依赖、执行战斗与存档回归、构建网页、验证网页和素材、签名上传并校验线上版本。本机可以关机。修改请提交 `src/`、`assets/` 或构建脚本，单独修改仓库根目录的离线 `index.html` 不会改变线上内容。

工作流只给发布步骤传入 `GAME_PUBLISH_URL` 和 `GAME_SIGNING_KEY`。不要把密钥、账号名称或仓库地址加到游戏中。站点公钥用于验证签名，游戏内引用的资源使用内容摘要寻址。缺失素材或签名无效时不能切换版本。已打开的旧页面在刷新后加载新版本。

如需恢复旧版本，将修复或还原提交推到 `main`。如果只是网络问题，可以在 Actions 重试失败的运行，或从当前 `main` 手动运行 **Publish game**。站点拒绝用旧运行覆盖已上线的新版本。

| 想修改的内容 | 入口 |
| --- | --- |
| 人名、属性、流派、难度说明、路线表、委托、奖励、商店、特训 | [src/data.js](src/data.js) |
| 血量和波次、动作判定、破甲、追击、能量、敌人策略、任务目标 | [src/combat.js](src/combat.js) |
| 人物分层、关节、动作和比例 | [src/fighters.js](src/fighters.js) 与 [src/cast.json](src/cast.json) |
| 原画拆分、透明边缘、图集打包 | [scripts/pack-cast.mjs](scripts/pack-cast.mjs) |
| 擂主对练、挑战和计时 | [src/duel.js](src/duel.js) |
| 进度校验、备份和多页保护 | [src/profile.js](src/profile.js) |
| 触屏冷却和连击提示 | [src/touch.js](src/touch.js) |
| 预警、粒子、伤害数字、角色阴影、冲击和震屏 | [src/arena.js](src/arena.js) |
| 角色头像、血条、连击、冷却栏 | [src/hud.js](src/hud.js) |
| 菜单和文案 | [src/ui.js](src/ui.js) 与 [src/style.css](src/style.css) |
| 页面切换、委托结果、战斗入口、自动存档、选路和演出 | [src/main.js](src/main.js) |
| 输入映射和声音 | [src/input.js](src/input.js) 与 [src/sound.js](src/sound.js) |
| 封面、标题、赛场与配乐 | [assets](assets) |

调试时在文件地址后附加 `#test`，用 F2 显示场地边界、预警与角色锚点，用 `window.matchState()` 查看本帧状态。普通打开时不提供这个接口。当前只有三幅独立赛场背景，区内各站由敌群、任务、奖励和事件区分。详情见 [验证记录](REA.md)、[插画提示词](art/prompts.md) 和 [场地数据](art/map_bundle.v2.json)。
