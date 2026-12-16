# AGame 宿主

3D 游戏运行在像塑的 **GameComponent** 里，交付物是 `Assets/agame.gamebundle`，不是 `Assets/GameManager.ts`。初始化、打包和导入都走 `effect_house_toolbox` 的 `setupAGame`，不要手动拷 runtime `.js` 进工程根目录，不要用 `sceneOps` / `setupGameScript` / `compileProject`。

## 工程目录

`init` 在不会被资源扫描的工作目录中创建：

```text
Library/_agame_working_copy/
├── index.html
├── src/game.ts                  # 玩法、相机、物理与 Three UI 入口（require('./models.js')）
├── src/models.ts                # 独立 3D 模型、容器、道具与预合并原型雕刻模块
├── src/runtime/
│   ├── interaction-contracts.ts # 坐标、命中、手势、边界和材质合同
│   ├── view-projection.ts       # 追踪点/触点/贴图到场景尺寸的换算；每次 init 覆盖，不要修改
│   ├── camera-window.ts         # 局部相机窗口（仅不透明加小窗用），见「算法与AR输入.md」
│   ├── shape-kit.ts             # 造型库，见「造型库.md」；每次 init 覆盖，不要修改
│   └── visual-runtime.ts        # 灯光、背景、阴影与表现运动；每次 init 覆盖
├── types/
│   ├── effect-house-host.d.ts   # window / document / canvas / Canvas 2D；写 game.ts 前必读，不要编辑
│   ├── agame-runtime.d.ts       # Three.js r186 子集与 Experience 等（查 API 用 grep，禁止整读）
│   ├── cannon.d.ts              # 刚体物理 API
│   ├── three-ui.d.ts            # 屏幕 HUD、控件树与触摸 API
│   └── …                        # 其它宿主声明；查 API 搜 types/，不要搜 libs/ 或 agame-core.js
├── tsconfig.agame.json
├── game.config.json
├── game.json
├── amg-input.js                 # 手部输入适配，见「算法与AR输入.md」
├── face-input.js                # 人脸输入适配，见「算法与AR输入.md」
├── experience-runtime.js        # 可复现随机数与因果诊断，不要修改
├── config.json
├── agame-core.js
├── tempsdk.js
├── libs/three.js
├── libs/agame-adapter.js
├── libs/cannon.js               # 刚体物理，见「物理与接触.md」；不要修改
├── addons/loaders/GLTFLoader.js
├── addons/math/Octree.js        # 角色与关卡碰撞，配合 Capsule.js
├── addons/ar-placement.js       # AR 摆放与拖动，见「算法与AR输入.md」
├── addons/three-ui.js           # 屏幕 UI，见「HUD与文字.md」；不要修改
└── assets/                      # 贴图、模型、音频
```

只编辑 `src/game.ts`、必要的其他 `src/runtime/*.ts` 和 `game.config.json`。`game.js` 由 publish 编译生成，工作区里没有也不需要它。

## 必读约束

Three.js 版本是 **r186**，文件 `libs/three.js`（CommonJS，已降级到宿主能解析的语法）。不要引入 R3F、ESM 或另一份 Three.js，`publish` 会拒绝。模板的横向拖动、固定相机和示例方块只演示宿主接线，按本次需求替换。

- 入口先 `require('libs/agame-adapter.js');` 再 `const THREE = require('libs/three.js');`。
- 入口被当普通脚本求值，只注入了 `require`，**没有 `module` / `exports`**：`src/game.ts` 不写运行时 `import` / `export`，结尾顶层调用 `createGame();`。类型查询 `typeof import(...)` 可以用。
- 复用宿主 Canvas，不要 `appendChild` 新 canvas。
- 背景按 Brief `## 世界与镜头` 的「相机呈现」设置，见 [空间与输入.md](空间与输入.md#相机画面全屏透出或局部纹理)。`createPresentation` 只传 `config.presentation`，不在 `game.ts` 里另写一份呈现参数，也不再自己设 `scene.background`。
- 渲染器复用骨架的 `createRenderer(canvas, view)` 与 `createRendererPlan()`，避免重复换算。`setSize()` 传逻辑尺寸，DPR 只交给 `setPixelRatio()`；设 `outputColorSpace = THREE.SRGBColorSpace`。
- 启动失败（取不到 Canvas、渲染器创建失败、依赖初始化异常）直接抛出原始异常，不要吞掉继续跑——静默失败在预览里只表现为「只剩摄像头人物」。
- 世界坐标 `+Y` 向上。屏幕 HUD 用 `addons/three-ui.js`，世界内标签用 Three.js 精灵 / 文字纹理，不用 `sceneOps` 或 HTML 覆盖层。
- 可用 addon 包含 `GLTFLoader`、`PrecomputedPMREMLoader`、`ar-placement`、`Octree` 和 `Capsule`；没有后处理。`createPresentation` 默认加载随包的 Hamarikyu Bridge 黑白预计算 PMREM，每面 `128 × 128`，首帧等待 `visuals.environmentReady`；辉光用它返回的 `glow` / `glowStrip`，见 [材质与光照.md](材质与光照.md)。`.glb` / `.gltf` 来自项目已有资产，使用 `register_assets` 返回的包内路径，或通过 `visuals.modelSlot` 供用户在参数面板替换。

## `types/` 宿主声明

写或修改 `src/game.ts` 前先 Read `types/effect-house-host.d.ts`。它比浏览器 DOM 窄，且是编译期真相源：

- `HTMLCanvasElement.addEventListener` 只接受 `pointerdown` / `pointermove` / `pointerup` / `pointercancel`。
- `Window` / `Document` 几乎没有事件或 `hidden`；不要写 `window.addEventListener`、`document.addEventListener('visibilitychange')`。
- `CanvasRenderingContext2D` 有 `arc` / `lineTo` / `fillText` 等，没有 `ellipse`、`quadraticCurveTo`。
- Three.js `Path.ellipse` / `quadraticCurveTo` 在 `agame-runtime.d.ts`，不能当作 Canvas 2D API。

其它机制再查同目录声明：物理用 `cannon.d.ts`，Three / Experience 用 `agame-runtime.d.ts`。不要按普通网页或完整 `lib.dom` 习惯补 API。

## 工具

```json
{"tool_name": "setupAGame", "payload": {"action": "concept"}}
{"tool_name": "setupAGame", "payload": {"action": "init"}}
{"tool_name": "setupAGame", "payload": {"action": "check"}}
{"tool_name": "setupAGame", "payload": {"action": "publish", "gameName": "三维小游戏"}}
{"tool_name": "setupAGame", "payload": {"action": "smoke"}}
```

- `concept`：Brief 写好后，按 Brief 与锁定风格生成一张游玩中的代表帧，写入 `.agent/setting-image/设定图.png`，回执附图并返回 `conceptImage`。已有图时直接复用；视觉方向变化或用户要求重画时传 `refreshConcept: true`，用户意见原文放 `conceptFeedback`。传 `conceptBackground: true` 时在后台生成并立即返回，先去 `init` 和读资料，写场景视觉前不带该参数再调一次取图。它不阻塞 `init`，失败时按 Brief 文字继续。
- `init`：写入模板、声明和 SDK；已有 `src/game.ts` / `game.config.json` 时不覆盖它们。
- `check`：首版及每轮修复后先检查配置、类型、宿主结构与制作合同，再按 `runtimeSmoke` 跑一遍与 publish 相同的无头试玩，在 `playability` 中返回结果：`loopReached` 表示验收路径走通了核心循环，`wouldBlockPublish` 是 publish 会阻断的错误，`pathGaps` 是没走到的阶段。试玩结果只报告、不阻断 check，也不消耗修复次数。`wouldBlockPublish` 非空时把其中每一项改完再 check 一次；为空就直接 publish。`pathGaps` 只说明脚本路径没走到某个阶段：路径明显太短或时序不对时调一次，否则如实记录后继续；`NOT_RUN` / `HARNESS_LIMIT` 这类模拟限制同样如此。check 不导入，也不替代 smoke。同一 Brief 已 check 过后改了源码，可以直接 publish，它会重新签发凭证并完整重测；Brief 改变后必须重新 check。
- `publish`：把 `Assets/` 根目录的 PNG 拷进 `assets/` → 严格类型检查和宿主合同检查 → 记录静态诊断 → 编译 → 无头试玩（见 [门禁与修复](门禁与修复.md)）→ 打包、导入、挂上唯一的 GameComponent。成功后在同一次调用里自动执行 `smoke`。
- TypeScript 源码按自身目录写普通相对 import/require；publish 会在最终包中校验完整本地模块图并改写为 AGame 包根路径。不要手写打包后的根路径，也不要使用动态 `require(variable)`。缺失依赖分别返回 `AGAME_TS_LOCAL_MODULE_MISSING` 或 `AGAME_TS_DYNAMIC_REQUIRE_FORBIDDEN`，不会进入 Preview 等待超时。
  - 改完任何源码都要重新 publish，预览里才是新包，之前的 smoke 结论也随之失效。
  - 可加载 `.png`、`.glb`，以及带齐 `.bin` 和贴图的 `.gltf`。导入 `.glb` 时包内仍是 `.glb`；导入 `.gltf` 时包内仍是这份 `.gltf` 和它旁边的文件。缺文件或压缩格式列在回执的 `unsupportedAssets` 里。
  - 拷贝 PNG 不等于已使用，`src/game.ts` 仍要加载 `assets/<key>.png`。
- `smoke`：publish 成功后自动执行，只在环境或夹具失败、源码未变时单独调用。按 `runtimeSmoke.actions` 在真实 Preview 里录一段，采集初始 → 空闲 → 交互后三张画面，检查画面是否变化并与空闲窗口对照，同时扫描运行时报错。只有触摸、拖动的路径里，`wait` 合计超过约 12 秒时按比例压缩（完整时长已由无头试玩走过）；含手势视频或跳时的路径按原时长播放。未超过空闲窗口仅产生归因警告，见下文。结果写入 `.agent/agame/runtime-smoke.json`；有概念图时回执附带 `conceptComparison`，按 [engine 第 6 步](SKILL.md) 对照一次。
  - `experience-runtime.js` 的事件目前到不了编辑器日志，smoke 暂不按事件判定；事件供无头诊断使用，真实画面和操作结果仍需直接检查。
  - 启动阶段出现 `TypeError` / `ReferenceError` / `SyntaxError` 会立即停止，`runtimeDiagnostics` 里有错误码、消息和栈。
- 预览只剩摄像头人物：先看层次里有没有 Game → GameComponent，再看日志里启动阶段的第一条异常。
- 场景里只能有一个 GameComponent；`Assets/` 中只保留最终 `.gamebundle`，不要放 AGame 源码。

## 宿主全局

GameComponent 在入口执行前注入全局 `canvas` 对象；可用表面以 `types/effect-house-host.d.ts` 为准。入口顶层不得声明同名函数、变量、类、namespace 或导入别名，否则宿主对象与作者绑定会冲突。保留模板的 `getHostCanvas()`；函数内部需要短名称时可用局部 `canvas` 参数或变量，顶层引用使用 `hostCanvas` / `renderCanvas` 等明确名称。`setupAGame check` 和 `publish` 会在编译前以 `AGAME_HOST_GLOBAL_SHADOWED` 拒绝顶层冲突。

## `index.html` 契约

1. `<canvas id="gameCanvas"></canvas>` 出现在可执行脚本之前。
2. 第一个可执行脚本是同步加载的 `./tempsdk.js`。
3. 不要在 HTML 里加载 `agame-core.js`、`libs/agame-adapter.js` 或 `game.js`。

## 开拍启动与录制复位

加载后先初始化 3D 场景、渲染待机画面并在 HUD 显示一句含“开拍后…”的本局简短玩法提示，**禁止在加载时直接调用 `resetCurrentRun()` 开局或推进跑酷/计时/生成**。等 `tt.onEffectEvent` 收到录制开始（`args` 前两项为 `2200, 1`）时立即隐藏该提示并开启或复位本局；收到停止录制（`[2200, 0]` 或 `[2200, 2]`）时回到待机态：

```js
function attachRecordingLifecycle(enterStandby, startOrResetRun) {
  enterStandby();
  if (typeof tt === "undefined" || typeof tt.onEffectEvent !== "function") {
    startOrResetRun();
    return;
  }
  tt.onEffectEvent(function (event) {
    let args;
    try {
      args = JSON.parse(event.args);
    } catch (error) {
      return;
    }
    if (!Array.isArray(args) || args[0] !== 2200) {
      return;
    }
    if (args[1] === 1) {
      startOrResetRun();
    } else if (args[1] === 0 || args[1] === 2) {
      enterStandby();
    }
  });
}
```

整个生命周期只注册一次。待机态（`!recordingStarted`）下 `tick()` 只渲染场景，不推进物理、计时、障碍或胜负判定；`startOrResetRun` 清计时器、输入和本局对象并调用 `experience.startRun("RecordStart")` 与 `experience.ready(...)`。

## 循环、暂停、销毁

```js
function tick(time) {
  const dt = previous === 0 ? 0 : Math.min((time - previous) / 1000, 0.05);
  previous = time;
  // …
  requestAnimationFrame(tick);
}
```

- 全局只有一个循环拥有者；停止时 `cancelAnimationFrame`，不要靠 `playing` 标志空转。
- 暂停时停止逻辑和输入推进，清掉按住、拖动和手势状态；恢复后 `previous = 0` 重建时间基准，等新的输入。
- 相机与 HUD 按本次构图和最远操作位置布局；要求人物同框时才避让对应脸/手区域，不把所有独立世界都固定成“脸在上、游戏在下”。

## 因果互动闭环

每个游戏都实现 `game.config.json` 的 `experienceContract`，但不要求都有 WIN / LOSE：

```text
输入 → 可验证状态变化 → 可观察结果 → 恢复 / 继续 / 结束
```

```js
const { createExperienceRuntime } = require("./experience-runtime.js");
const experience = createExperienceRuntime({
  seed: "stable-game-seed",
  maxEvents: 160,
  contract: config.experienceContract, // config 来自 game.config.json；省略时运行时自己读取
});

function enterStandby() {
  state.recordingStarted = false;
  // 待机态：恢复初始场景姿态，显示本局简短玩法提示，不调用 startRun / ready
}

function resetRun() {
  state.recordingStarted = true;
  experience.startRun("RecordStart");
  // 复位玩法对象和输入，隐藏待机提示
  experience.state("PLAYING");
  experience.ready({ target: "target-1" });
}
```

无头试玩靠这些事件判断玩法有没有走通，漏调或未等录制开始（`[2200, 1]`）就在加载时直接调用会被判成 `NOT_STARTED`；publish 不通过扫描调用点推断玩法是否成立：

| 方法                           | 何时调用                                                                  | 何时必需                     |
| ------------------------------ | ------------------------------------------------------------------------- | ---------------------------- |
| `startRun(reason)`             | RecordStart（`[2200, 1]`）开局或局内重开的第一行                          | always                       |
| `ready(details)`               | RecordStart 复位完成、进入可操作状态（加载待机态不调）                    | always                       |
| `state(name)`                  | 状态机切换                                                                | always                       |
| `input(kind, details)`         | 每次有效输入；连续拖动只在开始/结束或跨越阈值时记，不要每个 `touchmove` 都打点 | always                       |
| `effect(kind, details)`        | 输入造成的状态或画面变化；连续拖动/跟随只在有意义的位移阈值记一次，禁止每个 `touchmove` 都打点 | always                       |
| `sample(metrics)`              | 开局后固定抽几次且在 `renderer.render()` 之后调用，至少含对象数和当前帧三角形数；不要每秒反复采样 | always                       |
| `renderReady(details)`         | 首帧渲染完成后一次                                                        | always                       |
| `boundsSample(bounds)`         | 算出可视边界后一次                                                        | always                       |
| `recover(kind, details)`       | 输入释放、检测丢失、局内重开或补充目标                                    | always                       |
| `progress(value, details)`     | 目标推进一档                                                              | `objective_progress`         |
| `escalate(level, details)`     | 难度升一档                                                                | `timed_escalation`           |
| `cycle(kind, details)`         | 每完成一次「变化 → 恢复 → 再次可操作」                                    | `transformation_cycle`       |
| `complete(outcome, details)`   | 真实规则终点                                                              | `terminal_on_rule`           |
| `gesturePhase(phase, details)` | 稳定手势进入 / 保持 / 释放                                                | 声明了 `hand_gesture`        |
| `hitAttempt(hit, details)`     | 每次命中判定，无论中没中                                                  | 用了 `hitTestScreenPoint()`  |
| `random()`                     | 所有随机生成                                                              | always，禁止 `Math.random()` |

### 恢复发生在这一局之内

- 所有 `recoveryPolicy` 都要求不停止录制就能回到可玩，`restart_round` 指局内重开。RecordStart 回调里的 `resetRun()` 只算开局，`runtimeSmoke` 路径要把局内恢复走一遍。
- 有终局的玩法每条路径都要走到 WIN / FAIL / 中性完成，包括玩家不操作和内容用完，见 [运动与反馈](运动与反馈.md#自动推进与终局门控)。世界在推进而这一局永远结束不了时，publish 会报 `AGAME_BEHAVIOR_ROUND_STALLED`。
- 有终局的玩法走到 WIN / FAIL 后要有回程（点结算画面重开，或停留几秒自动重开），在回程上调 `recover()`。结算画面冻住是缺陷。
- 不要补一个不对应实际行为的 `recover()`，也不要伪造胜负。

## 状态切换、跨局隔离与资源释放

### 对象身份

会生成、回收、复用或移除的对象带稳定 ID（如 `userData.index`），按 ID 查找当前目标、计分对象、被抓对象。不要用数组下标当身份，`shift()` / `splice()` / `filter()` 之后下标会指向另一个对象。

### 过渡状态要真的离开

过关停留、结算停留、复活倒计时在 `tick` 里倒计时，到点分支的**每一条路径**都要么切到下一状态、要么重设计时器（`experience.state()` 只记日志，不改你的状态变量）。让「进入新状态的函数」自己负责切状态：

```ts
const loadLevel = (index: number): void => {
  // …搭场景…
  state.levelIndex = index;
  state.status = "PLAYING";
};
```

漏掉会每帧重复执行：多关卡连跳到「全部通关」，刷怪每帧刷一只。

### 跨局隔离

每个异步请求绑定发起它的局次：每局一个自增 `runToken`，回调先比对再写状态。复位时取消定时器、延迟反馈和补间。

### 资源释放

RecordStart 会反复重开，泄漏按录制次数累加。**`scene.remove()` 只断开父子关系，不释放 GPU 资源。**

- 会反复创建和回收的对象（对象池、被消灭的实体、特效、文字纹理），移除时 `geometry.dispose()`、`material.dispose()`、`texture.dispose()`。
- `resetRun` 释放上一局创建的对象，不能只 `remove` 就重新 `new`。
- 同类对象共享几何体和材质，只由创建者释放。
- `renderer.dispose()` 不级联场景资源；材质释放也不释放它引用的贴图。宿主提供的 `canvas`、生命周期监听与宿主级服务由宿主管理，游戏重开或卸载时不得销毁它们。

### 交付自检与 Brief 关系

- 实现侧特别检查：普通开局稳定、持续操作后目标 ID 正确、多次复位后对象数和 draw call 不持续增长。复位清除旧输入、速度、临时约束、计时器和异步回调，保留需求内应延续的进度。
- 对象、世界、状态机、Experience Contract、终局规则和视觉素材来自 `Assets/design_brief.md`。

## `game.config.json`

| 字段                                  | 取值                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| `renderMode`                          | **必填，固定为 `"napi"`；**                        |
| `gameDescription.gameName`            | 中文名                                                                          |
| `gameDescription.orientation`         | 默认 `portrait`                                                                 |
| `gameDescription.thirdPartyLibraries` | `["three"]`                                                                     |
| `openCamera`                          | **必须 `true`**                                                                 |
| `experienceContract`                  | 三个正交策略，见下表                                                            |
| `presentation`                        | 背景、相机透出、tone mapping、雾、阴影；见下文                                  |
| `runtimeSmoke.actions`                | 最多 128 个交互动作；纯 tracker 玩法可为空，见下文                              |
| `runtimeSmoke.tracker`                | 脸 / 手 / 身体操控游戏的无头试玩路径；规范见 [算法与 AR 输入](算法与AR输入.md#runtimesmoketracker) |
| `runtimeSmoke.successOutcome`         | `terminal_on_rule` 必填；必须与成功时的 `experience.complete(outcome)` 完全一致 |
| `runtimeSmoke.observe`                | 无头试玩要测量的对象，至少一项，见下文                                          |
| `dependencyInput.device.capabilities` | 使用触控时为 `["touch"]`，否则为 `[]`                                           |
| `gamePlayConfig`                      | **聚焦实用二创参数，不为凑数破坏视觉或场景**（① 独立单体 3D 模型、2D 图标与音效，禁把地面/迷宫墙体/跑道做成 `model`；② 核心配色；③ 待机提示、结算标题与按钮文案，禁给图标数字读数强加设定图没有的前缀字符串；④ 核心玩法数值与开关）。每项必填 `type`、`value`、`updateMode: "live" \| "reload"`（`model` 另必填 `transformUpdateMode`）与简短中文 `displayName`（普通 `<=6` 字，`model` `<=4` 字），规范见 [参数有效性](参数有效性.md) |

`openCamera: true` 只表示宿主打开相机，全屏透出见 [空间与输入.md](空间与输入.md)，局部小窗见 [算法与 AR 输入](算法与AR输入.md#局部相机窗口camera-windowts)。

### 实时参数

新生成的普通参数默认 `live`（`model`/`audio` 资源替换用 `reload`，`model` 变换默认 `live`），具体模式规则与 Brief 对齐见 [参数有效性](参数有效性.md)。运行时通过 `createGamePlayConfig(config, bindings)` 订阅 43100 参数事件立即更新运行变量、材质、UI 或模型变换，销毁时调用 `live.dispose()`：

```ts
const {createGamePlayConfig} = require('./runtime/gameplay-config.js') as typeof import('./runtime/gameplay-config');
let speed = configNumber(gameplay.runSpeed, 8);
const live = createGamePlayConfig(config, {
  runSpeed: (value: number) => {speed = value;},
  standbyText: (value: string) => {if (!state.recordingStarted) standbyLabel.set({text: value});},
});
```

- 模型对象池用 `slot.createInstance()` 保留插槽绑定；颜色修改现有材质（用顶点色时同步更新 buffer）；结构参数同步当前对象与后续生成规则。export 时会把当前调参值写入包内配置。

### `presentation`

模板直接消费下面的配置，`game.ts` 不要另写一份。`openCamera` 控制宿主输入，`cameraBackground` 控制是否透出相机，取值按 Brief 的「相机呈现」：透明、半透明为 `true`，不透明为 `false`（见 [相机画面](空间与输入.md#相机画面全屏透出或局部纹理)）。实际渲染与 Brief 不一致时 check 报 `AGAME_BEHAVIOR_CAMERA_HIDDEN`。

```json
"presentation": {
  "background": 15068660,
  "cameraBackground": true,
  "toneMapping": "pbr-neutral",
  "exposure": 2.19,
  "whitePoint": 1.13,
  "pixelRatio": 1,
  "shadows": true,
  "shadow": {"radius": 4.5, "intensity": 0.71, "opacity": 0.3},
  "lighting": {
    "key": {"color": 16776954, "intensity": 1.64, "position": [-2.82, 15, 11.08], "target": [0, 0, 0]}
  },
  "environment": {"path": "assets/textures/equirectangular/default.pmrem.rgb9e5.agpm.bin", "intensity": 1.36, "rotationY": 0.40142572795869574}
}
```

可选 `fog: {near: 12, far: 40}`，按实际场景调整。`toneMapping` 省略时默认 `"pbr-neutral"`，使用 Three 的 `NeutralToneMapping`；显式 `"neutral"` 关闭 tone mapping，显式 `"aces"` 使用 ACES。`exposure` 对应 `renderer.toneMappingExposure`，默认 `2.19`，须为有限非负数，`neutral` 下不应用；项目自定义的映射后线性白点增益 `whitePoint` 默认 `1.13`，pixel ratio 默认 `1`。阴影默认开启 `THREE.PCFShadowMap`、1024 × 1024 贴图；`shadow.radius` 对应 `light.shadow.radius`，默认 `4.5`（调参建议 `0–32`），`shadow.intensity` 默认 `0.71`，`shadow.opacity` 对应接影材质 `ShadowMaterial.opacity`，默认 `0.3`。`shadowRadius` 另表示阴影相机的世界范围，默认 `5`，按场景范围调整。显式配置优先，材质 opacity 在首次呈现时应用，后续实时修改不会逐帧重置。默认主光颜色 `#fffefa`（十进制 `16776954`）、强度 `1.64`、位置 `[-2.82, 15, 11.08]`、目标 `[0, 0, 0]`；环境强度 `1.36`、Y 旋转 `0.40142572795869574` 弧度。`lighting` 仅通过 `key` 设置单方向主光，省略的字段保留上述默认值：

```json
"lighting": {
  "key": {"color": 16776954, "intensity": 1.64, "position": [-2.82, 15, 11.08], "target": [0, 0, 0]}
}
```

`visualImplementation` 已废弃，不再填写或扫描源码验证映射。

### Experience Contract

| 维度                | 合法值                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| `sessionEndPolicy`  | `terminal_on_rule`、`bounded_by_recording`、`continuous_until_recording_stops`        |
| `progressionPolicy` | `objective_progress`、`timed_escalation`、`transformation_cycle`、`free_manipulation` |
| `recoveryPolicy`    | `restart_round`、`respawn_target`、`restore_object`、`continue_without_reset`         |

三个维度必须都填。玩法存在明确的胜利、通关、累计目标或“完成后庆祝并开新局”时，使用 `terminal_on_rule`；自动开新局是恢复路径，不会把终局玩法变成 `transformation_cycle`。`transformation_cycle` 只用于没有胜负终点、每次变化本身就是结果的持续玩法。运行时接线见上文「[因果互动闭环](#因果互动闭环)」。

### `runtimeSmoke.actions`

玩法写完后由本 skill 按实际可交互位置填写（Brief 只给验收路径）。模板里是空数组；交互游戏没有有效 tracker 时保持为空会让 publish 失败。仅显示 AR 对象的例外见下节。

- 只允许 `touch`、`drag`、`wait`、`switch_gesture_video`、`seek_to_time`；不要写 `reset_preview`、开停录制、截图或暂停。
- **坐标是 `[0,1]` 屏幕比例，不是像素**。`touch` 用 `x` / `y`；`drag` 用 `x1` / `y1` / `x2` / `y2`，`steps` 1–100（默认 10），`durationMs` (0, 5000]（默认 300）；`wait.ms` (0, 30000]；`seek_to_time.timeMs` 非负。
- 点选或拖放 3D 对象时，不凭世界坐标或构图目测填写 `runtimeSmoke` 坐标。用当前相机把实际对象中心投影到 NDC，再换成左上原点坐标：`x = (ndc.x + 1) / 2`、`y = (1 - ndc.y) / 2`；拖拽终点同样由实际轴位或落点投影得到。对象初始位置、相机或布局变化后必须重算。
- 触控动作要声明 `touch`；手势视频要声明 `hand_detection`，每次切换后用 `seek_to_time` 推进。`seek_to_time` 只拖手势视频，不推进游戏时间；要等到 tracker 路径的某个时刻，用 `wait`。
- 自由操控或持续玩法至少两次有效交互，覆盖「作用 → 恢复 → 再次作用」；终局玩法要走到 `successOutcome` 对应的 COMPLETE；循环玩法要走完一次真实 CYCLE、恢复，并在恢复后再次产生由输入导致的 EFFECT。
- 有终局的，把局内重开也编进去，最后一步落在重开后的可玩画面上（停在静止的结算画面会让交互窗口比空闲窗口更安静）。
- 关卡、解谜类要真的解开第一关，publish 会继续跑几秒看能否正常进入下一关。推箱子每一步推动写成一个 `drag`，步间留 300–500 ms `wait`。
- **包含多批次随机生成或随机初始布局的玩法用 `experience.ready({ target, smokeHint })` 校准 `runtimeSmoke`**（单目标或确定性空间操作玩法直接按对象投影坐标填写，无需 `smokeHint`）：由于 `experience.random()` 在每次 `startRun` 时重置为同一固定种子，使用 `experience.random()` 生成局内内容的玩法可在 `resetRun()` 生成完毕后，将当前种子计算出的前序可解目标状态（如目标时刻与对应可控坐标）放入 `experience.ready({ target: '...', smokeHint: [...] })`。`setupAGame check` 回执会在 `playability.smokeHint` 中直接返回该数据，供精确编写 `runtimeSmoke.actions`。

```json
{
  "commandType": "drag",
  "params": { "x1": 0.3, "y1": 0.55, "x2": 0.7, "y2": 0.55, "steps": 12, "durationMs": 400 }
}
```

> 脸/手/身体操控的 `runtimeSmoke.tracker`、以及只显示静态 AR 对象的「AR 展示验收」，见 [算法与 AR 输入](算法与AR输入.md)。

smoke 的两档结论：
- 交互窗口画面完全没动 → `[AGAME_VISUAL_EFFECT_MISSING]` 硬失败；
- 动了但没明显超过空闲窗口 → `[AGAME_VISUAL_EFFECT_UNATTRIBUTED]` 警告，照常通过，不要为此排查或重发。

### `runtimeSmoke.observe`

publish 在服务端跑 staging 包（9:16 竖屏，注入触摸和模拟的脸 / 手 / 身体），按这里的名字找对象，测量它们画在屏幕上的位置。

按最终实现判断运动所有权，不从题材或主角造型反推：主体世界坐标持续前进用 `self_motion`；主体稳定、道路和障碍整体后移用 `world_scroll`；没有持续单向位移则不写 `heading`。`object` 和 `front` 必须对应实际可见对象。

```json
"observe": {
  "subject": "player",
  "controlResponse": {
    "property": "screenPosition",
    "axis": "horizontal",
    "driver": "face"
  },
  "solids": ["player", "crate_*", "wall_*"],
  "keepInFrame": ["wall_*"],
  "anchors": [{"object": "tracked_visual", "follows": "face"}],
  "heading": {"object": "subject", "front": "front_marker", "movement": "self_motion"},
  "collisions": [{"event": "obstacle_hit", "objects": ["player", "obstacle_*"]}]
}
```

| 字段                          | 声明什么                                                                         | 测什么                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `subject` + `controlResponse` | 可见受控对象，以及 `touch` / `face` / `hand` / `body` 驱动的 `screenPosition` 轴 | 自动对比正常、静止、镜像输入；正常输入必须区别静止，镜像必须产生反向响应 |
| `solids`                      | 不能互相穿过的实体                                                               | 按渲染几何占据检测持续交叠；不能只凭整体包围盒推断凹形接触               |
| `keepInFrame`                 | 必须完整留在画面内的对象                                                         | 几乎整局看不见即阻断发布（`SUBJECT_UNSEEN`）                               |
| `anchors`                     | 贴在脸 / 手 / 身体上的对象；把追踪点摆进场景的游戏必填                           | 追踪目标移动时，对象在屏幕上的位移方向和距离要跟上                       |
| `heading`                     | 逐字段复制 Brief 的「行进朝向合同」                                              | 按声明的运动所有权取相对位移，并验证 `front` 位于行进方向                |
| `collisions`                  | `experience.effect()` 的碰撞事件名及两侧对象                                     | 事件触发时两侧渲染包围盒必须实际接触                                     |

- 名字匹配 `name` 或 `userData.index`，`*` 是通配符；声明对象必须存在，工具会在运行窗口内另行采样其可见状态。失败回执的 `observedObjects` 给出声明对象在真实无头回放中的世界坐标起点、终点和范围，用它核对输入路径、目标位置与物理轨迹，不凭感觉反复调参。
- 同一种碰撞事件可能来自多个重复对象时，`collisions[].objects` 使用与事件语义一致的通配名（如 `obstacle_*`），不要固定到任意一个实例。先让渲染对象达到真实接触，再发 `experience.effect()`；不要在同一帧发事件前隐藏、移走或缩放任一碰撞对象，至少保留到下一帧再进入消失或复位表现。
- 只声明真实存在的关系：只有输入控制对象屏幕位置才写 `subject` + `controlResponse`。原地旋转、缩放、节奏、答题或表情驱动不为满足探针增加平移；按真实机制选择 `keepInFrame` 等观察项及 Experience 事件。不要复制模板占位对象。
- `solids` 不放触发区、光束、粒子或同一物体的装饰子件。`keepInFrame` 不用于长道路、地板或允许裁切的环境。几何占据和包围盒诊断都有精度边界；随机划动和镜像输入也未必属于该玩法的有效动作。遇到诊断先核对实际屏幕、对象用途与输入状态，再修有证据的原因。
- `controlResponse.axis` 必须是 tracker 路径实际变化的轴，路径在该轴至少跨越 `0.05`。
- `anchors[].object` 必须是可见 mesh 或包含可见几何的 group，不能指向只有 position 的空锚点。
- 屏幕 HUD 使用 Three UI 的控件树，不填世界对象观察项；世界内标签的叠加层归属同一个命名 Group。
- `{"movement":"static"}` 表示验收窗口内不存在主体相对世界的持续单向位移，不写 `heading`；`self_motion` 表示位移由主体承担；`world_scroll` 表示多个环境参照物相对稳定主体形成方向一致的整体位移。单个独立对象的运动、旋转、缩放、形变和短暂位移均不能推导行进语义。
- `self_motion` / `world_scroll` 的 `object`、`front`、`movement` 必须与 Brief 完全一致。
- 模板里的 `"subject": "subject"` 是占位方块；位置控制玩法替换为实际对象，否则改用适用的观察项，不能保留无关探针或删除全部观察项。

### `capabilities`

**只能填运行时 ID，不能填中文名**（中文名不报错，但算法不会启动）：

| 分组        | 合法 ID                                                                                                                                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `device`    | `touch`                                                                                                                                                                                                                                                                                          |
| `algorithm` | `face_detection`、`face_movement`、`face_emotion`、`face_attribute`、`hand_detection`、`hand_attribute`、`hand_gesture`、`body_detection`、`portrait_segmentation_texture`、`depth_texture`、`ar_surface_tracking`、`ar_world_tracking`、`ar_ceiling_tracking`、`ar_orientation_tracking` |
| `audio`     | `audio_beat_detection`、`audio_sound_event_detection`、`audio_keyword_detection`、`audio_keyword_detection_chinese`、`audio_keyword_detection_pinyin`、`audio_keyword_detection_english`、`audio_pitch_detection`、`audio_volume_detection`、`audio_onset_detection`、`audio_spectrum_detection` |

未使用的 `algorithm` / `audio` 容器保留，`capabilities` 为 `[]`。人脸、手部与 AR 对应的 capability 见 [算法与 AR 输入](算法与AR输入.md)。

## 门禁与修复

check / publish 回执出现阻断码时，读 [门禁与修复](门禁与修复.md)：哪些码阻断、哪些放行，以及每个码怎么修。

同一会话最多 3 次阻断失败 attempt。只相信 `setupAGame` 返回的 `repair.attempt` / `repair.maxAttempts` / `repair.exhausted`。最后一次 attempt 只剩 `RUNTIME_ERROR`、`NOT_STARTED` 以外的阻断码时，publish 把它们放进 `released` 照常导入，按 `released` 处理。`repair.exhausted=true` 或 `AGAME_REPAIR_EXHAUSTED` 时停止自动修复，以 blocked 结论向用户报告保留的 failure/evidence；只有用户明确要求继续，下一次 publish 才传 `resetRepairBudget: true`。修复必须保留 Brief、`experienceContract` 和真实玩家因果。

禁止用以下方式绕过门禁：

- timeout fallback、`causalCondition || elapsed` 或“超时强制进入下一状态”；
- 伪造 `progress` / `cycle` / `complete`，无真实交互时推进分数、轮次或成功；
- 放宽命中/成功条件、删除 `runtimeSmoke.observe`、改弱 `experienceContract`；
- 为消除单个错误破坏既有状态转移、锚点映射或 idle/lost 行为。
- 使用 `@ts-nocheck`、`@ts-ignore`、`@ts-expect-error` 或显式 `any` 掩盖类型错误。

当前 bundle 的 `smoke` 为 passed，并做完 smoke 回执里的一次概念图对照后，即可完成任务。`task_done` 会校验当前 bundle 的 smoke 是否通过；源码或 Brief 改过后要重新 publish → smoke。
