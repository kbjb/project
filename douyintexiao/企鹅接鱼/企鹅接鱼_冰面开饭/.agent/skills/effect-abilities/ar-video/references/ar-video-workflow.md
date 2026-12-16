# AR 视频贴片工作流

主体、动作和参考素材承接用户要求及已有 `Assets/design_brief.md`；主体已明确时直接进入制作，缺少主体或关键意图有歧义时使用 `ask_user_question`。本能力的输入素材不强制经历设定图生产和确认。

## 工具合同

所有素材与生成操作使用 `effect_house_toolbox` 的 `arVideo`，profile 为 `ar_video_overlay`。任务与受管素材由宿主服务管理，当前工程身份由工具绑定。每项 action 形状为：

```json
{"tool_name":"arVideo","payload":{"operation":"get_dyeh_effect_generation","params":{"action":"capabilities","profile_id":"ar_video_overlay"}}}
```

| operation | params.action 与字段 |
| --- | --- |
| `media_upload` | `prepare`: request_id、profile_id、role=subject/reference、path 或 source_media_id 或 reference_media_id 或 user_image_id、可选 media_kind=image/video、processing、other_media_ids；`cancel`: request_id、media_id |
| `get_media_upload` | `profiles`: 可选 profile_id；`limits`: profile_id、可选 role、media_type=image/video、other_media_ids；`media`: media_id |
| `dyeh_effect_generation` | `generate`: request_id、profile_id、import_policy=auto/manual、inputs/parameters 或 base_task_id/patch；`retry` / `cancel`: request_id、task_id；`import_results`: request_id、result_ids；`replace_results`: request_id、恰好一个 result_ids、subject_guid |
| `get_dyeh_effect_generation` | `capabilities`: profile_id；`task`: task_id；`history`: profile_id、可选 cursor、limit=1–20 |

所有业务字段放在 params。涉及 profile 的请求由工具绑定 `ar_video_overlay`；auto generate、import_results 和 replace_results 使用当前 Agent 的 projectId，可省略 project_persistent_id；显式提供时必须一致。manual 允许只交付结果。新意图使用新的 request_id，匹配 `[A-Za-z0-9._-]{1,64}`；重复网络提交复用同一 ID，通信 trace_id 由工具生成。

path 是宿主可读的原文件绝对路径。对话上传图片使用消息中的 `user-image-…` 作为 user_image_id，工具校验当前工程内已落盘的原图并转换为绝对路径；对话上传视频使用 reference_media_id，工具读取 MediaStore 的 originalPath。这两种对话 ID 与 path、宿主管理的 source_media_id 四者互斥。对话图片 ID 不可直接作为生成 inputs 中的 media_id；先 prepare，再使用宿主返回的 media_id。已有图片路径也可直接传 path，无需重复上传或生成设定图。GIF 不作为静态图片或视频隐式转换。source_media_id 可从宿主管理的完整原视频重新选区。

```json
{"tool_name":"arVideo","payload":{"operation":"media_upload","params":{
  "action":"prepare","request_id":"ar-subject-001","role":"subject",
  "user_image_id":"<消息中的user-image-ID>","media_kind":"image","other_media_ids":[]
}}}
```

## 素材与首次生成

1. 明确唯一主体、全部有序参考素材、动作、输出时长和投影要求。每次 prepare 前查询 capabilities/limits，首次 other_media_ids=[]；结合完整组合告知剩余额度与准入结果。超额、素材失败或需选区时暂停，等待用户调整；保留全部素材与顺序。
2. 静态参考：含主体最多9张图片、3段视频；JPG/JPEG/PNG，规范化单边300–6000px、比例0.4–2.5、严格小于30,000,000 bytes。MP4/MOV 的真实编码为H.264/H.265，完整原片2–60秒；超过60秒不能靠区间绕过。有效视频每段2–15秒，组合默认15秒，以运行时 limits 为准。规范化视频24–30FPS、总像素409600–927408、体积大于0且不超过52,428,800 bytes。
3. 全片符合单段与组合限制时不传 trim。原片超过15秒、组合超额或用户明确选区时，等待其明确起止点，写 `processing.trim={"start_ms":整数毫秒,"duration_ms":终点减起点}`；坐标始终相对完整原片。宿主保留原片并准备内部上传副本。重新选区时不将被替换 media_id 放入 other_media_ids。
4. 每项 prepare 返回 media_id 后按 `get_media_upload/media` 查询至 ready，核对 requested_trim/effective_trim。图片 ready 是本地准备完成；视频 ready 是上传审核完成。完整组合全部 ready 后提交生成。

```json
{"tool_name":"arVideo","payload":{"operation":"dyeh_effect_generation","params":{
  "action":"generate","request_id":"ar-create-001","profile_id":"ar_video_overlay","import_policy":"auto",
  "inputs":{"subject_media_id":"<主体ID>","reference_media_ids":[]},
  "parameters":{"prompt":"<完整主体动作、节奏、姿态及各参考用途>","duration_seconds":10,"with_shadow":true}
}}}
```

duration_seconds 为4–15整数秒，默认10，与素材区间独立；with_shadow 默认true。prompt 最长2000字符，覆盖用户全部生成要求，提交前简要展示。用户无动作要求可为空，已有动作不得遗漏。提交后核对 effective_input.prompt。

## 查询、结果与工程验收

- generate 返回 task_id 后，当前对话负责持续跟进原任务，按 poll_after_ms 间隔查询。running/unconfirmed 或 stage=restoring 时保持相关 todo 为 in_progress，用过程消息告知进度并继续查询；不能以“后台仍在生成”结束对话或要求用户发“继续”。传输超时不能证明生成失败。确定失败、取消、审核与限额错误分别报告，按现有 retry/cancel 合同恢复，不另建任务伪装重试。
- 生成成功后核对本次 result_ids 非空，保留 task_id、result_ids 和 effective_input。对话仅报告任务句柄、生成与导入状态；生成视频及内部合成文件由宿主服务管理。
- task.status 是生成状态；imports 中每个 import_id/status 是独立导入状态。auto 按目标工程和本次 result_ids 查询至导入 succeeded，核对 import_result 真实 GUID；running/unconfirmed 继续查原任务，failed 保留结果并单独报告。已 auto 导入不重复追加 import_results。
- 从回执 artifacts 选 `kind=sceneObject, role=subject` 以及需要操作的共享平面，用 sceneAdopt 登记。先读取其合同，object_id 使用 Brief/上下文的中文名称；已有同 GUID 登记复用，不改名或建立别名。
- 用 sceneSpec 检查真实 Image、纹理、父关系。
- 成功收尾需要本次生成成功，并完成本次要求的导入与工程验收；manual 仅生成视频时核验生成成功并报告 task_id 与 result_ids 即可。非成功收尾仅在确定失败、取消或确需用户处理的阻塞下报告实际状态与原任务句柄。工具返回 success=true 只表示请求成功，不能替代生成或导入完成。

## 历史、重编辑与替换

history 使用服务返回的 profile、任务与游标，明确 base_task_id。查询 effective_input 后，将仍需保留的主体、动作、节奏、姿态、参考用途和本次修改合成独立完整的新 `patch.parameters.prompt`；结构化参数单独传递。

```json
{"action":"generate","request_id":"ar-edit-001","profile_id":"ar_video_overlay","import_policy":"manual",
 "base_task_id":"<明确来源任务>","patch":{"parameters":{"prompt":"<合并后的完整最终要求>"}}}
```

base_task_id/patch 与 inputs/parameters 互斥。省略字段继承原值，包括 false；显式 with_shadow=false 关闭投影，prompt="" 清空描述，reference_media_ids=[] 清空参考。改区间先 prepare 新 media_id，再 patch 替换。can_retrim=false 表示原片不可重裁，已准备片段仍可复用；新原片由用户明确提供。继承仅覆盖生成输入与参数，场景父级和 Transform 由下述替换流程保留。

应用重编辑或重做结果默认 manual。保存来源导入回执并核对当前工程；新任务成功、可导入后再替换。用户明确保留旧版、追加、独立新生成或仅重新导入时保留旧主体。

import_results 用于追加新主体，按当前平面内已有主体的边界计算位置。二编替换使用宿主 replace_results：

1. 由来源回执的 subject GUID 定位原主体，核对当前工程与实际视频、纹理及原声绑定。来源不明先澄清；主体已不存在时停止替换并说明。
2. 使用新 request_id、本次单个 result_ids 和原 subject_guid 调用 replace_results。同一次请求重放复用 request_id；running/unconfirmed 查询原任务的 imports，不重新生成或提交另一替换。
3. 宿主准备独立的视频、播放纹理和原声资源，重新核验目标后，在一次 Undo 事务中更新原主体的 Image、抠像模式、原声绑定及来源记录。保留主体 GUID、父级、Transform、尺寸及已有交互；保留旧资源，以免影响共享引用。无需删除主体、平面、摄像机或资源，也无需另行恢复布局。
4. 核对独立导入状态及新回执，subject GUID 必须与原主体一致，回读实际绑定和布局，随后用工程视频帧确认主体入画并正常播放。用户明确要求调整的布局字段再单独设置。失败时保留生成结果并报告实际工程状态；回执成功不单独证明视觉效果正确。

受管输入、历史结果及宿主缓存由原服务管理。结果不满足要求时说明差异并保留结果；创建下一轮生成修复任务需要用户的新指令，当前已提交任务的查询、导入与验收继续按上述流程完成。

## 已有 Image 抠像与投影调参

用户只改绿边、透明度、残片或原影时使用 sceneKnowledge/sceneSpec/sceneOps，不调用 generate。

1. 按真实回执或用户指定对象定位并 sceneAdopt，sceneSpec 回读实际 Image 组件 GUID、arVideoChromaKey=true、greenScreen=true 和内置 Image 材质状态。两个来源标记只读，普通 Image、自定义材质及旧分屏贴片不适用。
2. 确认上述来源与材质后，sceneKnowledge 查询 `{kind:"component",type:"Image",extension:"ar_video_chroma_key",view:"properties",properties:[实际需要的字段名]}` 获取可写字段、枚举、范围、默认和 condition；需完整扩展与只读来源标记时使用相同 extension 的 full 视图。未指定 extension 时只返回基础 Image schema。数值事实以返回合同为准。
3. 除检查视图外先设置 greenKeyManualEnabled=true，以实际组件 GUID 执行 set_component，一次调整少量相关字段，检查逐项写入、回读和工程视频帧。关闭手调恢复R12自动参数并保留已调数值、检查视图。

| 问题 | 相关属性 |
| --- | --- |
| 幕色/主体覆盖 | greenKeyScreenMode、Strength、CoreStrength、CoreRadius、ResidualThreshold/Softness、ChromaThreshold/Softness、OpaqueCore、CoreColor |
| 透明度/边缘 | greenKeyBlack/White、Gamma、Opacity、Shrink、Feather；White 至少高于 Black 0.01，Shrink/Feather 为源视频像素 |
| 绿边/残片 | greenKeyRepair、NonScreen、OpaqueEdge、ShoeNonScreen/Color、Despill、DespillStrength、FragmentCleanup、FragmentAlpha/Dark、Tolerance；FragmentAlpha/Dark 依赖 FragmentCleanup=2 |
| 原始投影 | greenKeyKeepShadow、ShadowStrength/Cap/Radius/Threshold/Softness、GroundOffset/Width；不与主体 Alpha 混用 |
| 投影延展 | greenKeyShadowExtend、ShadowContinuous、ExtendDistance、BoundaryWidth；Extend=2 且 drawMode=Normal，BoundaryWidth 还要求 Continuous!=1 |
| 幕色估计 | greenKeyScreenEstimate=0自动/1七点/2顶部/3手动；仅3设置 greenKeyScreenColor，源编码RGB各0–1，Alpha固定1 |
| 检查 | greenKeyView=0合成/1原片/2主体Alpha/3投影Alpha/4幕色估计 |

表中缩写承接 greenKey 前缀。高级开关是数字枚举0跟随R12、1关闭、2开启，不能传 Boolean。主体边缘与去溢色不改变独立投影 Alpha；黑色半透明主体谨慎开启残片清理。保留原值便于比较；完成后恢复 greenKeyView=0，它随工程保存导出。重置时使用 schema 默认值恢复所有 greenKey 字段，保留只读来源标记。
