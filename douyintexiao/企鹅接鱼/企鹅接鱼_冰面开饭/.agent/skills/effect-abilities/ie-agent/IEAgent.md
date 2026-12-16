# IEAgent

生成或修改序列帧视觉动画时使用本指南。可预生成的视觉部分优先交给 IEAgent，内部素材、层次与动画时序整体生成；包含实时定位、手势或事件交互时，按视觉动画与外部驱动拆分职责。IE 制品导入为 SurfaceGraph，由 `SurfaceGraphScript` 组件承载和运行。
## 职责与能力边界

- Root：消费完整 `Assets/design_brief.md`，负责实时输入、Vision、关键点获取、坐标转换与区域几何计算、手势或事件判定、丢失处理、防抖、交互过渡、生命周期、交互脚本和本地预览；脚本提供全部外部驱动数据。
- IEAgent：接收序列帧纯视觉目标与外部控制合同，在内部完成所委派动画的素材、材质、纹理生产、绑定、消费、视觉组装与内部时序，返回实际生成的元素描述和公开参数控制。
- ae2sg 与导入层：保留生成内容和参数控制元数据，导入完整 SurfaceGraph、内部资源和视觉 Entity，校验并返回实际参数绑定。
- SurfaceGraphScript：接收宿主 `APJS.IEVisual` 的控制调用，按实际合同驱动 Float / Vec2 / Vec3 / Vec4 节点。

可作为整体序列帧生成的视觉内容，不因包含多个元素或实时交互而拆成独立图片和脚本动画。

IEAgent 负责已委派的视觉制品生产，桌面通过 ae2sg 导入并绑定 `SurfaceGraphScript`，不创建或修改原生 `PostProcess.Custom` 组件来承载 IE 结果。相似的模糊、发光或遮罩外观不代表两条组件链路相同。原生 Custom 材质工作流仍由《材质编写.md》指导；IE 失败或合同未验证时报告具体缺口，不另行创建原生效果掩盖失败。

ieVisualEffect 仅接收序列帧效果请求。参数逐帧驱动支持 float、vec2、vec3、vec4由 IE 内部生产和消费，不输出纹理请求或待 Root 绑定的槽位。需要外部控制时，远端制品必须实际返回对应类型的控制合同和节点绑定。

## 工具入口

使用 `effect_house_toolbox`，在 `actions[]` 中设置 `tool_name: "ieVisualEffect"`，参数放入 `payload`。公开动作只有：

| action         | 必需参数                                        | 用途                                             |
| -------------- | ----------------------------------------------- | ------------------------------------------------ |
| `prepare`      | `request`                                       | 保存从 Brief 提取的视觉请求并校验参数合同，不启动生成 |
| `generate`     | `executionId`                                   | 读取已保存的请求并启动生成；可省略 `requestPath` |
| `query`        | `executionId`                                   | 查询同次执行，成功后取得精确结果版本和制品       |
| `cancel`       | `executionId`                                   | 请求取消同次执行，按实际返回状态报告             |
| `apply`        | `executionId`、`resultVersionId`、`artifactKey` | 导入完整制品及内部资源，返回实际 Manifest        |
| `finalizeEdit` | `executionId`                                   | 新版本 API 控制合同准备后切换新旧效果             |

`executionId` 使用 1 ～ 128 位字母、数字、下划线或连字符。`requestPath` 只允许 `Assets/ie_visual_request.json`。不要猜测动作名、任务 ID、版本或制品 key。

## 1. 从 Brief 准备纯视觉请求

读取已确认并保存的 `Assets/design_brief.md`，提取以下对象，传给 `prepare.request`。

- `schemaVersion`：固定 `"1.0"`。
- `task`：`{purpose:"postProcessing",scope:"fullScreen"或"cameraRegion",protectedRegions:[]}`；保护区域按 Brief 显式填写。
- `visualGoal`：必填，从 Brief 中提取本次委派的纯视觉目标，包括输入画面或资产、作用范围、外观、动画内部时序、保真约束，以及效果如何响应外部控制值。`prepare` 保存该字段，不从会话原文覆盖；输入检测、触发和丢失处理由 Root 实现。
- `durationSeconds`：大于 0 且不超过 60 的视觉制品或预览时长，不表示手势增强、恢复等交互过渡时间。
- `expectedControls`：从 Brief 5.4 的“交互驱动”完整提取视觉所需的外部控制，包括脚本计算的空间数据；坐标可整体声明为 vec2 / vec3，保存坐标约定，已有独立 float 控制仍可使用。缺少定位数据时先补齐 Brief，不能假定 IE 内部感知或计算会补足。确实无外部控制时使用 `[]`。
- `references`：由 Root 根据本次需求选择实际需要的用户图片或视频，无相关参考时填写 `[]`。每项为 `{id,type,source,referenceMode,purpose}`，`type` 为 `image` 或 `video`，`referenceMode` 为 `analysis_reference`；`purpose` 说明其视觉用途。用户图片的 `source` 直接填写消息标注的 `user-image-…` 图片 ID，使用 `type=image`，程序解析原图路径并校验内容；不要添加 `media:` 或猜测目录、扩展名。已有工程相对路径、`/project-assets/...`、`/upload/images/...` 仍可使用。上传视频使用 `type=video` 与 `media:<mediaId>` 或 `/upload/media/<mediaId>/display`，引用原媒体身份。`id` 是本次请求内的引用名称，使用字母、数字、下划线或连字符，保持唯一。不要选择或发送生成的设定图。
- 二次编辑增加 `edit:{applicationId,baseResultVersionId,changes,preserve}`。读取基准应用的 `generatedContent.elements` 描述列表，在 `changes` 中用自然语言说明要改哪些元素、改成什么样，`preserve` 声明要保留的内容。

每个控制项保存 `id`、`kind`、`valueType`、`required`、`semantic` 和 `updateMode`：

- `id` 使用稳定语义名称，例如 `hand.center`，以字母开头，后续只用字母、数字、下划线、点或连字符，总长不超过 128。不能用内部 uniform、节点名或场景对象名替代。
- `kind` 为 `parameter`。
- `valueType` 为 `float`、`vec2`、`vec3` 或 `vec4`，setter 必须与实际绑定类型一致。
- `required` 显式表示该控制是否为需求必需项。
- `semantic` 只描述值的视觉含义、端点和中间变化。
- `updateMode` 为 `perFrame` 或 `onChange`。
- 参数必须保存类型匹配的 `defaultValue`：float 为有限数字，向量为准确 2 / 3 / 4 维的有限数字元组。可选 `range:[min,max]` 对全部分量使用同一范围，默认值也必须在范围内。坐标控制保存 `coordinateContract`，Root 完成坐标、镜像和单位转换，宿主不隐式转换。纹理不作为 Root 的公开控制项。
- `coordinateContract` 传入 JSON 对象，例如 `{"space":"cameraUV","origin":"topLeft","mirrored":false}`。`space` 为 `cameraUV`（归一化相机坐标）或 `pixels`，`origin` 为 `topLeft` 或 `bottomLeft`，`mirrored` 为布尔值，均按脚本实际供值约定填写；`pixels` 必须另填 `referenceSize:[width,height]`，使用真实参考画面尺寸。

例如坐标控制可声明 `valueType:"vec2",defaultValue:[0.5,0.5],range:[0,1]`，颜色控制可声明 `valueType:"vec4",defaultValue:[1,1,1,1],range:[0,1]`。制品 `effects[].properties[]` 中每个 `controlId` 必须唯一映射到相同维度的 `value` 和对应 uniform；同名同类型 uniform 可由多 Pass 共享一个节点，不能把向量拆成多个 float 代替合同。

握拳、松手、检测丢失、短暂丢失容忍、防抖和输入触发的过渡时间保留在 Brief 中，由 Root 脚本实现。`visualGoal` 提取视觉要求与动画内部时序；`expectedControls` 描述外部参数的值与视觉响应，不把交互检测规则塞进 `semantic`。

例如，已确认需要展示位置控制的序列帧动画可以这样准备；时长、范围和外观均需以本次 Brief 为准，动画展示位置必须在导入后核验实际绑定：

```json
{
  "actions": [
    {
      "tool_name": "ieVisualEffect",
      "payload": {
        "action": "prepare",
        "request": {
          "schemaVersion": "1.0",
          "visualGoal": "生成一段 5 秒的透明背景序列帧动画，柔和光点围绕动画中心旋转并逐渐淡出；整段动画跟随手部中心移动。",
          "task": {
            "purpose": "postProcessing",
            "scope": "fullScreen",
            "protectedRegions": []
          },
          "durationSeconds": 5,
          "references": [],
          "expectedControls": [
            {
              "id": "hand.center",
              "kind": "parameter",
              "valueType": "vec2",
              "required": true,
              "semantic": "整段序列帧动画的中心位置；[0,0] 为画面左上角，[1,1] 为右下角，[0.5,0.5] 为画面中心，位置变化不改变动画内部时序",
              "updateMode": "perFrame",
              "defaultValue": [0.5, 0.5],
              "range": [0, 1],
              "coordinateContract": {
                "space": "cameraUV",
                "origin": "topLeft",
                "mirrored": false
              }
            }
          ]
        }
      }
    }
  ]
}
```

最终 IE prompt 使用从 Brief 提取的 `visualGoal`，再在末尾追加提示语：“请按随请求提供的 visualRequest.expectedControls 暴露并绑定参数，按其语义响应外部脚本提供的参数值。”合同仅保留在结构化字段 `visualRequest.expectedControls` 中，不向 prompt 拼接合同 JSON。没有外部控制时只发送 `visualGoal`。

`prepare` 成功后保存请求及当前 briefHash。全新 visual_effect 随后使用 image-generator 的 initial_generation 完成选定视觉方向，ready_for_ie_visual 后生成。game overlay 和已有 IE 二次编辑保留主流程与已有方向，prepare 后生成。Brief 改变后重新 prepare，旧请求不绑定到新 Brief。

## 2. 生成、查询并应用确定的结果

1. 新生成使用新的 `executionId` 调用 `generate`。请求修改后必须使用新 ID；已有执行保留原请求与摘要。未更改请求的重试沿用同一 ID。
2. `generate` 省略 `environment`，让桌面端复用素材库的 IE 环境配置。查询、取消和重试沿用执行记录中的环境。禁止猜测 production 或 PPE 泳道；只有用户明确要求覆盖环境时才传入。
3. 使用同一 `executionId` 查询。`success: true` 只表示命令成功，仍须检查 `remoteStatus`、失败信息、取消和输入要求。
4. 远端成功后，从本次 `query` 返回值取 `resultVersionId`，并从选定制品取 `artifactKey`。用这三个精确身份调用 `apply`，不选择“最新”任务或本地记录，不拼接、猜测 key。
5. 本地 applied 或编辑版本 replacement_pending 且 manifest.validation.status 为 passed 后，使用实际 Manifest 更新现有业务脚本并编译。编辑版本完成脚本准备后 finalizeEdit，applied 后进入预览。

`generate` 自动解析所选用户参考、读取文件、上传图片或上传并审核视频，构造 Workflow 的 `media.references`。首次生成与二次编辑均不附带生成的设定图。模型无需准备 URI/VID。参考用途随请求传给 IE，由生产模型结合真实素材判断。官方 `female.png` 仍仅作为预览的 `runtimeInput`。

素材来源和哈希在首次 generate 时保存到本次执行记录，上传成功的 URI/VID 逐项持久化；同 ID 重试复用快照，已上传素材不重复读取或上传。素材不可读、发生变化、上传或审核失败时报告具体缺口，不退化成纯文本生成。本地 text generator 尚不支持参考素材，带参考时明确返回能力缺口；使用支持媒体的 Workflow 后端。

generate 先等待素材上传和视频审核；完成提交后，generate/query 对同次执行最多轮询十分钟，包含视觉生产和远端预览。`waitTimedOut=true` 表示本轮查询已停止，远端可能继续运行；报告仍在处理并保留 `executionId` / `workflowId`，不要声称后台会自动续查或完成。用户要求继续或告知远端已完成时，query 原 ID；不要立即反复等待或生成替代任务。

`requiresInput`、失败和取消按实际返回内容报告。不能用 `task_done` 把待处理任务标为完成。需要重新生成已失败任务时使用新 ID，保留此前记录。

## 3. 消费实际控制合同

`apply` 返回的 `manifest` 是本次导入结果，最终脚本使用其中的实际绑定：

- `actualControls`：实际控制 `id`、`valueType`、默认值、范围及 `nodeUniqueName`，以及所属 Entity / Component。
- `generatedContent`：IE 返回的效果摘要 `summary`、元素描述列表 `elements: string[]` 和实际保留内容 `preservedContent`。保存到应用记录，用于后续路由；不得从原请求编造“实际生成内容”。
- `executionId`、`resultVersionId`、`artifact` 与 `applicationId`：同次执行、制品和导入身份。
- `scriptControlBinding.mode`：`component_api`，通过独立 IEVisual API 控制组件引用。
- `scriptControlBinding.targetEntityId` / `targetComponentId`：被控制视觉对象与组件的精确 GUID，不是业务脚本挂载目标。
- `scriptControlBinding.applicationId`：本次视觉应用身份，用于在业务宿主所在场景查找组件。
- `scriptControlBinding.runtimeAPI`：`APJS.IEVisual`。
- `scriptResourceBindings`：原样传给 `setupGameScript.resourceBindings`；当前数值控制桥接为空数组。

使用 `expectedControls` 表达交互意图，使用 `actualControls` 确定可执行绑定。缺少必需控制、驱动未安装或校验失败时停止绑定，报告具体项；不得扫描场景猜组件、用节点名替换语义 ID，或自行修改视觉内部实现。

`generatedContent` 中关于生成端外部控制的描述不代表桌面宿主能力。导入返回 `component_api` 与实际数值绑定后，继续读取 IEVisual API 并编写 Root 控制脚本；宿主能力缺口以实际绑定和 API 调用结果判断。

### IE 内部纹理

所有后处理纹理由 IE 内部生产、绑定和消费。静态纹理随完整制品交付；实时相机采样、分割纹理和 RenderTexture 按已核验的运行时能力产生和更新。内部纹理职责不包含手部感知或交互几何计算；外部定位区域由 Root 脚本计算并通过控制参数供值，IE 按这些值执行遮罩与视觉处理。目标区域、视觉效果和保护要求沿用用户原文，Root 补充外部参数控制合同，不规划纹理槽位，也不补充纹理资源。

IE 应交付可直接导入并运行的视觉制品，不输出纹理请求、待绑定槽位或让 Root 再执行纹理绑定。包内资源缺失、采样器未连接或内部动态能力不可用时报告 IE 能力缺口，由 IE 修复；不能用静态预览遮罩冒充实时分割，也不恢复 Root 纹理接力。

### 二次编辑路由与切换

先读指定应用记录，根据 `generatedContent.elements` 判断用户意图涉及哪些 IE 产物元素。改这些元素外观：在 `edit.changes` 中描述目标和修改意图，准备新请求，generate 使用新 executionId，桌面校验基准应用、生成内容、conversation、branch 和版本后发送 create_turn。改触发与时序：Root 改脚本；改非 IE 对象：原能力；混合请求拆分。

编辑 apply 创建新的 applicationId 和禁用 Entity，返回 supersedesApplicationId、replacementStatus=pending 和 localStatus=replacement_pending，原版本继续运行。IE 在新版内部完成纹理更新；Root 根据新 actualControls 更新现有业务脚本中的目标视觉对象和控制逻辑，编译并保留原脚本宿主；finalizeEdit 校验新版 API 控制合同后启用新版本并禁用旧版本，旧记录和资源保留。新版启用后重新获取目标组件引用，进入预览；切换成功不代表交互通过。编辑被取消或基准已变化时不切换，也不得 task_done。

## 4. 编写、编译并挂载控制脚本

沿用已有业务脚本和宿主；使用既有 Game2D 控制器。阅读受管 `api/IEVisual.d.ts`，从 `Assets` 下的控制器导入：

```typescript
import {ieVisual} from './UserScriptRuntime/IEVisual';

// applicationId 从本次 apply/query 返回的 Manifest 读取并写入脚本。
const component = ieVisual.findComponent(this.getSceneObject().scene, applicationId);
if (component) {
  // ID 与值以实际 actualControls 为准。
  const result = ieVisual.setVector2(component, 'hand.center', new APJS.Vector2f(0.5, 0.5));
  if (!result.success) console.warn('[IEVisual]', result.status);
}
```

向量控制使用对应类型实例，例如 `ieVisual.setVector2(component, controlId, new APJS.Vector2f(x,y))`、`setVector3(component, controlId, new APJS.Vector3f(x,y,z))`、`setVector4(component, controlId, new APJS.Vector4f(r,g,b,a))`。JSON 合同使用元组，脚本 API 不接收数组，不补零或截断。

`compileProject` 根据静态导入自动同步 `IEVisual.ts` 到 `Assets/UserScriptRuntime/`。`findComponent(scene, applicationId)` 在指定场景内按组件保存的 `ieVisualApplicationId` 精确查找 SurfaceGraphScript；没有匹配或有多个匹配时返回 null，不受视觉对象改名影响。取得组件后缓存并直接调用对应 setter 与复位 API。

applicationId 使用选定 Manifest 的值。找不到或存在重复匹配时报告该 ID，不按对象名称改找，也不把业务脚本挂到 IE 视觉对象上。预览重载后重新查找；版本切换时显式更新为新 Manifest 的 applicationId。

1. 从完整 Brief 实现输入判定、手势丢失、防抖、平滑、复位与生命周期；Vision 等输入能力按其指南接入。
2. 在 `onUpdate` 中按 `actualControls.valueType` 通过 `setFloat/setVector2/setVector3/setVector4` 写实际控制 ID。所有分量保持有限；宿主按合同范围逐分量钳制。检查返回的 `success/status`，不能把 `unavailable`、`not_ready` 或无组件视为成功。
3. 手势解除、输入丢失、脚本禁用或销毁时调用 `ieVisual.resetControls(component)` 恢复全部合同默认值，或逐项显式写默认值。所有控制项均应有更新与恢复路径。视觉对象禁用后停止供值；预览重载、重新录制或版本切换后重新获取对象与组件引用，按生命周期有限重试。
4. 调用 `compileProject` 并修复编译错误。脚本修改后重新编译。
5. 需要挂载时调用 `setupGameScript`，使用实际脚本名并保留现有业务宿主；已有挂载省略 `targetId` 会复用。不要为了 IE 控制把现有脚本移到视觉 Entity。`resourceBindings` 原样传入 Manifest 的数组。

宿主 API 验证传入组件确实是 SurfaceGraphScript 且所调用方法就绪，再调用内部控制接口。插件即时写对应数值节点，并在时间轴更新后重写自有缓存值；默认向量和输入向量均复制，调用后修改输入对象不会改变已提交的值。复位恢复默认值，视觉组件禁用时清空全部缓存。业务脚本停止时必须主动复位。该链路不修改对象 enabled 或工程保存值。

## 5. 恢复已有执行与验证

- 查询或恢复时使用用户指定或本轮已记录的执行 ID。记录位于用户特效项目的 `.agent/ie-visual/`，不要自动挑选最新 session、任务或应用。
- 本次变更不自动迁移已有工程。旧工程若仍使用同实体值字典，按用户明确选定的执行更新脚本和 API 调用后再验证。
- `IE_APPLICATION_UNCERTAIN` 或导入状态不明确时，先核实上一轮导入结果，不盲目再次导入同份图资产。
- 远端 `succeeded`、本地 `applied` 和合同校验 `passed` 分别表示生成、导入和映射阶段的结果，不证明交互已通过。`contractTransport=unverified` 仍表示远端合同透传未验证。
