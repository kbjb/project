# 圣诞变装双人版 · 雪夜合拍

状态：completed

实现路线：Orion

请帮我全面重构当前的圣诞 AR 特效，解决“碎霜不自然”和“玩法单薄”的问题，升级为【男女分流圣诞变装 + 拍立得定格】特效，并支持多人同框（最多识别 2 张人脸）。

【核心视觉与分流逻辑】
1. 性别识别与兜底切换（关键）：
   - 接入当前环境支持的人脸属性/性别识别能力（若当前为 Web 预览环境且无现成性别模型，请接入轻量前端识别或预留标准接口）。
   - 同时必须在界面角落提供一个极简半透明切换按钮：【自动 / 女生麋鹿 / 男生圣诞老人】，防止短发女生或光线暗时误判，也方便我本地调试。
   - 支持双人同框：画面中出现两个人时，各自独立渲染对应的装扮与头部追踪。

2. 女生装扮——“圣诞红绒麋鹿少女”（甜美精致，拒绝廉价感）：
   - 妆容重构：彻底移除之前生硬的睫毛/眉毛白霜！改为自然的【雪夜微醺妆】：鼻尖、眼下与双颊叠加柔和低饱和蜜桃红/玫瑰红渐变腮红，眼尾下方点缀 2~3 颗极细微的暖金色星芒高光点（随面部追踪且在眨眼/侧脸时自然淡化）。
   - 头部配饰：额头上方佩戴一对奶咖色绒面小鹿角，鹿角根部点缀酒红色毛绒耳、冬青红果与金色小铃铛。
   - 服装挂载：基于颈部与双肩关键点（或人脸下颌向下推算的肩颈锚点），贴合一件【深酒红丝绒白毛边圣诞小披肩/斗篷】，领口系暖金丝带蝴蝶结；披肩宽度随人与镜头距离自适应缩放，并跟随歪头与肩膀起伏轻微摆动。

3. 男生装扮——“氛围感复古圣诞老人”（帅气有梗，不油腻）：
   - 头部配饰：佩戴一顶复古深酒红绒面圣诞帽（非刺眼荧光红），帽檐为蓬松暖白毛绒，帽尾向一侧自然垂落并带白色毛球。
   - 面部配饰：鼻梁架一副极细的复古金丝圆框眼镜（镜片带轻微暖光反光）；下巴与唇周贴合蓬松、带柔和边缘过渡的卷曲白胡子（需跟随张嘴动作微调位置，不要死板遮挡嘴巴）。
   - 服装挂载：肩颈区域贴合【红底厚白毛领圣诞大衣披肩】，搭配金色扣饰。

4. 物理弹性微动（提升真实感的核心）：
   - 为女生鹿角上的小铃铛、男生圣诞帽垂落的毛球增加简易弹簧阻尼物理（Spring Physics），用户左右歪头或晃动时，挂件和帽尾有 0.15~0.25s 的延迟惯性摆动。

5. 触发与拍立得定格状态机（严格收敛，防误触）：
   - 状态流转：IDLE -> BURST -> FREEZE -> RESETTING -> IDLE。
   - 触发方式：支持“张开手掌”或“抬头仰视（增加滞回防抖：抬头超过 18° 持续 200ms 触发，回正至 8° 以下才允许下次计数）”，并保留点击屏幕兜底。
   - 爆发与定格：触发后雪花瞬间加密加速，金色星尘粒子从画面中心炸开，随后 120ms 暖白相机闪光过曝 -> 截取当前带全套装扮的画面 -> 以拍立得复古相框形式从 1.08 倍弹性回弹定格至 0.78 倍（带 -3°~+3° 微倾角），并在 0.8s 内呈现“从微微泛白低饱和渐变为清晰暖色调”的显影过程；定格期间后方实时画面与大雪继续动态播放。
   - 停留 3 秒后淡出复位，冷却 1.5 秒。

```json
{
  "title": "圣诞变装双人版 · 雪夜合拍",
  "objective": "独立副本重构，替换旧霜妆为双人分流、独立切换与跟随和惯性，改造拍立得显影与防误触。",
  "workflow": "EffectWorkflow",
  "input_refs": [
    "Sentinel_eb82585220a08191beb8c2916fb83492"
  ],
  "user_view": {
    "final_effect": "请帮我全面重构当前的圣诞 AR 特效，解决“碎霜不自然”和“玩法单薄”的问题，升级为【男女分流圣诞变装 + 拍立得定格】特效，并支持多人同框（最多识别 2 张人脸）。\n\n【核心视觉与分流逻辑】\n1. 性别识别与兜底切换（关键）：\n   - 接入当前环境支持的人脸属性/性别识别能力（若当前为 Web 预览环境且无现成性别模型，请接入轻量前端识别或预留标准接口）。\n   - 同时必须在界面角落提供一个极简半透明切换按钮：【自动 / 女生麋鹿 / 男生圣诞老人】，防止短发女生或光线暗时误判，也方便我本地调试。\n   - 支持双人同框：画面中出现两个人时，各自独立渲染对应的装扮与头部追踪。\n\n2. 女生装扮——“圣诞红绒麋鹿少女”（甜美精致，拒绝廉价感）：\n   - 妆容重构：彻底移除之前生硬的睫毛/眉毛白霜！改为自然的【雪夜微醺妆】：鼻尖、眼下与双颊叠加柔和低饱和蜜桃红/玫瑰红渐变腮红，眼尾下方点缀 2~3 颗极细微的暖金色星芒高光点（随面部追踪且在眨眼/侧脸时自然淡化）。\n   - 头部配饰：额头上方佩戴一对奶咖色绒面小鹿角，鹿角根部点缀酒红色毛绒耳、冬青红果与金色小铃铛。\n   - 服装挂载：基于颈部与双肩关键点（或人脸下颌向下推算的肩颈锚点），贴合一件【深酒红丝绒白毛边圣诞小披肩/斗篷】，领口系暖金丝带蝴蝶结；披肩宽度随人与镜头距离自适应缩放，并跟随歪头与肩膀起伏轻微摆动。\n\n3. 男生装扮——“氛围感复古圣诞老人”（帅气有梗，不油腻）：\n   - 头部配饰：佩戴一顶复古深酒红绒面圣诞帽（非刺眼荧光红），帽檐为蓬松暖白毛绒，帽尾向一侧自然垂落并带白色毛球。\n   - 面部配饰：鼻梁架一副极细的复古金丝圆框眼镜（镜片带轻微暖光反光）；下巴与唇周贴合蓬松、带柔和边缘过渡的卷曲白胡子（需跟随张嘴动作微调位置，不要死板遮挡嘴巴）。\n   - 服装挂载：肩颈区域贴合【红底厚白毛领圣诞大衣披肩】，搭配金色扣饰。\n\n4. 物理弹性微动（提升真实感的核心）：\n   - 为女生鹿角上的小铃铛、男生圣诞帽垂落的毛球增加简易弹簧阻尼物理（Spring Physics），用户左右歪头或晃动时，挂件和帽尾有 0.15~0.25s 的延迟惯性摆动。\n\n5. 触发与拍立得定格状态机（严格收敛，防误触）：\n   - 状态流转：IDLE -> BURST -> FREEZE -> RESETTING -> IDLE。\n   - 触发方式：支持“张开手掌”或“抬头仰视（增加滞回防抖：抬头超过 18° 持续 200ms 触发，回正至 8° 以下才允许下次计数）”，并保留点击屏幕兜底。\n   - 爆发与定格：触发后雪花瞬间加密加速，金色星尘粒子从画面中心炸开，随后 120ms 暖白相机闪光过曝 -> 截取当前带全套装扮的画面 -> 以拍立得复古相框形式从 1.08 倍弹性回弹定格至 0.78 倍（带 -3°~+3° 微倾角），并在 0.8s 内呈现“从微微泛白低饱和渐变为清晰暖色调”的显影过程；定格期间后方实时画面与大雪继续动态播放。\n   - 停留 3 秒后淡出复位，冷却 1.5 秒。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "layout": "双人画面实时分流，低饱和糖霜酒红装饰，左右角可纠正。冻结只取带妆人物而非按钮、闪光。"
  },
  "requirements": [
    {
      "description": "人脸属性分流与独立模式切换",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "id": "R0"
    },
    {
      "description": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "id": "R1"
    },
    {
      "description": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "id": "R2"
    },
    {
      "description": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "id": "R3"
    },
    {
      "description": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "id": "R4"
    }
  ],
  "elements": [
    {
      "name": "人像",
      "description": "9:16 上下文沿用旧工程相机与冷金树光，脸部保留亮区。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "Camera",
            "method": "builtin",
            "description": "Camera"
          }
        ],
        "description": "9:16 上下文沿用旧工程相机与冷金树光，脸部保留亮区。"
      },
      "id": "portrait"
    },
    {
      "name": "分流",
      "description": "APJS 同帧人脸属性按 index 与 ID 谨慎关联，按 ID 跟随，不保存人脸。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "FaceAttributeInterface",
            "method": "builtin",
            "description": "FaceAttributeInterface"
          }
        ],
        "description": "APJS 同帧人脸属性按 index 与 ID 谨慎关联，按 ID 跟随，不保存人脸。"
      },
      "id": "auto"
    },
    {
      "name": "雪夜微醺",
      "description": "颊鼻尖与眼下变换的低饱和蜜桃玫瑰渐变；眼尾下金点，眨眼/转脸时淡化。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_blush.png",
            "method": "authored",
            "description": "deer_blush.png"
          },
          {
            "role": "deer_glint.png",
            "method": "authored",
            "description": "deer_glint.png"
          }
        ],
        "description": "颊鼻尖与眼下变换的低饱和蜜桃玫瑰渐变；眼尾下金点，眨眼/转脸时淡化。"
      },
      "id": "blush"
    },
    {
      "name": "鹿角",
      "description": "绒鹿角、毛耳、果实与左右金铃，挂在额头上方。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_crown.png",
            "method": "authored",
            "description": "deer_crown.png"
          },
          {
            "role": "deer_bell.png",
            "method": "authored",
            "description": "deer_bell.png"
          }
        ],
        "description": "绒鹿角、毛耳、果实与左右金铃，挂在额头上方。"
      },
      "id": "antler"
    },
    {
      "name": "小披肩",
      "description": "酒红绒披肩、金丝带、白毛边；跟随下巴估算肩颈。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_cape.png",
            "method": "authored",
            "description": "deer_cape.png"
          }
        ],
        "description": "酒红绒披肩、金丝带、白毛边；跟随下巴估算肩颈。"
      },
      "id": "deerbody"
    },
    {
      "name": "圣诞帽",
      "description": "暖白毛绒边的酒红帽和右侧毛球。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_hat.png",
            "method": "authored",
            "description": "santa_hat.png"
          },
          {
            "role": "santa_pom.png",
            "method": "authored",
            "description": "santa_pom.png"
          }
        ],
        "description": "暖白毛绒边的酒红帽和右侧毛球。"
      },
      "id": "hat"
    },
    {
      "name": "圆眼镜",
      "description": "镜框沿两眼定标，金丝加暖反光。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_glasses.png",
            "method": "authored",
            "description": "santa_glasses.png"
          }
        ],
        "description": "镜框沿两眼定标，金丝加暖反光。"
      },
      "id": "glasses"
    },
    {
      "name": "卷须",
      "description": "唇部中心和嘴角决定胡须位置，按张嘴量调整孔高。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_beard.png",
            "method": "authored",
            "description": "santa_beard.png"
          }
        ],
        "description": "唇部中心和嘴角决定胡须位置，按张嘴量调整孔高。"
      },
      "id": "beard"
    },
    {
      "name": "大衣",
      "description": "厚毛领金扣红大衣，以与披肩相同的下颌估算法放在脸下。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_coat.png",
            "method": "authored",
            "description": "santa_coat.png"
          }
        ],
        "description": "厚毛领金扣红大衣，以与披肩相同的下颌估算法放在脸下。"
      },
      "id": "santabody"
    }
  ],
  "ui_elements": [
    {
      "name": "手动切换",
      "description": "半透明角标。单人左上，双人按画面左右匹配。单点依次自动/女生麋鹿/男生圣诞老人，事件不透传。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "mode_auto.png",
            "method": "authored",
            "description": "mode_auto.png"
          },
          {
            "role": "mode_deer.png",
            "method": "authored",
            "description": "mode_deer.png"
          },
          {
            "role": "mode_santa.png",
            "method": "authored",
            "description": "mode_santa.png"
          }
        ],
        "description": "半透明角标。单人左上，双人按画面左右匹配。单点依次自动/女生麋鹿/男生圣诞老人，事件不透传。"
      },
      "id": "ui"
    },
    {
      "name": "拍立得",
      "description": "白边倾斜不超过3°，手写字与印章。",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "sources": [
          {
            "role": "frame.png",
            "method": "authored",
            "description": "frame.png"
          }
        ],
        "description": "白边倾斜不超过3°，手写字与印章。"
      },
      "id": "paper"
    },
    {
      "name": "定格",
      "description": "独立相机，在闪光峰值抓带妆实景，不含角标或白闪。",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "sources": [
          {
            "role": "CaptureFrameHelper",
            "method": "builtin",
            "description": "CaptureFrameHelper"
          }
        ],
        "description": "独立相机，在闪光峰值抓带妆实景，不含角标或白闪。"
      },
      "id": "picture"
    }
  ],
  "effects": [
    {
      "name": "跟随",
      "description": "按ID追踪106点，半侧脸减淡，衣领跟随下颌轻摆。",
      "design": {
        "requirement_ids": [
          "R0",
          "R1",
          "R2"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "portrait",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "按ID追踪106点，半侧脸减淡，衣领跟随下颌轻摆。"
      },
      "id": "glide"
    },
    {
      "name": "挂件惯性",
      "description": "阻尼弹簧让鹿铃和帽球略晚于头姿。",
      "design": {
        "requirement_ids": [
          "R1",
          "R2"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "antler",
            "role": "部件",
            "anchor": "锚点"
          },
          {
            "element_id": "hat",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "阻尼弹簧让鹿铃和帽球略晚于头姿。"
      },
      "id": "delayed"
    },
    {
      "name": "双层雪",
      "description": "快慢两层，爆发时数量和速度翻倍。",
      "design": {
        "requirement_ids": [
          "R3",
          "R4"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "portrait",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "快慢两层，爆发时数量和速度翻倍。"
      },
      "id": "snow"
    },
    {
      "name": "星尘",
      "description": "爆发时从画面中心喷出金色星光。",
      "design": {
        "requirement_ids": [
          "R3"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "portrait",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "爆发时从画面中心喷出金色星光。"
      },
      "id": "spark"
    },
    {
      "name": "暖闪",
      "description": "120ms 暖白过曝，峰值调用快照。",
      "design": {
        "requirement_ids": [
          "R3"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "portrait",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "120ms 暖白过曝，峰值调用快照。"
      },
      "id": "flash"
    },
    {
      "name": "显影",
      "description": "0.8s 由低饱和白雾到清晰暖色。",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "picture",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "0.8s 由低饱和白雾到清晰暖色。"
      },
      "id": "develop"
    },
    {
      "name": "回弹",
      "description": "1.08倍迅速回弹到0.78，随机正负3度。",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "paper",
            "role": "部件",
            "anchor": "锚点"
          }
        ],
        "description": "1.08倍迅速回弹到0.78，随机正负3度。"
      },
      "id": "pop"
    }
  ],
  "behavior": {
    "states": [
      {
        "description": "干净2秒后开放触发",
        "initial": true,
        "visible_element_ids": [
          "portrait",
          "auto",
          "blush",
          "antler",
          "deerbody",
          "hat",
          "glasses",
          "beard",
          "santabody",
          "ui"
        ],
        "active_effect_ids": [
          "snow",
          "glide",
          "delayed"
        ],
        "enabled_interaction_ids": [
          "style",
          "start"
        ],
        "id": "IDLE"
      },
      {
        "description": "中央星尘、双倍雪、暖闪和捕获",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "auto",
          "blush",
          "antler",
          "deerbody",
          "hat",
          "glasses",
          "beard",
          "santabody",
          "ui"
        ],
        "active_effect_ids": [
          "snow",
          "glide",
          "delayed",
          "spark",
          "flash"
        ],
        "enabled_interaction_ids": [
          "snap"
        ],
        "id": "BURST"
      },
      {
        "description": "背景实时，静止照片显影后稍停",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "auto",
          "blush",
          "antler",
          "deerbody",
          "hat",
          "glasses",
          "beard",
          "santabody",
          "ui",
          "paper",
          "picture"
        ],
        "active_effect_ids": [
          "snow",
          "glide",
          "delayed",
          "pop",
          "develop"
        ],
        "enabled_interaction_ids": [
          "reset"
        ],
        "id": "FREEZE"
      },
      {
        "description": "淡出，冷却1.5秒",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "auto",
          "blush",
          "antler",
          "deerbody",
          "hat",
          "glasses",
          "beard",
          "santabody",
          "ui"
        ],
        "active_effect_ids": [
          "snow",
          "glide",
          "delayed"
        ],
        "enabled_interaction_ids": [
          "ready"
        ],
        "id": "RESETTING"
      }
    ],
    "interactions": [
      {
        "affected_element_ids": [
          "ui",
          "auto",
          "portrait"
        ],
        "effect_ids": [
          "glide",
          "delayed"
        ],
        "requirement_ids": [
          "R0",
          "R1",
          "R2"
        ],
        "from_state_ids": [
          "IDLE"
        ],
        "id": "style",
        "trigger": "点中角落衣橱只改当前人物",
        "target": "实时相机",
        "to_state_id": "IDLE",
        "response": "IDLE→IDLE"
      },
      {
        "affected_element_ids": [
          "portrait"
        ],
        "effect_ids": [
          "snow",
          "flash",
          "spark"
        ],
        "requirement_ids": [
          "R3"
        ],
        "from_state_ids": [
          "IDLE"
        ],
        "id": "start",
        "trigger": "张掌、仰头保持或点按非UI区域",
        "target": "实时相机",
        "to_state_id": "BURST",
        "response": "IDLE→BURST"
      },
      {
        "affected_element_ids": [
          "paper",
          "picture"
        ],
        "effect_ids": [
          "develop",
          "pop"
        ],
        "requirement_ids": [
          "R3",
          "R4"
        ],
        "from_state_ids": [
          "BURST"
        ],
        "id": "snap",
        "trigger": "暖闪峰抓拍",
        "target": "实时相机",
        "to_state_id": "FREEZE",
        "response": "BURST→FREEZE"
      },
      {
        "affected_element_ids": [
          "paper",
          "picture"
        ],
        "effect_ids": [
          "snow"
        ],
        "requirement_ids": [
          "R4"
        ],
        "from_state_ids": [
          "FREEZE"
        ],
        "id": "reset",
        "trigger": "3秒到期后淡出",
        "target": "实时相机",
        "to_state_id": "RESETTING",
        "response": "FREEZE→RESETTING"
      },
      {
        "affected_element_ids": [
          "portrait"
        ],
        "effect_ids": [
          "snow"
        ],
        "requirement_ids": [
          "R4"
        ],
        "from_state_ids": [
          "RESETTING"
        ],
        "id": "ready",
        "trigger": "冷却结束",
        "target": "实时相机",
        "to_state_id": "IDLE",
        "response": "RESETTING→IDLE"
      }
    ]
  },
  "tasks": [
    {
      "id": "T0",
      "title": "人脸属性分流与独立模式切换",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "element_ids": [
          "auto",
          "portrait",
          "ui"
        ],
        "effect_ids": [
          "glide"
        ],
        "interaction_ids": [
          "style"
        ],
        "state_ids": [
          "IDLE"
        ],
        "depends_on": [],
        "check_ids": [
          "C0"
        ],
        "instructions": "内置双脸预览分别点两侧角标，核验独立、无穿透、最多两张脸和无脸退场。",
        "completion_criteria": "人脸属性分流与独立模式切换"
      },
      "progress": {
        "status": "implemented",
        "result": "原生属性双人跟随与两角独立换装已实现。",
        "remaining": "",
        "evidence_refs": [
          "evidence.bf2fcf04-e900-4464-ab55-ed046131c19a",
          "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
          "evidence.2276f473-9543-4b5c-9ce5-d3dc26443591"
        ]
      }
    },
    {
      "id": "T1",
      "title": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "element_ids": [
          "portrait",
          "blush",
          "antler",
          "deerbody"
        ],
        "effect_ids": [
          "delayed",
          "glide"
        ],
        "interaction_ids": [
          "style"
        ],
        "state_ids": [
          "IDLE"
        ],
        "depends_on": [
          "T0"
        ],
        "check_ids": [
          "C1"
        ],
        "instructions": "女眨眼、低头与双人画面中均无旧碎霜；鹿角和披肩随角度远近，铃铛具惯性。",
        "completion_criteria": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩"
      },
      "progress": {
        "status": "implemented",
        "result": "白霜已移除，低饱和妆、眼下小金点、毛绒鹿角、两侧独立吊铃和酒红披肩已挂载。",
        "remaining": "",
        "evidence_refs": [
          "evidence.2715df0d-7945-4532-9b40-d53dc704a1f4",
          "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
          "evidence.f3e4028f-55c1-4e8c-b5bc-eb2e029af81b",
          "evidence.689f262a-1f6a-4e97-8215-426b89b7508e"
        ]
      }
    },
    {
      "id": "T2",
      "title": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "element_ids": [
          "portrait",
          "hat",
          "glasses",
          "beard",
          "santabody"
        ],
        "effect_ids": [
          "delayed",
          "glide"
        ],
        "interaction_ids": [
          "style"
        ],
        "state_ids": [
          "IDLE"
        ],
        "depends_on": [
          "T0"
        ],
        "check_ids": [
          "C2"
        ],
        "instructions": "男开口视频核验镜框、嘴孔、帽、毛球、衣扣。头动时毛球延迟惯性。",
        "completion_criteria": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣"
      },
      "progress": {
        "status": "implemented",
        "result": "帽尾毛球、金丝眼镜、双开口卷胡须、白毛领外衣已完成。",
        "remaining": "",
        "evidence_refs": [
          "evidence.606d4308-f3b3-4b90-b98a-429337a29488",
          "evidence.05a751eb-e555-4299-b9ca-f70eb67ed6db",
          "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954"
        ]
      }
    },
    {
      "id": "T3",
      "title": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
      "design": {
        "requirement_ids": [
          "R3"
        ],
        "element_ids": [
          "portrait",
          "ui"
        ],
        "effect_ids": [
          "snow",
          "spark",
          "flash"
        ],
        "interaction_ids": [
          "start",
          "snap"
        ],
        "state_ids": [
          "IDLE",
          "BURST"
        ],
        "depends_on": [
          "T0"
        ],
        "check_ids": [
          "C3"
        ],
        "instructions": "实测掌心和点击，姿态阈值和重开边界回放，帧中核验金星与大雪、闪白。",
        "completion_criteria": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms"
      },
      "progress": {
        "status": "implemented",
        "result": "前两秒锁定、张掌/仰头/点击捕获、暖白闪及角标拦截已验证。",
        "remaining": "",
        "evidence_refs": [
          "evidence.689f262a-1f6a-4e97-8215-426b89b7508e",
          "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
          "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
          "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
        ]
      }
    },
    {
      "id": "T4",
      "title": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "element_ids": [
          "paper",
          "picture",
          "portrait"
        ],
        "effect_ids": [
          "snow",
          "develop",
          "pop"
        ],
        "interaction_ids": [
          "snap",
          "reset",
          "ready"
        ],
        "state_ids": [
          "BURST",
          "FREEZE",
          "RESETTING"
        ],
        "depends_on": [
          "T1",
          "T2",
          "T3"
        ],
        "check_ids": [
          "C4"
        ],
        "instructions": "双人视频前后截屏，检查0.8秒后框内静止框外动。回归和冷却内重复点按不二次触发。",
        "completion_criteria": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却"
      },
      "progress": {
        "status": "implemented",
        "result": "全套服饰定格、1.08到.78的弹性停靠、.8秒低饱和显影、3秒淡出、1.5秒冷却已实现。",
        "remaining": "",
        "evidence_refs": [
          "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
          "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
          "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "人脸属性分流与独立模式切换",
      "effect_ids": [
        "glide"
      ],
      "requirement_ids": [
        "R0"
      ],
      "element_ids": [
        "auto",
        "portrait",
        "ui"
      ],
      "interaction_ids": [
        "style"
      ],
      "state_ids": [
        "IDLE"
      ],
      "steps": [
        "内置双脸预览分别点两侧角标，核验独立、无穿透、最多两张脸和无脸退场。"
      ],
      "expected": "人脸属性分流与独立模式切换",
      "status": "passed",
      "id": "C0",
      "observation_refs": [
        "observation.duet_0"
      ],
      "evidence_refs": [
        "evidence.bf2fcf04-e900-4464-ab55-ed046131c19a",
        "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
        "evidence.2276f473-9543-4b5c-9ce5-d3dc26443591"
      ],
      "actual": "内置双人实测对照、无脸画面与模型模拟通过。相机不是身份认证；真机双人交叉、暗光、追踪 ID 重置仍需现场看。"
    },
    {
      "title": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
      "effect_ids": [
        "delayed",
        "glide"
      ],
      "requirement_ids": [
        "R1"
      ],
      "element_ids": [
        "portrait",
        "blush",
        "antler",
        "deerbody"
      ],
      "interaction_ids": [
        "style"
      ],
      "state_ids": [
        "IDLE"
      ],
      "steps": [
        "女眨眼、低头与双人画面中均无旧碎霜；鹿角和披肩随角度远近，铃铛具惯性。"
      ],
      "expected": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
      "status": "passed",
      "id": "C1",
      "observation_refs": [
        "observation.duet_1"
      ],
      "evidence_refs": [
        "evidence.2715df0d-7945-4532-9b40-d53dc704a1f4",
        "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
        "evidence.f3e4028f-55c1-4e8c-b5bc-eb2e029af81b",
        "evidence.689f262a-1f6a-4e97-8215-426b89b7508e"
      ],
      "actual": "眨眼、点头、双人和侧脸画面可用。用下颌和面宽估计肩位，未做真实双肩骨架或长发遮挡。"
    },
    {
      "title": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
      "effect_ids": [
        "delayed",
        "glide"
      ],
      "requirement_ids": [
        "R2"
      ],
      "element_ids": [
        "portrait",
        "hat",
        "glasses",
        "beard",
        "santabody"
      ],
      "interaction_ids": [
        "style"
      ],
      "state_ids": [
        "IDLE"
      ],
      "steps": [
        "男开口视频核验镜框、嘴孔、帽、毛球、衣扣。头动时毛球延迟惯性。"
      ],
      "expected": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
      "status": "passed",
      "id": "C2",
      "observation_refs": [
        "observation.duet_2"
      ],
      "evidence_refs": [
        "evidence.606d4308-f3b3-4b90-b98a-429337a29488",
        "evidence.05a751eb-e555-4299-b9ca-f70eb67ed6db",
        "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954"
      ],
      "actual": "正脸张闭口与半侧脸验证通过。大侧脸主动淡去须镜；不能替代真实 3D 侧向遮挡。"
    },
    {
      "title": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
      "effect_ids": [
        "snow",
        "spark",
        "flash"
      ],
      "requirement_ids": [
        "R3"
      ],
      "element_ids": [
        "portrait",
        "ui"
      ],
      "interaction_ids": [
        "start",
        "snap"
      ],
      "state_ids": [
        "IDLE",
        "BURST"
      ],
      "steps": [
        "实测掌心和点击，姿态阈值和重开边界回放，帧中核验金星与大雪、闪白。"
      ],
      "expected": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
      "status": "passed",
      "id": "C3",
      "observation_refs": [
        "observation.duet_3"
      ],
      "evidence_refs": [
        "evidence.689f262a-1f6a-4e97-8215-426b89b7508e",
        "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
        "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
        "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
      ],
      "actual": "编辑器手掌正例、点头反例、点击和仰头逻辑边界通过。缺少正向仰头达到18°的预置真人片，仰头正例是真实算法合成输入；机型性能、闪光实际毫秒精度未测。"
    },
    {
      "title": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
      "effect_ids": [
        "snow",
        "develop",
        "pop"
      ],
      "requirement_ids": [
        "R4"
      ],
      "element_ids": [
        "paper",
        "picture",
        "portrait"
      ],
      "interaction_ids": [
        "snap",
        "reset",
        "ready"
      ],
      "state_ids": [
        "BURST",
        "FREEZE",
        "RESETTING"
      ],
      "steps": [
        "双人视频前后截屏，检查0.8秒后框内静止框外动。回归和冷却内重复点按不二次触发。"
      ],
      "expected": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
      "status": "passed",
      "id": "C4",
      "observation_refs": [
        "observation.duet_4"
      ],
      "evidence_refs": [
        "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
        "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
        "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
      ],
      "actual": "静止相片和动态背景已做独立像素对照；自动淡出、冷却退回及复拍通过。仅像塑编辑器实录，尚未上传到手机或发布。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.46bbb006-7067-4945-b4fd-cb454d4bbbb3",
  "status": "completed",
  "created_by": {
    "agent_name": "codex"
  },
  "confirmation": {
    "final_effect": "请帮我全面重构当前的圣诞 AR 特效，解决“碎霜不自然”和“玩法单薄”的问题，升级为【男女分流圣诞变装 + 拍立得定格】特效，并支持多人同框（最多识别 2 张人脸）。\n\n【核心视觉与分流逻辑】\n1. 性别识别与兜底切换（关键）：\n   - 接入当前环境支持的人脸属性/性别识别能力（若当前为 Web 预览环境且无现成性别模型，请接入轻量前端识别或预留标准接口）。\n   - 同时必须在界面角落提供一个极简半透明切换按钮：【自动 / 女生麋鹿 / 男生圣诞老人】，防止短发女生或光线暗时误判，也方便我本地调试。\n   - 支持双人同框：画面中出现两个人时，各自独立渲染对应的装扮与头部追踪。\n\n2. 女生装扮——“圣诞红绒麋鹿少女”（甜美精致，拒绝廉价感）：\n   - 妆容重构：彻底移除之前生硬的睫毛/眉毛白霜！改为自然的【雪夜微醺妆】：鼻尖、眼下与双颊叠加柔和低饱和蜜桃红/玫瑰红渐变腮红，眼尾下方点缀 2~3 颗极细微的暖金色星芒高光点（随面部追踪且在眨眼/侧脸时自然淡化）。\n   - 头部配饰：额头上方佩戴一对奶咖色绒面小鹿角，鹿角根部点缀酒红色毛绒耳、冬青红果与金色小铃铛。\n   - 服装挂载：基于颈部与双肩关键点（或人脸下颌向下推算的肩颈锚点），贴合一件【深酒红丝绒白毛边圣诞小披肩/斗篷】，领口系暖金丝带蝴蝶结；披肩宽度随人与镜头距离自适应缩放，并跟随歪头与肩膀起伏轻微摆动。\n\n3. 男生装扮——“氛围感复古圣诞老人”（帅气有梗，不油腻）：\n   - 头部配饰：佩戴一顶复古深酒红绒面圣诞帽（非刺眼荧光红），帽檐为蓬松暖白毛绒，帽尾向一侧自然垂落并带白色毛球。\n   - 面部配饰：鼻梁架一副极细的复古金丝圆框眼镜（镜片带轻微暖光反光）；下巴与唇周贴合蓬松、带柔和边缘过渡的卷曲白胡子（需跟随张嘴动作微调位置，不要死板遮挡嘴巴）。\n   - 服装挂载：肩颈区域贴合【红底厚白毛领圣诞大衣披肩】，搭配金色扣饰。\n\n4. 物理弹性微动（提升真实感的核心）：\n   - 为女生鹿角上的小铃铛、男生圣诞帽垂落的毛球增加简易弹簧阻尼物理（Spring Physics），用户左右歪头或晃动时，挂件和帽尾有 0.15~0.25s 的延迟惯性摆动。\n\n5. 触发与拍立得定格状态机（严格收敛，防误触）：\n   - 状态流转：IDLE -> BURST -> FREEZE -> RESETTING -> IDLE。\n   - 触发方式：支持“张开手掌”或“抬头仰视（增加滞回防抖：抬头超过 18° 持续 200ms 触发，回正至 8° 以下才允许下次计数）”，并保留点击屏幕兜底。\n   - 爆发与定格：触发后雪花瞬间加密加速，金色星尘粒子从画面中心炸开，随后 120ms 暖白相机闪光过曝 -> 截取当前带全套装扮的画面 -> 以拍立得复古相框形式从 1.08 倍弹性回弹定格至 0.78 倍（带 -3°~+3° 微倾角），并在 0.8s 内呈现“从微微泛白低饱和渐变为清晰暖色调”的显影过程；定格期间后方实时画面与大雪继续动态播放。\n   - 停留 3 秒后淡出复位，冷却 1.5 秒。",
    "input_refs": [
      "Sentinel_eb82585220a08191beb8c2916fb83492"
    ],
    "mode": "user"
  },
  "changes": [
    {
      "change_id": "change.fdd57689-2cc3-40e6-85f5-12cf7d547a4d",
      "before": {
        "fields": {},
        "items": [
          {
            "collection": "tasks",
            "id": "T0",
            "item": {
              "id": "T0",
              "title": "人脸属性分流与独立模式切换",
              "design": {
                "requirement_ids": [
                  "R0"
                ],
                "element_ids": [
                  "auto",
                  "portrait",
                  "ui"
                ],
                "effect_ids": [
                  "glide"
                ],
                "interaction_ids": [
                  "style"
                ],
                "state_ids": [
                  "IDLE"
                ],
                "depends_on": [],
                "check_ids": [
                  "C0"
                ],
                "instructions": "内置双脸预览分别点两侧角标，核验独立、无穿透、最多两张脸和无脸退场。",
                "completion_criteria": "人脸属性分流与独立模式切换"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C0",
            "item": {
              "title": "人脸属性分流与独立模式切换",
              "effect_ids": [
                "glide"
              ],
              "requirement_ids": [
                "R0"
              ],
              "element_ids": [
                "auto",
                "portrait",
                "ui"
              ],
              "interaction_ids": [
                "style"
              ],
              "state_ids": [
                "IDLE"
              ],
              "steps": [
                "内置双脸预览分别点两侧角标，核验独立、无穿透、最多两张脸和无脸退场。"
              ],
              "expected": "人脸属性分流与独立模式切换",
              "id": "C0"
            }
          },
          {
            "collection": "tasks",
            "id": "T1",
            "item": {
              "id": "T1",
              "title": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
              "design": {
                "requirement_ids": [
                  "R1"
                ],
                "element_ids": [
                  "portrait",
                  "blush",
                  "antler",
                  "deerbody"
                ],
                "effect_ids": [
                  "delayed",
                  "glide"
                ],
                "interaction_ids": [
                  "style"
                ],
                "state_ids": [
                  "IDLE"
                ],
                "depends_on": [
                  "T0"
                ],
                "check_ids": [
                  "C1"
                ],
                "instructions": "女眨眼、低头与双人画面中均无旧碎霜；鹿角和披肩随角度远近，铃铛具惯性。",
                "completion_criteria": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C1",
            "item": {
              "title": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
              "effect_ids": [
                "delayed",
                "glide"
              ],
              "requirement_ids": [
                "R1"
              ],
              "element_ids": [
                "portrait",
                "blush",
                "antler",
                "deerbody"
              ],
              "interaction_ids": [
                "style"
              ],
              "state_ids": [
                "IDLE"
              ],
              "steps": [
                "女眨眼、低头与双人画面中均无旧碎霜；鹿角和披肩随角度远近，铃铛具惯性。"
              ],
              "expected": "微醺麋鹿：柔妆、眼尾金芒、鹿角铃铛和金蝴蝶领披肩",
              "id": "C1"
            }
          },
          {
            "collection": "tasks",
            "id": "T2",
            "item": {
              "id": "T2",
              "title": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
              "design": {
                "requirement_ids": [
                  "R2"
                ],
                "element_ids": [
                  "portrait",
                  "hat",
                  "glasses",
                  "beard",
                  "santabody"
                ],
                "effect_ids": [
                  "delayed",
                  "glide"
                ],
                "interaction_ids": [
                  "style"
                ],
                "state_ids": [
                  "IDLE"
                ],
                "depends_on": [
                  "T0"
                ],
                "check_ids": [
                  "C2"
                ],
                "instructions": "男开口视频核验镜框、嘴孔、帽、毛球、衣扣。头动时毛球延迟惯性。",
                "completion_criteria": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C2",
            "item": {
              "title": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
              "effect_ids": [
                "delayed",
                "glide"
              ],
              "requirement_ids": [
                "R2"
              ],
              "element_ids": [
                "portrait",
                "hat",
                "glasses",
                "beard",
                "santabody"
              ],
              "interaction_ids": [
                "style"
              ],
              "state_ids": [
                "IDLE"
              ],
              "steps": [
                "男开口视频核验镜框、嘴孔、帽、毛球、衣扣。头动时毛球延迟惯性。"
              ],
              "expected": "圣诞老人：酒红帽、毛球、眼镜、吐字跟随胡须、大衣",
              "id": "C2"
            }
          },
          {
            "collection": "tasks",
            "id": "T3",
            "item": {
              "id": "T3",
              "title": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
              "design": {
                "requirement_ids": [
                  "R3"
                ],
                "element_ids": [
                  "portrait",
                  "ui"
                ],
                "effect_ids": [
                  "snow",
                  "spark",
                  "flash"
                ],
                "interaction_ids": [
                  "start",
                  "snap"
                ],
                "state_ids": [
                  "IDLE",
                  "BURST"
                ],
                "depends_on": [
                  "T0"
                ],
                "check_ids": [
                  "C3"
                ],
                "instructions": "实测掌心和点击，姿态阈值和重开边界回放，帧中核验金星与大雪、闪白。",
                "completion_criteria": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C3",
            "item": {
              "title": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
              "effect_ids": [
                "snow",
                "spark",
                "flash"
              ],
              "requirement_ids": [
                "R3"
              ],
              "element_ids": [
                "portrait",
                "ui"
              ],
              "interaction_ids": [
                "start",
                "snap"
              ],
              "state_ids": [
                "IDLE",
                "BURST"
              ],
              "steps": [
                "实测掌心和点击，姿态阈值和重开边界回放，帧中核验金星与大雪、闪白。"
              ],
              "expected": "两秒保护、张掌、仰头18度200ms回正8度、点按，暖闪120ms",
              "id": "C3"
            }
          },
          {
            "collection": "tasks",
            "id": "T4",
            "item": {
              "id": "T4",
              "title": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
              "design": {
                "requirement_ids": [
                  "R4"
                ],
                "element_ids": [
                  "paper",
                  "picture",
                  "portrait"
                ],
                "effect_ids": [
                  "snow",
                  "develop",
                  "pop"
                ],
                "interaction_ids": [
                  "snap",
                  "reset",
                  "ready"
                ],
                "state_ids": [
                  "BURST",
                  "FREEZE",
                  "RESETTING"
                ],
                "depends_on": [
                  "T1",
                  "T2",
                  "T3"
                ],
                "check_ids": [
                  "C4"
                ],
                "instructions": "双人视频前后截屏，检查0.8秒后框内静止框外动。回归和冷却内重复点按不二次触发。",
                "completion_criteria": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C4",
            "item": {
              "title": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
              "effect_ids": [
                "snow",
                "develop",
                "pop"
              ],
              "requirement_ids": [
                "R4"
              ],
              "element_ids": [
                "paper",
                "picture",
                "portrait"
              ],
              "interaction_ids": [
                "snap",
                "reset",
                "ready"
              ],
              "state_ids": [
                "BURST",
                "FREEZE",
                "RESETTING"
              ],
              "steps": [
                "双人视频前后截屏，检查0.8秒后框内静止框外动。回归和冷却内重复点按不二次触发。"
              ],
              "expected": "全套装扮定格、1.08至0.78回弹、0.8秒显影、动静分离、3秒返回和1.5秒冷却",
              "id": "C4"
            }
          }
        ]
      },
      "patch": {
        "operations": [
          {
            "op": "update",
            "collection": "tasks",
            "id": "T0",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "原生属性双人跟随与两角独立换装已实现。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.bf2fcf04-e900-4464-ab55-ed046131c19a",
                  "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
                  "evidence.2276f473-9543-4b5c-9ce5-d3dc26443591"
                ]
              }
            }
          },
          {
            "op": "update",
            "collection": "checks",
            "id": "C0",
            "patch": {
              "observation_refs": [
                "observation.duet_0"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.bf2fcf04-e900-4464-ab55-ed046131c19a",
                "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
                "evidence.2276f473-9543-4b5c-9ce5-d3dc26443591"
              ],
              "actual": "内置双人实测对照、无脸画面与模型模拟通过。相机不是身份认证；真机双人交叉、暗光、追踪 ID 重置仍需现场看。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T1",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "白霜已移除，低饱和妆、眼下小金点、毛绒鹿角、两侧独立吊铃和酒红披肩已挂载。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.2715df0d-7945-4532-9b40-d53dc704a1f4",
                  "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
                  "evidence.f3e4028f-55c1-4e8c-b5bc-eb2e029af81b",
                  "evidence.689f262a-1f6a-4e97-8215-426b89b7508e"
                ]
              }
            }
          },
          {
            "op": "update",
            "collection": "checks",
            "id": "C1",
            "patch": {
              "observation_refs": [
                "observation.duet_1"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.2715df0d-7945-4532-9b40-d53dc704a1f4",
                "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
                "evidence.f3e4028f-55c1-4e8c-b5bc-eb2e029af81b",
                "evidence.689f262a-1f6a-4e97-8215-426b89b7508e"
              ],
              "actual": "眨眼、点头、双人和侧脸画面可用。用下颌和面宽估计肩位，未做真实双肩骨架或长发遮挡。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T2",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "帽尾毛球、金丝眼镜、双开口卷胡须、白毛领外衣已完成。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.606d4308-f3b3-4b90-b98a-429337a29488",
                  "evidence.05a751eb-e555-4299-b9ca-f70eb67ed6db",
                  "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954"
                ]
              }
            }
          },
          {
            "op": "update",
            "collection": "checks",
            "id": "C2",
            "patch": {
              "observation_refs": [
                "observation.duet_2"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.606d4308-f3b3-4b90-b98a-429337a29488",
                "evidence.05a751eb-e555-4299-b9ca-f70eb67ed6db",
                "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954"
              ],
              "actual": "正脸张闭口与半侧脸验证通过。大侧脸主动淡去须镜；不能替代真实 3D 侧向遮挡。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T3",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "前两秒锁定、张掌/仰头/点击捕获、暖白闪及角标拦截已验证。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.689f262a-1f6a-4e97-8215-426b89b7508e",
                  "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
                  "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
                  "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
                ]
              }
            }
          },
          {
            "op": "update",
            "collection": "checks",
            "id": "C3",
            "patch": {
              "observation_refs": [
                "observation.duet_3"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.689f262a-1f6a-4e97-8215-426b89b7508e",
                "evidence.6725c3cd-b54d-49b4-8d67-6d4c8a54aac4",
                "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
                "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
              ],
              "actual": "编辑器手掌正例、点头反例、点击和仰头逻辑边界通过。缺少正向仰头达到18°的预置真人片，仰头正例是真实算法合成输入；机型性能、闪光实际毫秒精度未测。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T4",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "全套服饰定格、1.08到.78的弹性停靠、.8秒低饱和显影、3秒淡出、1.5秒冷却已实现。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
                  "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
                  "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
                ]
              }
            }
          },
          {
            "op": "update",
            "collection": "checks",
            "id": "C4",
            "patch": {
              "observation_refs": [
                "observation.duet_4"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.f1cf7ebc-51f0-46ff-9b02-c648154db954",
                "evidence.5e64b710-066f-499f-bc10-d9e85c3ece12",
                "evidence.f2df76aa-4e94-4732-9bbd-85c34614052a"
              ],
              "actual": "静止相片和动态背景已做独立像素对照；自动淡出、冷却退回及复拍通过。仅像塑编辑器实录，尚未上传到手机或发布。"
            }
          }
        ]
      },
      "reason": "仅回填已批准双人设计的桌面验证结果、已实现任务与实测边界，不改变用户要求。",
      "input_refs": [
        "Sentinel_eb82585220a08191beb8c2916fb83492"
      ],
      "affected_ids": [
        "T0",
        "C0",
        "T1",
        "C1",
        "T2",
        "C2",
        "T3",
        "C3",
        "T4",
        "C4"
      ],
      "status": "applied",
      "confirmation": null
    }
  ],
  "implementation_route": "orion"
}
```
