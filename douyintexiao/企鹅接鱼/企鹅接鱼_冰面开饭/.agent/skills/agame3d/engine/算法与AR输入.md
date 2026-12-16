# 算法、小窗与 AR 输入

本篇涵盖不透明场景下的局部相机窗口（`camera-window.ts`）、人脸输入（`face-input.js`）、AMG 手部输入（`amg-input.js`）、AR 跟踪与展示验收（`ar-placement.js`），以及 `game.config.json` 中 `runtimeSmoke.tracker` 的无头试玩规范。仅触屏游戏无需读取本篇。

## 局部相机窗口：`camera-window.ts`

不透明模式下仍要露出一块实时画面时（左上角小窗、卡片里的人像、墙上的镜子），直接用 `src/runtime/camera-window.ts`（每次 `init` 覆盖，不要修改或自己重写）。它把 `tt.createAlgoTexture('aeOutput')` 包成 `THREE.VideoTexture` 挂在相机下。不能用纯色平面、静态图或 Canvas 假装实时相机；也不要改用 `tt.AlgoTextureType.Camera`（Desktop Preview 无数据源会黑屏）或 `portrait_segmentation_texture`。

窗口默认 `fit: 'contain'`（在 `span` 内按摄像头比例缩放）；固定比例才传 `fit: 'cover'`。想让窗口填满 `span`：`span.y = span.x * 视口宽 / 视口高 * 摄像头高 / 摄像头宽`。

```ts
const {
  createCameraWindow,
} = require("./runtime/camera-window.js") as typeof import("./runtime/camera-window");

scene.add(camera); // 窗口挂在相机下，相机必须在场景里
const cameraWindow = createCameraWindow(THREE, camera, {
  center: { x: 0.2, y: 0.83 }, // ViewUv，左下原点；避开宿主关闭钮和顶部保留区
  span: { x: 0.3, y: 0.3 },
  border: 0.012,
  borderColor: 0xffffff,
});
// 视口或 fov 变化后调 cameraWindow.layout(); 不再用时 cameraWindow.dispose();
```

- 画面白屏或只剩边框，通常是自己把底板/边框建在窗口前面：底板画在窗口后并让 `renderOrder` 小于窗口，标签放外侧；HUD 要盖在窗口上时设更大的 `renderOrder`（窗口默认 1000）。
- 窗口材质已关 tone mapping 和雾，不要在外面再改材质。
- 左右镜像或上下颠倒均以 smoke 实际画面为准再传 `mirror: true` / `flipY`。位置尺寸只用 ViewUv 和视口比例。

## 人脸输入

人脸统一经过 `face-input.js`，不要直接调 `tt.getFaceCount()` / `tt.getFaceBaseInfo()`。

```ts
const { createFaceInput } = require("./face-input.js");
const faceInput = createFaceInput();
const mouthLatch = createGestureLatch();
const MAX_TILT = 0.35;

const face = faceInput.update(dt).face;
if (!face) {
  // 没有脸：停止连续控制，提示把脸放进画面（独立世界目标仍继续游走）
} else {
  mouthLatch.update(face.actions.MOUTH_AH);
  if (mouthLatch.canAttempt() && tryFire()) mouthLatch.consume();
  tiltTarget = Math.max(-MAX_TILT, Math.min(MAX_TILT, face.head.roll));
  bloomTarget = face.expressionScores.HAPPY;
}
// resetRun() 里调用 faceInput.reset(); 需要以回合初姿态重定基准时调 faceInput.recalibrate();
```

按用到的通道声明 `dependencyInput.algorithm.capabilities`：

| 通道        | 字段                                                                       | 典型玩法                  | 声明                 |
| ----------- | -------------------------------------------------------------------------- | ------------------------- | -------------------- |
| 关键点 / 框 | `pointsUv`（106 点，常用 `46` 鼻尖/`43` 鼻梁/`98` 嘴/`16` 下巴）、`rectUv` | 鼻尖跟随、贴脸挂件        | `face_detection`     |
| 头部角度    | `head.yaw` / `pitch` / `roll`（弧度，相对自然姿态）                        | 歪头倾斜、转头转向        | `face_detection`     |
| 面部动作    | `actions.MOUTH_AH`、`EYE_BLINK` 等                                         | 眨眼、张嘴、点头、摇头    | 再加 `face_movement` |
| 表情        | `expressions.HAPPY` / `expressionScores.HAPPY`（0–1）                      | 笑一下触发 / 连续表情变化 | 再加 `face_emotion`  |

- 真实头部角度不能用面部动作布尔或鼻尖位置代替；其余字段在 `face.raw`。

## AMG 手部输入

手部统一经过 `amg-input.js`，不要直接调 `tt.getHandCount()` / `tt.getHandInfo()`：

```js
const { createThreeAMGInput } = require("./amg-input.js");
const handInput = createThreeAMGInput({
  enterFrames: 3,
  releaseFrames: 2,
  lostGraceFrames: 4,
  minScore: 0.25,
});

const hand = handInput.update().primaryHand;
if (!hand) {
  /* 停止连续控制 */
} else if (hand.stableGesture === "FIST") {
  /* 消费稳定后的互斥手势 */
}
// resetRun() 必须调用 handInput.reset();
```

- 单手玩法直接消费 `handInput.update().primaryHand`（已固定锁定主手 `id: 1`），**严禁自己保存 `selectedHandId` 再过滤 `hands.find(...)`**。
- `pointsUv`（21 点：`0` 手腕，`5/9/13/17` 掌指关节，`4/8/12/16/20` 指尖）元素可能为 `null`；「手的位置」取掌心 `hand.palmUv`。
- **捏合判定直接读 `Boolean(hand.pinched)`**（适配器已含动态迟滞与回缩阻尼），不要手写 `pointsUv[4]` 与 `pointsUv[8]` 距离比值。
- **近距手势抓取**：运动学锚点用 `(goal - anchor.position) / dt` 驱动，**严禁给 `anchor` 加位移速度上限**（限力只加在牵引负载约束上）。命中距离取 `goal`、`anchor.position`、锚点挂点到目标口的最小值，可抓半径 `reach >= 0.08m`（或可视高 6.5%），并留 `0.45s` 近距保持窗与 `0.50s` 捏合缓冲吸收手指回缩：
  ```ts
  const distance = Math.min(
    Math.hypot(goal.x - mouth.x, goal.y - mouth.y),
    Math.hypot(anchor.position.x - mouth.x, anchor.position.y - mouth.y),
    Math.hypot(
      anchor.position.x - mouth.x,
      anchor.position.y - RING_R - mouth.y,
    ),
  );
  if (!held && distance <= REACH) nearGrace = 0.45;
  if (!rejoined && pinched && !wasPinched && distance <= REACH * 2.5)
    pinchBuffer = 0.5;
  const eligible =
    distance <= REACH || (nearGrace > 0 && distance <= REACH * 1.6);
  if (!held && pinched && (!wasPinched || pinchBuffer > 0) && eligible) grab();
  ```
- `lostGraceFrames` 保持 `3–4`；`pointsUv` 已是左下原点 `ViewUv`，传给 `viewUvToWorldPlane` / `viewUvToPlane` 时**严禁再写 `1 - p.y`**；射线用 `handInput.toNdc(point)`，HUD 用 `handInput.toScreenPoint(point, width, height)`。
- 声明 capability：手部存在 `hand_detection`；关键点/包围框/左右手/旋转加 `hand_attribute`；`gesture` / `stableGesture` 加 `hand_gesture`。

## AR 跟踪与展示验收

AR 道具声明一种模式并设 `openCamera: true`、`presentation.cameraBackground: true`：`ar_surface_tracking`（`World`）、`ar_world_tracking`（`World3D`）、`ar_ceiling_tracking`（`Ceiling`）、`ar_orientation_tracking`（`Orientation`），沿用 PlaceAR 节点与 `content.AR`，复用 `./addons/ar-placement.js` 的 `createARPlacement` / `applyARCamera`：

```ts
const {
  createARPlacement,
  applyARCamera,
} = require("./addons/ar-placement.js");
const frame = tt.getARFrame();
if (frame?.enable && frame.trackStatus === tt.ARTrackStatus.Tracking)
  applyARCamera(camera, frame, trackingMode);
```

- AR 期间不用 `lookAt()` 覆盖 SLAM 投影。`World3D` 不做射线摆放/拖动；`World`/`Ceiling` 自动摆放后支持单指拖动（勿做双指）；`Orientation` 初始化前把道具放进相机前方可见位置（如 `(0, 0, -0.6)`）。无数据或丢失（`trackStatus === 2`）时必须隐藏物体。
- **AR 展示验收**：若用户明确只显示静态 AR 对象，声明一种 AR capability、`device.capabilities: []`，Contract 设为 `continuous_until_recording_stops` / `free_manipulation` / `continue_without_reset`，`actions: []`、`observe.keepInFrame: ["实际AR对象名"]`。无头检查仅使用隔离夹具测显示/丢失/恢复与相机同步，真实平面识别需在最终回复说明需真机验证。

## `runtimeSmoke.tracker`

声明了 `face_detection`、`hand_detection` 或 `body_detection` 时必填；纯追踪玩法的 `actions` 可为空，终局玩法需填 `successOutcome`。

```json
"tracker": {
  "kind": "face",
  "size": 0.3,
  "path": [
    {"at": 0, "x": 0.5, "y": 0.35, "face": ["HAPPY"]},
    {"at": 800, "x": 0.32, "y": 0.58},
    {"at": 1600, "x": 0.68, "y": 0.58}
  ]
}
```

- `kind` 只能是已声明的 `face`、`hand` 或 `body`；`at` 首帧必须为 `0`，严格递增且不超过 `60000`；`x`/`y` 为 `[0,1]` 屏幕比例（**原点左上**），`lost: true` 表示离开画面。
- 脸路径用 `face` 字符串数组（如 `["HAPPY"]`，最多 1 个情绪 + 可选动作），手路径用 `gesture` 字符串；支持头部姿态角 `yaw` / `pitch` / `roll`（弧度，左转/左倾/抬头为正；未填时按相对首帧 `x/y` 偏移自动换算）。
- 试玩在路径结束后再跑 4000ms，**末关键帧必须覆盖完整通关与恢复**（没有 `durationMs` 字段）；连续触发间距须大于前一次忙碌/冷却/超时上限，`trackerTransitions` 须对应到 `recentEvents` 的 `INPUT`。真机识别灵敏度仍在最终回复说明需真机试玩。
