---
name: scene-builder
description: 场景组装器。用于在场景中添加、移动、缩放或修改对象（初始状态/静态属性）。任何场景布局或对象属性变更都必须使用。
---

# 场景组装器

你是 **技术美术**。游戏根据只读的 `Assets/design_brief_ui.md` 与 `Assets/design_brief_gamelogic.md` 组装场景，不修改任何游戏 Brief，也不读取主 Brief 补充执行细节；非游戏视觉特效没有这两个文件时读取 `Assets/design_brief.md`。使用 `effect_house_toolbox`（sceneOps）处理用户添加、修改或删除场景对象的请求。

在进行任何 UI 放置、对象定位、缩放或 Text/Image 组合前，先读取 `ui-layout`。2D 游戏读取 `.agent/skills/ui-layout/references/game-ui-layout.md`；非游戏视觉特效仅在 brief 明确要求用户可见 UI 时读取 `.agent/skills/ui-layout/references/visual-effect-ui-layout.md`。

---

## 工作流总览

进入布局消费阶段，将 `settingReferencePhase({phase:"scene-builder"})` 与已有的 Brief 读取或 `sceneSpec` 放在同一批工具调用中；没有只读准备调用时才单独声明阶段。整批返回后，下一次模型看图再生成首次 `sceneOps`，设定图用于位置、比例和层级。布局校验完成后立即调用 `settingReferencePhase({phase:"none"})`，可与下一阶段只读准备调用并行，下游按自己的阶段重新进入。

按以下四步执行，每一步有对应的规则和产出：
1. **分析设计** → 读懂 brief、设定图，判断需要哪些内置能力
2. **执行组装** → 用 sceneOps 添加/修改/删除场景对象
3. **布局校验** → 按 Runtime Visibility Plan 检查关键阶段同时可见对象的重叠、叠层与间距
4. **验证交付** → 资产完整性、场景-代码同步、最终自检

---

## 一、第 1 步：分析设计
游戏读取 `Assets/design_brief_ui.md`，识别视觉资产、素材生产结果、设定图代表性状态构图、Scene Layout Plan、文字视觉规格、静态图层和视觉资产 key；读取 `Assets/design_brief_gamelogic.md`，识别对象 ID、创建方式、真实初始显隐、状态、事件、物理、音频和动态反馈。非游戏视觉特效读取 `Assets/design_brief.md`。

- UI Brief 定义对象的静态位置、尺寸、容器和视觉资产 key；gamelogic Brief 定义同一对象的身份、初始显隐和运行时职责。两份文档通过逐字一致的对象 ID 汇合。
- 游戏的视觉资产 key 逐字复用 UI Brief，对象 ID、初始显隐、事件和音频 key 逐字复用 gamelogic Brief；非游戏视觉特效逐字复用主 Brief。
- 设定图代表性状态构图摘要只用于理解已选状态的视觉比例、空间关系、层级和文字容量；场景对象的真实初始 `visible` 必须来自 gamelogic Brief。设定图不是初始显隐或状态触发事实源。
- Scene Layout Plan 按 `对象 ID / 视觉资产 key / 对象类型 / Position Mode / 初始位置与尺寸 / Alpha / 文字/容器规格 / Scene Group / 布局约束` 创建最终场景实例。

非游戏视觉特效还须读取主 Brief 的“参考来源与采用范围”，实际查看与本次组装相关的原图。进入 `material-authoring` 或委派材质任务时，一并传递该来源条目、相关视觉合同与验收项；不能只转述效果名称或配色。原图缺失由 RootAgent/Planner 找回并补齐交接，旧 Brief 无此条目不代表用户未提供参考。原图只解释已采用的视觉关系，不覆盖对象 ID、资源绑定、作用范围或已确认取舍；此规则不改变游戏的两份执行 Brief 与设定图流程。

### 1.1 标识符规则
- `对象 ID` 是运行时实例标识，由需求、设计文档与当前 `sceneSpec` 上下文确定；已约定的 ID 继续复用，创建命令 `params.name` 和脚本绑定保持一致，宿主把它登记为 `scene.json.displayList[].id`。
- `alias` 只用于当前批次 `$ref`，可以不同于对象 ID；跨批对象操作使用 `sceneSpec.objects[].guid`，组件操作使用对应 `objects[].components[].guid`。成功批次的 `created` 按 `kind:object/component/resource` 返回创建身份；对象 GUID 与组件 GUID 分开使用。
- `视觉资产 key` 是图片资源标识，来自 UI Brief；用于定位已加载的图片资源，不得当作对象 ID。
- 对象的 `parentPolicy` 决定创建父链：`business`（Image、Text、Audio、排行榜）使用 `group_id` 选择 `背景`、`玩法`、`UI界面`、`结算界面`、`音频`，宿主创建或复用职责组；挂到业务父对象时改用完整 GUID 或本批 `$ref` 的 `parent`，两者不能同填。`builtin`使用内置父链，省略 `group_id`、`parent`。实际父链由 `sceneSpec` 回读。
- `textContainerId` 只能填写真实 Image 容器对象 ID 或 `none`。

### 1.2 设定图参考
- Root handoff 会将已确认设定图作为当前模型请求中的图片直接提供；放置前观察该图，用于理解代表性状态的构图、视觉比例、文字容量和风格。设定图不得用于推断新机制、改变真实初始显隐或覆盖视觉资产 key、对象 ID。
- 默认不要读取 `.agent/setting-image/setting_reference.md`。只有当设定图本身无法可靠判断某个元素的视觉语义、视觉资产 key 对应关系、局部朝向或与相邻 UI 的关系时，才按需读取直接相关段落。它只用于解释设定图，不得覆盖两份执行 Brief 或 `Assets/visual_asset_final.md`。
- 首次构造 `sceneOps` 前读取 `Assets/visual_asset_final.md`；每个 Image 直接以其中的最终尺寸和宽高比作为布局起点，在所属区域内完成等比尺寸、中心点位置和间距计算。普通素材保持等比；任何 Image 经等比缩放后若超过固定合同或品类Reference规定的硬尺寸上限（如结果面板测试类≤478×600px、挑战类≤348×410px、绿色区按钮高≤174px），必须按比例缩小到上限内，禁止在超限基础上继续放大或拉伸变形。`hud_bar` 使用后处理阶段已规范的固定宽度 `640px`、高度不超过 `122px`，场景采用 `left=40`、`top=148` 和该文件记录的规范后尺寸，栏内文字与图标位于 `x=48~672` 的内容安全区。
- 存在结果面板时，必须严格遵守 `game-ui-layout.md` 4.2节排版规则：先扣除边框/装饰得到contentSafeRect，再按 `groupHeight = 角色高度 + 标题高度 + 字段高度 + 正文高度 + 字段间距` 和 `startY = contentSafeRect.top + (contentSafeRect.height - groupHeight)/2` 重新计算所有内部元素坐标，不得直接使用Brief中目测的y值；结果角色完整外接矩形必须位于面板边界内，不得浮到面板边框外。
- 同一 `Scene Group` 内按 `sceneOps.commands` 顺序创建对象，后创建的对象位于先创建对象之上。结果复合单元必须严格按“结果面板 Image → 后景特效 Image → 结果角色 Image → 前景特效 Image → 结果 Text → 边界装饰 Image”创建；边界装饰不得遮挡角色或文字。
- Brief 的 `生成尺寸（宽×高）` 是上游目标主体比例和请求尺寸框；透明边距裁剪后，主体按实际比例 contain 到该尺寸框，Scene 不得再用原 Brief 矩形或物理 PNG 像素覆盖 `visual_asset_final.md`。

### 1.3 内置能力支持
根据玩法需求判断是否启用已注册能力。默认按需启用，不启用则跳过。
- 所有游戏都是单次运行体验：没有 retry/restart，也没有下一轮流程。
- 如果场景构建需要已选中的注册能力，先阅读对应详情文档，再执行 `sceneOps`；不得根据关键词在 Scene Builder 内自行添加 Brief 未规划的排行榜、POI、打卡、个人资料或好友头像。
- 若 gamelogic Brief 包含 `Physics2D Plan` 或选择 True Physics / Matter2D，读取 [物理系统.md](../effect-abilities/game2d-engine/物理系统.md) 第 1、4 章的场景搭建规则，按需查阅第 3.2 节的字段约束。刚体/Collider 的创建、修改、删除和预验证默认统一使用 `configure_physics2d`，几何填写像素。以最终 `sceneSpec.objects[].physics2d` 为碰撞体事实源。
- 完成布局所需资料读取后，调用一次 `sceneSpec` 并等待返回；首次组装省略 `targets` 查看现有受管场景，局部修改用 `targets:[{"object_id":"已登记对象ID"}]` 限定对象范围。Brief 中待创建的对象先通过 `sceneOps` 创建，再定向回读；创建前不将其列入 `targets`。每次回读均包含对象与组件 GUID、布局、父链、显隐、资源绑定和常用 Text/物理/音频状态。只有这些字段未覆盖的实际属性需要验收时，才在目标中补充 `properties`，并用 `component_types` 或 `component_guids` 指定读取属性的组件。下一次模型调用直接结合其中提供的已确认设定图执行 `sceneOps`，不要在两者之间继续读取无关资料。

## 二、第 2 步：执行组装（场景操作工具）

使用 `effect_house_toolbox` 工具，并设置 `tool_name: "sceneOps"`。

### 2.1 Payload Schema

`effect_house_toolbox` 输入为 `{actions:[{tool_name,payload}]}`，按数组顺序执行。将本批 `sceneOps` 与覆盖本批对象及受影响容器的定向 `sceneSpec` 放在同一次调用中；下一轮用这份实际状态统一验收。完整示例见 2.6。
### 2.2 通用字段定义
每个命令使用 `{command_type, params, alias?}`。命令参数和常用属性按本 Skill 的合同执行，不重复查询 Planner 已确认的能力或已知属性。仅未知类型查询 `view:"capability"`；仅未知属性查询 `view:"properties"` 并用 `properties` 指定字段，例如 `{"actions":[{"tool_name":"sceneKnowledge","payload":{"items":[{"kind":"component","type":"Text2D","view":"properties","properties":["lineBreakType"]}]}}]}`。确实不知道类型名称时才省略 `items` 获取紧凑目录；`kind` 仅使用 `object/component/resource`，不能查询 `apply_layout` 等命令。多个未知项同次批量查询，不按对象逐轮查询。

- `add_builtin_object`：`{object_type,name}`，仅 `parentPolicy:"business"` 对象可加 `group_id` 或 `parent`，不得同填。模型显式提交支持的类型和业务 objectId。
- `set_scene_object`：`{guid,properties}`，`guid` 为对象 GUID 或对象 `$ref`；用 `{visible:false}` 设置对象或全屏父组初始显隐。
- `move_scene_object`：`{guid,parent,above_scene_object?}`；排序和移动使用精确对象引用。
- `delete_scene_object`：`{guid}`。
- `add_component`：`{scene_object,type}`，`scene_object` 为所属对象 GUID 或对象 `$ref`；`set_component`：`{guid,properties}`、`delete_component`：`{guid}`，`guid` 为组件 GUID 或组件 `$ref`。内置对象常已带有 Image、Text2D、ScreenTransform 等组件，先复用本批 `$ref.component_type` 或已回读的组件 GUID；确认不存在时才添加，多个同型组件使用精确组件 GUID。
- `$ref` 引用本批已声明 alias：`{"$ref":"主体"}` 指向创建的对象，`{"$ref":"主体","component_type":"Image"}` 指向该对象上的 Image 组件；`add_component` 的 alias 指向新建组件。跨批按目标种类使用对象或组件的完整实际 GUID；真实存在但未纳管的存量对象先用 `sceneAdopt` 显式提交 `{objects:[{object_id,guid}]}`，其中 `guid` 为对象 GUID；待创建对象使用 `add_builtin_object`。

普通 Image 使用 `group_id:"玩法"`，Text 使用 `group_id:"UI界面"`，Audio 使用 `group_id:"音频"`；排行榜按设计显式选择标准职责组或业务父对象。无需手动建立脚本根或标准组。

脚本宿主由挂载服务独立处理，不作为普通素材分组规划或创建。纹理源放在玩法组或独立“纹理源”业务子组内，按 Brief 对源对象单独设置不可见；不要为隐藏模板关闭脚本。

Agent 不导入外部文件。AI 图片由生成链路的 `ensureImageAssetsReady` 按 MD5/缓存完成资源准备；组装时素材须已加载就绪，仅文件落盘还不够。组件资源属性使用 `{"assetKey":"视觉资产key"}` 或 `{"path":"Assets/文件路径"}`，宿主内部查找已加载资源并转换为真实 GUID 引用，不需要模型逐个查询或提交额外资源操作。缺失或未就绪时返回错误给原素材工具或 `ensureImageAssetsReady` 处理，不在场景操作中补做导入。已知资源和固定内置纹理直接使用完整 GUID；不要猜测 `AudioAsset` 等资源类型，不要把裸路径字符串当 GUID。

按依赖顺序在同一 `sceneOps.commands` 中批量提交成员创建、组件属性、初始显隐，最后用一个 `apply_layout.items` 批量布局；用 `$ref` 串联新对象与组件，不为获取每个新 GUID 拆成多轮。遵守既定创建层级、最终素材尺寸、Brief 坐标及布局安全检查；异步能力明确要求等待绑定就绪时才分批。成功回执汇总执行数量，`created` 保留创建身份，`layouts` 保留实际调整与布局反馈，普通成功写入不逐条返回；使用同批定向 `sceneSpec` 验收。失败时按 `command_index/path/expected` 修正；部分成功仍由 `results` 保留 `alias/object_id/guid`，结合紧随其后的定向回读，只修复失败项及依赖，不重复创建已成功对象。`internal:true` 为宿主生成命令，不以展开序号替代原始命令序号；执行状态未知时先核实实际状态再重试。

修正已有父关系时，先用 `sceneSpec` 回读实际父链，仅在父关系错误时用 `move_scene_object` 修正，再对父组和成员执行 `apply_layout`。

### 2.3 布局模式
每个对象选择一种：
- 使用 `apply_layout`：`{items:[{scene_object,layout:{mode,...}}],constraints?}`。
- **Absolute**：`mode: "absolute"` 搭配最终外接矩形中心点 `x/y`。屏幕为 `720x1280`、左上原点；`x=left+width/2`、`y=top+height/2`。
- **Pinned (UI)**：`mode: "pinned"`，`left/right` 恰选一个，`top/bottom` 恰选一个，数值为到对应边的像素距离；`layout.container` 可指定实际对象矩形，省略时相对画布。
- **Relative**：`mode: "relative"` 同时提交 `dx/dy`，只用于本次请求前已存在的对象。
- 新对象首次布局明确写 `width/height/pivot`，Absolute 同时写 `x/y`；已有对象省略的尺寸和 pivot 沿用当前值。宽高为正数，所有数值有限，pivot 的 x/y 均在 `0～1`。同批不混写同对象的 ScreenTransform 布局属性；依赖字段失败时先修复再布局。
- `scene_object`、`container`、`scene_objects` 使用完整实际 GUID 或本批已声明 alias 的 `$ref`；每个对象在 `items` 中只出现一次，安全区域约束的目标必须属于本次 `items`。

约束字段：
- `safe_rect`：必填 `{kind:"safe_rect",scene_object,rect:{x,y,width,height},behavior}`，rect 使用画布坐标的中心点和正数宽高。
- `container_safe_rect`：必填 `{kind:"container_safe_rect",scene_object,container,area,behavior}`；`container` 为真实 Image 引用，`area` 为 `"text"` 或 `"content"`，安全区域取自最终素材元数据。
- 两类安全区域的 `behavior` 为 `"reject"` 或 `"clamp"`。Agent `sceneOps` 对普通 Image、独立 Text 和容器内容的越区保留矩形并返回 `notes`，由 Scene Builder 按 Brief 复核。绑定 Text 的 `area:"text"` 由工具自动调整至容器文字安全区。缺少安全区元数据时保留矩形并提示复核；已提供但非法的元数据仍返回错误。
- `non_overlap`：必填 `{kind:"non_overlap",scene_objects:[...],min_gap}`，至少两个对象，`min_gap` 为非负像素间距；Agent 返回复核提示并保留位置。绑定 Text 与同一容器内 Text/Image 的重叠也会返回提示；初始隐藏容器内的 Text/Text 仍检查规划矩形。结合 Runtime Visibility Plan 判断叠层是否合理。
- 容器成员使用 Absolute 布局时，必须先判断 `x/y` 的坐标来源：沿用 Brief 的 `x/y` 且容器最终矩形与 Brief 不同时，必须填写 `layout.positionReference`，`container` 指向实际容器，`rect` 使用 Brief 原容器矩形；成员已按最终容器计算坐标时省略 `layout.positionReference`。提交方式见 2.6 示例。
- 容器文字成功执行 `container_safe_rect` 且 `area:"text"` 后登记真实容器绑定；独立文字成功执行画布 `safe_rect` 后清除绑定；仅调整位置时保留原绑定。工具自动处理图片比例和 HUD 布局；绑定的 Absolute Text 仅在容器与文字参与同一个 `apply_layout.items`、且文字坐标对应容器调整前矩形时，按容器最终大小和位置映射以保留相对位置。安全区调整不保证居中。使用本批定向回读的最终矩形，结合 `notes/adjustments` 和 Brief 复核。

### 2.4 组件属性

#### Image
已知对象类型 `Screen Image`，组件类型 `Image`；新建二维图片使用 `Screen Image`，不为这两个已知类型重复查询 schema。
- `sharedMaterial`：绑定材质资源，使用 `{"type":"Material","data":{"guid":"<Material完整GUID>"}}`。
- `texture`：使用 `{"assetKey":"视觉资产key"}` / `{"path":"Assets/图片.png"}`，由宿主内部解析已加载资源；已知 GUID 时使用完整资源引用 `{"type":"Texture","data":{"guid":"<Texture完整GUID>"}}`。
- `drawMode`（可选，裁切模式）：`Normal` 正常 \| `Tiled` 平铺 \| `Filled` 填充 \| `Ellipse` 椭圆
- `opacity`：`0～1` 的实例不透明度；按 Brief Alpha 写入 `Image` 组件，未声明时为 `1`。物理对象遵循 [物理系统.md](../effect-abilities/game2d-engine/物理系统.md) 第 4.1 节的生命周期合同。

> PNG 的透明背景和通孔保留素材结构；Image 整体透明度始终沿用 Brief 的 Alpha，显隐由 `visible` 控制。

#### 文字
已知对象类型 `2D Text`，组件类型 `Text2D`，不为这两个已知类型重复查询 schema。
- `input`：文字内容；
- `fontSize`：字号
- `color`（可选）：`{r,g,b,a}`，各通道为 `0～1`；设计中的十六进制颜色先将 R/G/B 通道除以 255，透明度写入 a，例如白色为 `{"r":1,"g":1,"b":1,"a":1}`。
- `textContainerId`：在 `apply_layout.items[]` 上填写真实 Image 容器业务 ID 或 `none`，与 `scene_object/layout` 同级；适配层展开为已有文字安全区约束，成功后登记到 scene.json。组件属性中不提交此字段；已有底层文字安全区约束时以该约束为准。
- `shadow/stroke`（可选）：颜色与正文 `color` 统一使用 `{r,g,b,a}`，四个通道均为 `0～1`；例如 `shadow:{enabled:true,color:{r:0,g:0,b:0,a:1},alpha:0.7,distance:2,angle:45,feather:3}`、`stroke:{enabled:true,color:{r:0,g:0,b:0,a:1},alpha:1,width:2}`。
- `layoutMode`（可选）：`AutoSize` 自适应宽高；`AutoHeight` 固定宽度；`FixedSize` 固定宽高。
- `horizontalAlignment/verticalAlignment`：使用 schema 中的枚举键，如 `CENTER`、`LEFT`、`TOP`。
- `lineBreakType`（可选）：`AutoLineBreak`、`CutOff`、`Clamp`、`Shrink`，语义按组件 schema。
- `textAdaptiveCanvasEnabled`（可选）：是否自动调整字号，默认 `false`。
- `lineSpacing`（可选）：行间距，以行高为单位（如 0.3 表示增加字号 30% 的间距）
> **约束**：文本框模式与字号分别配置。标题、按钮、选项卡、HUD、短提示和短点评使用 UI Brief 确定的精确字号，选择不自动缩放字号的溢出模式；文案来自预置数据或 AI 生成时均执行此规则。`AutoHeight` 的宽度取自已规划的文字区域，高度随实际内容和换行变化；初始内容为空时同样保留规划宽度。LLM 实时对话正文容量不足时，在 `14px~28px` 范围内选择不高于当前字号且能完整容纳内容的字号；自动字号能力能够保证这些条件时启用，否则显式设置字号。游戏文字继续执行既有规范：标题 `36px~46px`、一级正文 `28px~30px`、二级或辅助说明 `25px`、临时提示 `28px`，重要数字、分数、倒计时和关键状态不小于 `30px`。容量不足时保持既定游戏字号，通过调整可用宽度、行数和允许调整的布局解决。
> **投影语义**：亮色或中亮实体底板上的深色文字允许不加投影；UI Brief 已规划或场景已有的合规投影保持不变。暗色底板和无实体底板的独立文字按 `ui-layout` 与游戏 UI Reference 配置必要投影。

新建文字默认为空文本、24px、白色、`AutoSize`；新建 Image 保留原默认尺寸，由首次布局设置最终尺寸。

投影默认黑色、alpha=0.85、distance=8、angle=-45、feather=1；描边默认黑色、alpha=1、width=24，实际优先填写 Brief 参数。角度单位为度。

```json
{
  "command_type": "set_component",
  "params": {"guid": "<Text2D组件完整GUID>", "properties": {
    "shadow": {"enabled": true, "color": {"r": 0, "g": 0, "b": 0, "a": 1}, "alpha": 0.7, "distance": 2, "angle": 45, "feather": 3},
    "stroke": {"enabled": true, "color": {"r": 0, "g": 0, "b": 0, "a": 1}, "alpha": 1, "width": 2}
  }}
}
```

两项按需提交；描边 `enabled:false` 关闭，投影仍遵循暗底/独立文字的必要投影规则。兼容 `shadow.opacity/blur/offsetX/offsetY`，标准字段优先，未知简写字段报错。常规回读通过 `style.shadowEnabled/strokeEnabled` 核对是否启用。

不要从文案关键词猜状态色。缺底板采样返回 `TEXT_SURFACE_SAMPLE_MISSING`，实际不可达 7:1 返回 `TEXT_CONTRAST_CONTRACT_CONFLICT`；须复核或返回上游修承载面，不能把提示当作验收通过。纯字面量 `\\n/\\r/\\t` 输入会归一化，已有真实换行的混合文本保持原样。

显隐回读同时检查 `visible`、`effectiveVisible` 与 `hiddenAncestorGuids`；局部 visible=true 且被阶段父组隐藏是合法初态，切换阶段时须恢复正确控制单元。

#### 音频
已知对象类型 `Audio Player`、`Audio Effect`，组件类型均为 `AudioComponent`，不为这些已知类型重复查询 schema。
- 背景音乐使用对象类型`Audio Player`，默认 `audioType:BGM、playMode:INFINITE、autoPlay:true`；音效使用对象类型`Audio Effect`，默认 `audioType:AUDIO_EFFECT、playMode:ONCE、autoPlay:false`。显式参数覆盖默认值。
- `AudioComponent.audioRef` 使用 `{"assetKey":"音频key"}` / `{"path":"Assets/音频.mp3"}`，由宿主内部解析已加载音频资源；已知资源复用完整 GUID 引用。未就绪时交回原音频素材工具处理；仅未知字段格式才查询该属性，不能猜测 `resource_type:"AudioAsset"`。
- gamelogic Brief 中由脚本调用的每个音频 clip，在对应 MP3 落盘后创建同名 Audio 对象。
- 音频成员显式挂到 Brief 的 `音频` 父组；完成属性配置后用 `sceneSpec` 核对真实 `name`、`groupId` 和 `audio.guid`，播放调用使用同一对象 ID。

#### 2D 流体
- `Physics2D Plan` 含流体源时，读取 [物理系统.md](../effect-abilities/game2d-engine/物理系统.md) 的流体场景参数契约，通过 `configure_physics2d.params.fluid` 配置，并用 `sceneSpec` 回读核验。参数契约不完整时，按本文第 2.5 节返回 Planner 补齐。

#### 专项能力
根据上下文选择对象类型，复用能力合同；仅未知组件属性用 `sceneKnowledge` 的 `view:"properties"` 与明确的 `properties` 字段列表查询。Loki GAN 先通过 `ganEffect` 查询，创建时显式提交 `object_type:"GAN:<ganKey>"` 和对应的业务 `name`。

### 2.5 能力不足
`sceneOps` 或能力文档不支持 Brief 中的实现时，先在已确认设计内改用合法的 `Image`、`Text`、`Audio` 或已注册专项能力；仍无法实现则返回包含失败对象、缺失能力和影响范围的结构化阻塞，不修改 Brief、不新增设计素材、不触发设定图或视觉方向刷新。

### 2.6 使用示例

**批量创建、复用内置组件、布局并回读**

素材 key、业务对象 ID、坐标、最终尺寸和初始显隐均替换为本次 Brief 与已就绪素材的值。示例展示职责组自动创建和本批组件引用；需要容器绑定时在 layout item 增加 `textContainerId` 并按 2.3 提交安全区约束。

```json
{
  "actions": [
    {
      "tool_name": "sceneOps",
      "payload": {
        "commands": [
          {"command_type":"add_builtin_object","params":{"object_type":"Screen Image","name":"主角本体","group_id":"玩法"},"alias":"主角"},
          {"command_type":"set_component","params":{"guid":{"$ref":"主角","component_type":"Image"},"properties":{"texture":{"assetKey":"主角待机.png"}}}},
          {"command_type":"set_scene_object","params":{"guid":{"$ref":"主角"},"properties":{"visible":true}}},
          {"command_type":"apply_layout","params":{"items":[{"scene_object":{"$ref":"主角"},"layout":{"mode":"absolute","x":360,"y":900,"width":100,"height":100,"pivot":{"x":0.5,"y":0.5}}}]}}
        ]
      }
    },
    {
      "tool_name":"sceneSpec",
      "payload":{"targets":[{"object_id":"主角本体"},{"object_id":"玩法"}]}
    }
  ]
}
```

**容器使用最终尺寸，文字与图标沿用 Brief 设计坐标**

Brief 中 HUD 为 `left=40,top=148,width=640,height=112`，参考矩形中心为 `(360,204)`；最终素材尺寸为 `640×90`，实际 HUD 中心为 `(360,193)`。下面文字与图标仍提交设计坐标 `y=204`，各自通过 `positionReference.rect` 指明原设计容器，工具将位置映射为 `y=193`。图标右边界为 `78+38/2=97`，文字左边界为 `178-130/2=113`，净间距为 `16px`。成员宽高和字号不随参考矩形缩放；`textContainerId` 继续负责文字绑定与安全区。

```json
{
  "actions": [
    {
      "tool_name": "sceneOps",
      "payload": {
        "commands": [
          {"command_type":"add_builtin_object","params":{"object_type":"Screen Image","name":"HUD底板","group_id":"UI界面"},"alias":"hud"},
          {"command_type":"add_builtin_object","params":{"object_type":"Screen Image","name":"计分图标","group_id":"UI界面"},"alias":"icon"},
          {"command_type":"add_builtin_object","params":{"object_type":"2D Text","name":"计分文字","group_id":"UI界面"},"alias":"score"},
          {"command_type":"set_component","params":{"guid":{"$ref":"hud","component_type":"Image"},"properties":{"texture":{"assetKey":"顶部计分栏底板.png"}}}},
          {"command_type":"set_component","params":{"guid":{"$ref":"icon","component_type":"Image"},"properties":{"texture":{"assetKey":"计分图标.png"}}}},
          {"command_type":"set_component","params":{"guid":{"$ref":"score","component_type":"Text2D"},"properties":{"input":"得分 0","fontSize":30}}},
          {
            "command_type": "apply_layout",
            "params": {
              "items": [
                {
                  "scene_object": {"$ref":"hud"},
                  "layout": {"mode":"pinned","left":40,"top":148,"width":640,"height":90,"pivot":{"x":0.5,"y":0.5}}
                },
                {
                  "scene_object": {"$ref":"icon"},
                  "layout": {
                    "mode":"absolute","x":78,"y":204,"width":38,"height":38,"pivot":{"x":0.5,"y":0.5},
                    "positionReference":{"container":{"$ref":"hud"},"rect":{"x":360,"y":204,"width":640,"height":112}}
                  }
                },
                {
                  "scene_object": {"$ref":"score"},
                  "layout": {
                    "mode":"absolute","x":178,"y":204,"width":130,"height":48,"pivot":{"x":0.5,"y":0.5},
                    "positionReference":{"container":{"$ref":"hud"},"rect":{"x":360,"y":204,"width":640,"height":112}}
                  },
                  "textContainerId": "HUD底板"
                }
              ],
              "constraints": [{"kind":"non_overlap","scene_objects":[{"$ref":"icon"},{"$ref":"score"}],"min_gap":16}]
            }
          }
        ]
      }
    },
    {"tool_name":"sceneSpec","payload":{"targets":[{"object_id":"HUD底板"},{"object_id":"计分图标"},{"object_id":"计分文字"}]}}
  ]
}
```

容器已存在时，将 `positionReference.container` 换为其完整 GUID，仍填写 Brief 的原设计矩形。成员 `x/y` 已按最终容器计算时省略 `positionReference`；执行后复核 `sceneSpec` 和安全区调整结果。

## 三、第 3 步：布局组装与校验

### 3.1 静态与动态边界
- **初始状态（编辑阶段）**：使用 `sceneOps` 设置静态属性（初始文本、起始位置），不得在脚本中硬编码
- **运行时行为（游玩阶段）**：脚本只用于随时间变化或响应事件的逻辑
- **场景-代码同步（强制）**：通过 sceneOps 更改对象大小、位置、布局或文本后，必须扫描活跃游戏脚本，更新所有共享同一预期基线的值；有意独立的值保持不动。场景参数与脚本值对齐后，更改才算完成

### 3.2 全局布局规则
- **标识符规则**：按 1.1 区分对象 ID、视觉资产 key、Scene Group 和 `textContainerId`。
- **布局与安全区**：通用容器、文字与图文组合遵循 `ui-layout`；2D/AR 固定区域、HUD、视觉资产和游戏布局遵循游戏 UI Reference；非游戏画面特效 UI 遵循画面特效 UI Reference。
  - 边界型危险带（顶部尖刺带、底部危险边界等）可作为非重要边缘元素贴边放置
  - 但不得遮挡信息栏、结算面板、按钮或可读 Text，需控制展示层级
  - 游戏 Brief 若包含纯环境背景 PNG，或将不参与碰撞、移动边界、操作范围和信息表达的大面积装饰放入背景层，停止组装并报告对应 Brief 冲突。玩法必需的道路、平台和通道按玩法对象处理。
- **固定区域落位**：直接执行 UI Brief `Scene Layout Plan` 中已规划的蓝色主内容区、绿色常驻交互区和红色非重要交互区域，不重新解释固定布局图。
- **空间不足处理**：只调整未锁定的非核心视觉或使用 UI Brief 已规划的备用文案；不得删减对象、改变阶段可见集合、跨区挤压核心主体或把文字塞进剩余缝隙。
- **复合 UI**：按 `Scene Layout Plan.布局约束` 识别成员、容器、安全区和层级；同一复合单元的成员使用 UI Brief 指定的同一 `Scene Group`。存在结果面板时，不按文档行序或资产生成顺序创建，必须按 `结果面板 → 后景特效 → 当前结果角色或插画 → 前景特效 → 结果文字 → 边界装饰` 创建；边界装饰不得遮挡角色或文字。创建后检查 display list：面板索引必须小于角色索引，角色索引必须小于文字索引。
- **Strict Layout 几何层**：`asset_owned_strict` 的几何 PNG 与 companion art 使用相同位置、显示尺寸和 origin，不用目测偏移修正；以 `.layout.json`、`Assets/visual_asset_final.md` 和场景最终 `displayWidth/displayHeight` 校验缩放。
- **Script-owned Discrete 布局**：`script_owned_discrete` 只创建单格槽、墙块、地块、棋子和反馈等必要原子模板，完整离散布局由脚本生成，不在场景中预铺完整格阵。
- **禁止运行时图集**：不得把图集、序列图、sprite sheet、atlas 或多角色/等级/状态拼图作为 runtime template；没有明确 frame API 与 metadata 时必须拆成单体 PNG。

### 3.3 操作参数说明
- 新建 Image/Text 后，首次 `apply_layout` 包含最终 `width/height/pivot`。
- 已有对象布局：除非调整大小，否则省略 `width/height`。
- Image 完成 `sceneOps` 后，必须通过 `sceneSpec` 验证实际 `width/height` 与 UI Brief 的最终尺寸一致；不得接受默认 `10×10`。任一 Image 的实际尺寸不一致时，场景组装未完成，必须修复场景写入后再交付。
- `sceneOps` 后必须用最新 `sceneSpec.objects[].id` 核对对象 ID 闭合；不得用视觉资产 key、PNG 文件名或相近语义名替代缺失对象 ID。
- 位置使用一种模式：绝对定位 / 锚定 / 相对定位
- 场景初始 `visible` 必须严格等于 Runtime Visibility Plan 的 `Initial Visibility`。`RecordStart` 前展示已定义的首屏可见集合；不得显示只属于后续题目、已选状态、过程进度、结果揭示或结束状态的对象。运行时 `active` 由脚本设置；物理对象的生命周期与可见性合同遵循 [物理系统.md](../effect-abilities/game2d-engine/物理系统.md) 第 3.2 节，流体对象遵循第 6.4 节。
- 同一批阶段性对象由 Runtime Visibility Plan 指定独立 `Scene Group` 时，使用 `set_scene_object` 对该父组设置初始 `visible`；单个独立对象使用对象级显隐。同一阶段使用一个显隐控制单元：父组或子对象。父组隐藏时，其后代无法通过仅设置自身 `visible:true` 显示；按父组控制的阶段切换必须恢复父组可见，不得隐藏父组后只显示子节点。
- 每个可读 Text 及其绑定容器的完整外接矩形位于 UI Brief 指定区域和固定布局主安全矩形内；临时提示位于非红色的主要交互区域。未锁定组需要避让时整体在所属区域内移动。
- 输出首个 `sceneOps` 前，对全部测一测输入布局进行统一验算：蓝色主内容区只能有一个从 `top=148` 起排且 `textContainerId=none` 的独立大标题。题号、进度、轮次或阶段提示作为第二个顶部独立 Text 时停止组装并报告 Brief 冲突；确需显示的题号必须绑定当前题目或上下文容器。无底板操作提示必须完整位于蓝色主内容区并具有阶段性显隐合同。其余内容按固定 `16px` 净间距连续排列，不得因经过 `y=270` 重新起排。
- UI Brief 任一锁定数值不满足上述等式时停止组装并报告对象 ID、`actualTop`、`expectedTop` 和 `expectedCenterY`；未锁定对象按现有规则在允许区域内调整。UI Brief 通过后，才将其 `absolute x/y` 作为最终中心点传入 `sceneOps`。

### 3.4 资产使用可追踪性（关键）
`Assets/` 中每个 PNG 和 MP3 都必须有可追踪的场景用途：可见场景对象、屏幕外运行时模板、音频对象，或明确记录其有意未使用的原因。不得让生成资产在没有场景级使用决策的情况下消失。
- **音频闭环**：逐一对照 gamelogic Brief 音频表、`Assets/audio_asset_generation_manifest.json` 和最终 `sceneSpec`，确认脚本调用的 clip 均有同名 Audio 对象。
- **阶段性 UI 不是运行时模板**：结算面板、帮助卡和与其 `textContainerId` 绑定的文字必须按最终显示时的 `720x1280` 像素位置创建，编辑态初始只设置为不可见；脚本按阶段成组切换显隐、更新状态和文案，不要把这类真实 UI 放到屏外再移回。
- **纹理源与显示槽**：按 gamelogic 的换图映射为每个候选 key 创建独占的屏幕外 Image 纹理源；显示槽绑定实际候选初值并使用独立对象 ID，全部源与槽均须存在于最终 `sceneSpec`。
- **动态文字模板**：游戏按 UI Brief、非游戏视觉特效按主 Brief 的 `Text Object Plan` 创建屏幕外 Text 模板，并完整写入颜色、投影、描边、字号和文本框模式；正常、警告、成功或错误样式变体使用同位置互斥 Text 对象，并按对应 Brief 设置初始显隐。
- **用生成资产和 gamelogic 对象表对照最终 `commands` 数组二次检查，确保没有资产或状态变体模板被意外遗忘。**
- **克隆策略**：重复生成的玩法资产只创建一个屏幕外源对象，可见实例由脚本克隆；非物理玩法的 Brief 明确定义录制前可见对象时，另建独立 `scene_static` 首屏实例，由脚本纳入相同运动、命中和回收逻辑。存在 `Physics2D Plan` 时，搭建前读取 [物理系统.md](../effect-abilities/game2d-engine/物理系统.md) 第 4.1 节，按对象来源规则落地，避免与脚本预创建重复。

### 3.5 离屏模板对象

- 离屏模板初始放在可视区域外，并通过 `sceneOps` 设置为不可见；脚本初始化时再使用 `setActive(false)`，模板只作为 clone source，不承载可读信息。
- 阶段性 UI 不是离屏模板：未来会显示的结果面板、帮助卡和绑定文字必须放在 UI Brief 的最终安全位置，通过显隐切换。

### 3.6 分阶段布局校验
输出 `sceneOps` 前，按 gamelogic Brief 的 Runtime Visibility Plan 检查首屏、游戏中、结果揭示或当前玩法实际存在的其它关键阶段。每个阶段只检查该阶段会同时可见的对象；互斥对象和离屏模板不参与彼此可见布局校验。
**校验依据**：在 `sceneOps` 执行前后各进行一次数值验算。逐项计算所有对象的 `left/right/top/bottom`，并检查：测一测首个非绿色内容单元 `top=148`；后续单元 `top=上一单元 bottom+适用最小净间距`；独立模块不重叠；纯文字容器高度等于文字块、内边距和已记录结构高度之和；同一绿色交互组成员最终高度和 `centerY` 一致。未锁定对象不满足时按允许范围调整；锁定数值或 Brief 合同冲突时停止组装并报告。每个阶段枚举完整的同时可见对象集合，对其中每一对独立模块计算水平/垂直间距；同一按钮组、选项组、拖入目标组中的成员也必须逐对验算，不得因同属一个交互组而跳过检查。跨阶段常驻对象必须在每个适用阶段重新参与验算。

- 重叠分类、允许叠层、最小间距和冲突处理遵循游戏 UI Reference，不在此重复维护数值。
- 校验时使用最终外接矩形、锁定状态、`Scene Layout Plan.布局约束`、层级、文字安全区、图标安全区、点击区域和主体识别区域。
- 冲突时保持固定坐标和锁定对象不动，只调整未锁定对象的等比尺寸、位置或内部排版；不得改变 Runtime Visibility Plan，仍无法解决时报告冲突。
- Scene Builder 以 `visual_asset_final.md` 完成首次布局；`sceneOps` 的比例校正只承担防御性兜底。工具返回后使用 `sceneSpec` 返回的实际 `x/y/width/height` 校验每个 Image；尺寸仍为默认 `10×10` 或与 UI Brief 不一致时必须先修复，再计算外接矩形、区域归属和间距。
- 执行 `sceneOps` 后再次校验所有关键阶段。结果阶段必须先检查 UI Brief 是否声明结果角色或插画为必需结果主体；若必需但缺少独立视觉资产、对象 ID、Layer 行、Scene Layout Plan 行或 Runtime Visibility Plan 显隐合同，停止组装并报告结构化阻塞，不得以结果卡片、徽章或文字替代。存在结果角色时，确认其位于 UI Brief 规划的结果区域；存在结果面板时，还须确认结果角色完整位于面板内容安全区并显示在面板之上。结果角色与全部文字属于同一内容组；未命中候选隐藏且共用同一结果角色区。
- 执行 `sceneOps` 后读取 `sceneSpec`，逐个核对游戏 Text 的 `textContainerId` 和 `color`；容器文字必须保留 UI Brief 的真实容器 ID，浅色容器不得出现浅色文字，深色容器不得出现深色文字。发现偏差时用 `sceneOps` 修正，不能因调用成功就视为组装完成。

**结果阶段额外检查**：
- 存在结果面板时，当前命中的结果角色完整位于结果面板内容安全区，并显示在面板上方；没有面板时，整个结果内容组完整位于 UI Brief 规划的结果区域。
- 存在结果角色时，结果角色和所有文字块属于同一个内容组。
- 存在结果面板时，整个内容组在面板内容安全区内水平、垂直居中。
- 未命中的结果候选保持隐藏，但共用相同结果图像槽位。
- 任一条件失败且根因属于 Brief 合同缺失时，停止组装并报告结构化阻塞；不得自行修改 Brief 或只移动单个对象掩盖问题。

### 3.7 结果面板文字槽位识别与自检
布局返回非空 `notes/adjustments/final_rects` 时，先复核对应对象的最终矩形，不因 `success:true` 跳过。复用本批一次 `sceneSpec` 回读：按当前阶段同时可见的完整集合检查独立模块；对容器、角色、徽章、标题、正文组成的复合单元整体验算。素材比例、容器尺寸或文字行数变化后，不能只缩底板、改颜色或沿用各成员旧坐标；按最终内容区、实际文字高度和既定间距重新计算允许调整的布局。

结果文字需要放在面板图片上且 Brief 未提供明确 `textSafeRect` 时，必须先识别文字槽位再放置文字，不得直接按面板中心猜位置。
结果面板采用“顶部结果图像 + 下方文字字段”时，先读取面板内容安全区，计算角色与全部文字块的总高度和组间距，再计算 startY 并依次落位。不得沿用未经整组验算的独立坐标。
容器的 `text` 安全区只是文字可用的总范围，不是每一段文字与角色各自独占的槽位；还须按 Brief 划分标题、正文和角色区域。`AutoHeight` 使用典型及最长完整文案的实际换行高度参与验算，不能把请求的 `height` 当成最终文字高度。静态布局在场景中修正，脚本更新动态文案时保留这份已验证的布局；不自行缩字号或改文案。设定图只对其代表性状态提供分区、比例和间距参考，未展示的结果态按 Brief 与最终几何验算，不从首屏图猜结果布局。

执行规则：
1. 对结果面板先识别并映射全部占位：
   - 边界装饰区：顶部徽章、耳朵、角花、贴边图标、边框和底部装饰；允许突出面板边界，但不属于内容组。
   - 结果角色区：位于面板内容安全区内，结果角色完整外接矩形必须完整落入该区，不得突出面板边界。
   - 标题区、关键词区和正文区：均位于结果角色区下方，彼此不相交，且避开所有边界装饰区。
   - 未提供明确安全区时，先从面板完整外接矩形扣除边框、圆角和边界装饰，再划分角色区及各文字区；不得直接以面板中心猜测。
2. 放置结果内容时：
   - 结果角色只能放入结果角色区。
   - 标题和单行关键词分别在自身槽位居中。
   - 正文使用正文区，`FixedSize + AutoLineBreak`、左对齐、顶部对齐，并完整位于正文区内。
   - 结果角色、标题、关键词、正文、徽章和装饰的最终外接矩形不得相交；正文超过正文区且无法通过已规划备用文案或未锁定布局调整解决时，停止组装并报告结构化阻塞，不得溢出面板或自行修改 Brief。
3. 输出 sceneOps 前必须自检：
   - 文字是否在识别到的槽位内；
   - 是否与图标/边框/分隔线/装饰重叠；
   - 是否因放在视觉中心而偏离真实承载区。
4. 自检失败时，按原因处理：
   - 素材结构或比例与规划不一致：返回素材验收环节，修正或重新生成后再组装。
   - 合格容器的文字容量不足：保持短文本既定字号，按最长完整文案重新计算宽度、行数、间距和可调整的布局，并同步更新 UI Brief。
   - 文字仍显示在容器内：`textContainerId` 指向该真实容器，颜色依据实际底板配置，文字安全区随最终容器尺寸同步更新。
   - 完成修正后，重新检查整个复合单元的容量、阅读顺序、间距、层级及交互区域。同一复合单元按已规划的叠放关系验收，独立模块检查非预期重叠；全部通过后继续组装，尚未解决的冲突明确记录。

### 3.8 HUD 文本数量校验

HUD 中一个指标只能有一个 Text 对象。标签、数值、单位必须合并到同一个 Text 中，用换行表示多行，如 `得分\n0`。禁止创建 `得分标签` + `得分文本` 这类拆分对象。输出 sceneOps 前检查：HUD 指标 Text 数量不得超过指标数量，超过则必须合并。

## 四、第 4 步：验证交付

- **资产完整性审计**：执行 `sceneOps` 前，明确用 design brief 中的资产列表交叉检查你的 `commands` 数组，防止意外遗漏。如果任何资产被有意排除，确保已记录。
- **合并回读**：本批工具调用的末项 `sceneSpec.targets` 覆盖本批对象及受影响容器，同份结果核验对象 ID、组件 GUID、最终尺寸、父组、显隐、资源绑定和常用状态；默认字段未覆盖的实际属性通过目标中的 `properties` 补读。复用这份结果完成全部检查；仅新修正、缺失字段或未知执行状态需要补充回读，必要的数值和实际显示验收仍须完整执行。
- **实际几何**：接触点、连接点和有效区域来自最终素材的可见主体，按显示尺寸映射到场景；记录其相对 pivot 的偏移，并让布局与脚本判定使用同一映射。不能用图片外接矩形中心替代实际接触点。
- `effect_house_toolbox` 返回成功后，读取实际场景配置，与已验证的 UI Brief 核对 Text 的文本框模式、固定宽度、字号、自动字号开关、容器关系和颜色。首次生成和每次修改均检查空内容、典型内容及最长合法内容：`AutoHeight` 在三种情况下保持规划宽度，高度按实际换行变化；固定字号文字保持规划字号，内容完整显示且与相邻对象间距合规。配置与实际显示均通过后，判定该文字对象交付完成。
- 确保所有引用的 textures 和 audio clips 都存在于 `Assets/`。首轮游戏场景的组装只能在真实 PNG 生成完成且 `Assets/visual_asset_final.md` 已存在后开始；不得以透明占位图、asset-board 棋盘格或尚未完成的后台任务作为资产完成依据。
- 创建绑定容器的 Text 时，按 `ui-layout` 的文本框规则及已验证的 UI Brief 设置模式：短文本使用 `AutoHeight`，固定容器内的一段长正文使用 `FixedSize`。`AutoHeight` 使用规划宽度，按实际换行高度定位；`FixedSize` 使用规划宽高。需要居中时，以所属文字安全区为基准计算文本块位置。验收时确认模式、固定尺寸和对齐方式符合规划，完整文本位于安全区内。
- 输入阶段按人脸软避让进行构图质量检查，不执行固定人脸矩形零相交测试；允许玩法对象局部进入额头、头发或脸部边缘区域，只有大面积持续遮挡人脸主体、同时遮挡主要五官，或避让导致布局明显失衡时才判定失败。
- 对所有按钮对象执行绿色区域完整包含测试，不区分常驻或阶段性。按钮、绑定文字或点击热区任一部分越界时先调整未锁定布局；若根因是锁定值或 Brief 合同冲突，则停止组装并报告。
- 结果阶段跳过人脸软避让检查；结果面板及其成员仅检查固定区域、文字容量、层级、重叠和可读性。
