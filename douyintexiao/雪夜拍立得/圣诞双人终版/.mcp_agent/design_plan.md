# 圣诞双人终版 · 霜夜留影

状态：completed

实现路线：Orion

最新一版整体效果非常棒（眼部粒子避让、男生眼镜、纽扣、拍立得滑出和无 UI 画面都很满意）。请做最后一轮极小范围的收尾修复，不要改动其他已验证正常的逻辑：

1. 修复进出拍立得瞬间“闪现素颜黑 T 恤”的跳变穿帮（核心）：
   - 在 BURST 闪光峰值过渡帧、FREEZE 定格态及 RESETTING 滑出态下，后方的模糊压暗背景层必须基于“已叠加圣诞服装、头饰与妆容的完整渲染帧”进行模糊和压暗，绝不能回退渲染裸摄像头原画面。
   - 同时保证从闪光结束到拍立得相框入场之间无缝衔接（0 帧空窗），拍立得滑出后背景平滑解除模糊与压暗，彻底消除穿帮与跳变。

2. 女生鹿角发箍上移至发际线内：
   - 将女生鹿角发箍的红褐色圆弧带沿头顶方向再上移（约脸高的 5%~7%），使其紧贴发际线上缘并自然隐藏/融入头顶黑发中（可进一步降低发箍条在额头中段的不透明度，保留两侧接入耳后的弧度），严禁横切在额头皮肤正中。

3. 打散女生眉梢落霜，去掉“连续白线感”：
   - 保持当前落霜整体亮度与色调不变，但打破女生眉毛上缘过于均匀连续的霜线排布：减少中段连续实白雾感，改为大小不一、疏密错落、带细微空隙的碎冰晶点簇（眉尾略密、眉中零星点缀、眉头自然淡出），像真实雪花落在眉梢上一样自然。

```json
{
  "title": "圣诞双人终版 · 霜夜留影",
  "objective": "只修复双人穿戴背景在相纸进出时的连续性、女发箍和女眉霜，保持既有触发、服饰、粒子和调试入口。",
  "workflow": "EffectWorkflow",
  "implementation_route": "orion",
  "input_refs": [
    "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
  ],
  "user_view": {
    "final_effect": "最新一版整体效果非常棒（眼部粒子避让、男生眼镜、纽扣、拍立得滑出和无 UI 画面都很满意）。请做最后一轮极小范围的收尾修复，不要改动其他已验证正常的逻辑：\n\n1. 修复进出拍立得瞬间“闪现素颜黑 T 恤”的跳变穿帮（核心）：\n   - 在 BURST 闪光峰值过渡帧、FREEZE 定格态及 RESETTING 滑出态下，后方的模糊压暗背景层必须基于“已叠加圣诞服装、头饰与妆容的完整渲染帧”进行模糊和压暗，绝不能回退渲染裸摄像头原画面。\n   - 同时保证从闪光结束到拍立得相框入场之间无缝衔接（0 帧空窗），拍立得滑出后背景平滑解除模糊与压暗，彻底消除穿帮与跳变。\n\n2. 女生鹿角发箍上移至发际线内：\n   - 将女生鹿角发箍的红褐色圆弧带沿头顶方向再上移（约脸高的 5%~7%），使其紧贴发际线上缘并自然隐藏/融入头顶黑发中（可进一步降低发箍条在额头中段的不透明度，保留两侧接入耳后的弧度），严禁横切在额头皮肤正中。\n\n3. 打散女生眉梢落霜，去掉“连续白线感”：\n   - 保持当前落霜整体亮度与色调不变，但打破女生眉毛上缘过于均匀连续的霜线排布：减少中段连续实白雾感，改为大小不一、疏密错落、带细微空隙的碎冰晶点簇（眉尾略密、眉中零星点缀、眉头自然淡出），像真实雪花落在眉梢上一样自然。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "layout": "衣装渲染组后取已完成合成纹理，背景和曝光独立，相纸退出后平滑解暗；仅女发箍、女霜换图。"
  },
  "requirements": [
    {
      "description": "隔离原生穿戴画面并保持跟踪/状态机",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
      ],
      "id": "R0"
    },
    {
      "description": "仅女生发箍沿脸部上轴抬升，淡化中央",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
      ],
      "id": "R1"
    },
    {
      "description": "仅女生眉尾碎晶分簇，男生资源不动",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
      ],
      "id": "R2"
    },
    {
      "description": "暖闪独立于暗背景并维持避眼及所有旧按钮",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
      ],
      "id": "R3"
    },
    {
      "description": "源纹理实时，曝光到显影不断档，退场平滑解暗",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
      ],
      "id": "R4"
    }
  ],
  "elements": [
    {
      "name": "人像",
      "description": "逐帧滚转五官安全区和人像/头发/原衣/肩颈估计；保持面部清亮。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "bokeh.png",
            "method": "authored",
            "description": "bokeh.png"
          },
          {
            "role": "NoelBokehMask.omtl",
            "method": "authored",
            "description": "NoelBokehMask.omtl"
          }
        ],
        "description": "逐帧滚转五官安全区和人像/头发/原衣/肩颈估计；保持面部清亮。"
      },
      "id": "portrait"
    },
    {
      "name": "分流",
      "description": "保留官方属性与独立绑定，调试时按画面左右换装。",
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
        "description": "保留官方属性与独立绑定，调试时按画面左右换装。"
      },
      "id": "auto"
    },
    {
      "name": "雪夜微醺",
      "description": "女款眉头淡出、眉尾簇状碎霜，男款维持原样。",
      "design": {
        "requirement_ids": [
          "R2"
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
          },
          {
            "role": "frost_mist.png",
            "method": "authored",
            "description": "frost_mist.png"
          },
          {
            "role": "frost_ice_luxe.png",
            "method": "authored",
            "description": "frost_ice_luxe.png"
          },
          {
            "role": "frost_ice_deer.png",
            "method": "authored",
            "description": "女款眉尾冰晶"
          }
        ],
        "description": "女款眉头淡出、眉尾簇状碎霜，男款维持原样。"
      },
      "id": "blush"
    },
    {
      "name": "鹿角",
      "description": "女款沿头顶上移脸高约6%，中段箍淡化不切入额头。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_snow_final.png",
            "method": "authored",
            "description": "鹿角、绒耳与微雪"
          }
        ],
        "description": "女款沿头顶上移脸高约6%，中段箍淡化不切入额头。"
      },
      "id": "antler"
    },
    {
      "name": "小披肩",
      "description": "领口沿颈向下移约7%脸高，披肩衔接肩颈羽化；暗金扣缩小约三分之一。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_dress_luxe.png",
            "method": "authored",
            "description": "deer_dress_luxe.png"
          },
          {
            "role": "deer_cape_luxe.png",
            "method": "authored",
            "description": "deer_cape_luxe.png"
          },
          {
            "role": "NoelTailor.omtl",
            "method": "authored",
            "description": "NoelTailor.omtl"
          }
        ],
        "description": "领口沿颈向下移约7%脸高，披肩衔接肩颈羽化；暗金扣缩小约三分之一。"
      },
      "id": "deerbody"
    },
    {
      "name": "圣诞帽",
      "description": "帽檐上缘加微雪和低调冷光。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_cap_luxe.png",
            "method": "authored",
            "description": "santa_cap_luxe.png"
          },
          {
            "role": "santa_pom.png",
            "method": "authored",
            "description": "santa_pom.png"
          },
          {
            "role": "cap_shade.png",
            "method": "authored",
            "description": "cap_shade.png"
          }
        ],
        "description": "帽檐上缘加微雪和低调冷光。"
      },
      "id": "hat"
    },
    {
      "name": "圆眼镜",
      "description": "镜圈增大19%，镜片下移，镜腿延伸，鼻梁架加宽。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_specs_luxe.png",
            "method": "authored",
            "description": "santa_specs_luxe.png"
          }
        ],
        "description": "镜圈增大19%，镜片下移，镜腿延伸，鼻梁架加宽。"
      },
      "id": "glasses"
    },
    {
      "name": "露下颌与领口软影",
      "description": "去掉原有所有胡须图层。露出下颌与嘴唇，颈口软影。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "cap_shade.png",
            "method": "authored",
            "description": "cap_shade.png"
          }
        ],
        "description": "去掉原有所有胡须图层。露出下颌与嘴唇，颈口软影。"
      },
      "id": "beard"
    },
    {
      "name": "大衣",
      "description": "重叠区域门襟完整连续，修正底端灰块，缩小金扣和凹影。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_torso_luxe.png",
            "method": "authored",
            "description": "santa_torso_luxe.png"
          },
          {
            "role": "NoelFallback.omtl",
            "method": "authored",
            "description": "NoelFallback.omtl"
          }
        ],
        "description": "重叠区域门襟完整连续，修正底端灰块，缩小金扣和凹影。"
      },
      "id": "santabody"
    }
  ],
  "ui_elements": [
    {
      "name": "手动切换",
      "description": "右上透明触控区，默认隐藏；只在显示状态可点两人独立校正，不运行拍照。",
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
        "description": "右上透明触控区，默认隐藏；只在显示状态可点两人独立校正，不运行拍照。"
      },
      "id": "ui"
    },
    {
      "name": "拍立得",
      "description": "0.78 倍微倾软影，350ms 顺时针 6 度向下滑出，前半不淡出。",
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
        "description": "0.78 倍微倾软影，350ms 顺时针 6 度向下滑出，前半不淡出。"
      },
      "id": "paper"
    },
    {
      "name": "定格",
      "description": "底片抓带妆图一张，滤镜显影。背后实时相机双通高斯，压暗约40%，纸框软影。",
      "design": {
        "requirement_ids": [
          "R4"
        ],
        "sources": [
          {
            "role": "NoelBackdrop.omtl",
            "method": "authored",
            "description": "NoelBackdrop.omtl"
          },
          {
            "role": "print_shadow.png",
            "method": "authored",
            "description": "print_shadow.png"
          }
        ],
        "description": "底片抓带妆图一张，滤镜显影。背后实时相机双通高斯，压暗约40%，纸框软影。"
      },
      "id": "picture"
    }
  ],
  "effects": [
    {
      "name": "跟随",
      "description": "整体衣装与肩暂稳、双人边界退让，低位交叉处对衣襟做轻量补片。",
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
        "description": "整体衣装与肩暂稳、双人边界退让，低位交叉处对衣襟做轻量补片。"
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
      "description": "双层视差雪，按照两脸滚转椭圆和粒子半径柔隐；抓拍预清场。",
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
        "description": "双层视差雪，按照两脸滚转椭圆和粒子半径柔隐；抓拍预清场。"
      },
      "id": "snow"
    },
    {
      "name": "星尘",
      "description": "头肩外围定向外散；两脸面中区柔隐、外部保留。",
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
        "description": "头肩外围定向外散；两脸面中区柔隐、外部保留。"
      },
      "id": "spark"
    },
    {
      "name": "暖闪",
      "description": "120ms 暖光仅在显示相机，额外避开眼鼻唇；峰值抓拍一次。",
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
        "description": "120ms 暖光仅在显示相机，额外避开眼鼻唇；峰值抓拍一次。"
      },
      "id": "flash"
    },
    {
      "name": "显影",
      "description": "0.8s静帧显影，底层穿戴与妆容在实时暗景下保持连续，纸张退出后平滑恢复亮度。",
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
        "description": "0.8s静帧显影，底层穿戴与妆容在实时暗景下保持连续，纸张退出后平滑恢复亮度。"
      },
      "id": "develop"
    },
    {
      "name": "回弹",
      "description": "弹入和显影不变，退场后半快速淡出，照片阴影跟随下坠。",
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
        "description": "弹入和显影不变，退场后半快速淡出，照片阴影跟随下坠。"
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
        "description": "外围星尘、双倍雪、暖闪和预清场后捕获",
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
        "description": "350ms下坠，后半快速淡出，保持背景暗化，后续冷却1.5s",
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
        "trigger": "右上角显示/隐藏；实际显示时才可触碰对应模式胶囊",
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
        "trigger": "3秒到期后下坠，后半快速淡出",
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
        "trigger": "350ms退场完成，冷却中不可触发",
        "target": "实时相机",
        "to_state_id": "IDLE",
        "response": "RESETTING→IDLE"
      }
    ]
  },
  "tasks": [
    {
      "id": "T0",
      "title": "隔离原生穿戴画面并保持跟踪/状态机",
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
        "instructions": "双人自动装扮完整；衣装合成与上层闪光、UI、纸张分离。",
        "completion_criteria": "隔离原生穿戴画面并保持跟踪/状态机"
      },
      "progress": {
        "status": "implemented",
        "result": "已采用内置 Render Group Input Texture，在上层曝光相纸组9002入口复用下层穿戴后的实时画面。",
        "remaining": "",
        "evidence_refs": [
          "evidence.6b12100c-e93d-4991-b946-d8a7cf79987a",
          "evidence.ec6d88f0-2259-400f-a874-a77521d3b94a",
          "evidence.8e8e146b-63c4-4062-9c93-1ab15f964de9"
        ]
      }
    },
    {
      "id": "T1",
      "title": "仅女生发箍沿脸部上轴抬升，淡化中央",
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
        "instructions": "预览眉眼额头自然留白，箍贴黑发且两侧轮廓保留。",
        "completion_criteria": "仅女生发箍沿脸部上轴抬升，淡化中央"
      },
      "progress": {
        "status": "implemented",
        "result": "仅女生头箍沿头部纵轴抬移测量脸高6%，接触阴影、耳朵与铃随动。",
        "remaining": "",
        "evidence_refs": [
          "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
          "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
        ]
      }
    },
    {
      "id": "T2",
      "title": "仅女生眉尾碎晶分簇，男生资源不动",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "element_ids": [
          "blush",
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
        "instructions": "女生眉尾晶霜分簇，头疏尾密，男款眉霜与精修版相同。",
        "completion_criteria": "仅女生眉尾碎晶分簇，男生资源不动"
      },
      "progress": {
        "status": "implemented",
        "result": "女生单独使用带间隙的眉梢冰簇，保留男款精修版原图和系数。",
        "remaining": "",
        "evidence_refs": [
          "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
          "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
        ]
      }
    },
    {
      "id": "T3",
      "title": "暖闪独立于暗背景并维持避眼及所有旧按钮",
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
        "instructions": "闪光只在纸张外的最上层；按钮不进照片，光线不刺眼。",
        "completion_criteria": "暖闪独立于暗背景并维持避眼及所有旧按钮"
      },
      "progress": {
        "status": "implemented",
        "result": "曝光与两级高斯使用不同纹理，不再重写同一表面。",
        "remaining": "",
        "evidence_refs": [
          "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
          "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
          "evidence.3361a17f-c170-48b2-ab33-1788ae2e30df"
        ]
      }
    },
    {
      "id": "T4",
      "title": "源纹理实时，曝光到显影不断档，退场平滑解暗",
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
        "instructions": "闪光峰值、显影和下落三处都保留红礼服，退出后暗景平滑解除。",
        "completion_criteria": "源纹理实时，曝光到显影不断档，退场平滑解暗"
      },
      "progress": {
        "status": "implemented",
        "result": "依照追加确认“改为首帧不透明”，仅让相框和相片自入场首帧即不透明，保留显影、弹入、停留与下落时序。",
        "remaining": "",
        "evidence_refs": [
          "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
          "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
          "evidence.f29512a6-9209-4240-addb-77f9e9c2ae93"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "隔离原生穿戴画面并保持跟踪/状态机",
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
        "双人自动装扮完整；衣装合成与上层闪光、UI、纸张分离。"
      ],
      "expected": "隔离原生穿戴画面并保持跟踪/状态机",
      "status": "passed",
      "id": "C0",
      "observation_refs": [
        "observation.film_0"
      ],
      "evidence_refs": [
        "evidence.6b12100c-e93d-4991-b946-d8a7cf79987a",
        "evidence.ec6d88f0-2259-400f-a874-a77521d3b94a",
        "evidence.8e8e146b-63c4-4062-9c93-1ab15f964de9"
      ],
      "actual": "底层装扮和雪花保留；动态男生点头片里相纸内低头，退出时背后戴红帽和白领的实时人像已正视。像塑电脑端内置样片，不等于手机验证；Render Group Input Texture 需要支持此功能的 SDK。"
    },
    {
      "title": "仅女生发箍沿脸部上轴抬升，淡化中央",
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
        "预览眉眼额头自然留白，箍贴黑发且两侧轮廓保留。"
      ],
      "expected": "仅女生发箍沿脸部上轴抬升，淡化中央",
      "status": "passed",
      "id": "C1",
      "observation_refs": [
        "observation.film_1"
      ],
      "evidence_refs": [
        "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
        "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
      ],
      "actual": "单人和双人预览保持两侧酒红发箍与耳朵，中央淡入发际位置。未直接检测发际线；按眉中和下巴估算脸高，刘海与极端俯仰需真机复看。"
    },
    {
      "title": "仅女生眉尾碎晶分簇，男生资源不动",
      "effect_ids": [
        "delayed",
        "glide"
      ],
      "requirement_ids": [
        "R2"
      ],
      "element_ids": [
        "blush",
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
        "女生眉尾晶霜分簇，头疏尾密，男款眉霜与精修版相同。"
      ],
      "expected": "仅女生眉尾碎晶分簇，男生资源不动",
      "status": "passed",
      "id": "C2",
      "observation_refs": [
        "observation.film_2"
      ],
      "evidence_refs": [
        "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
        "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
      ],
      "actual": "眉峰到眉尾有疏密层次，眉头自然淡出。远景小脸或手机缩放时局部冰点可能相连，需真机核验。"
    },
    {
      "title": "暖闪独立于暗背景并维持避眼及所有旧按钮",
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
        "闪光只在纸张外的最上层；按钮不进照片，光线不刺眼。"
      ],
      "expected": "暖闪独立于暗背景并维持避眼及所有旧按钮",
      "status": "passed",
      "id": "C3",
      "observation_refs": [
        "observation.film_3"
      ],
      "evidence_refs": [
        "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
        "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
        "evidence.3361a17f-c170-48b2-ab33-1788ae2e30df"
      ],
      "actual": "双人实录拍照前始终有服饰，纸面定格保留衣帽，UI不入纸面。未改动现有手势、阈值与演出时间。"
    },
    {
      "title": "源纹理实时，曝光到显影不断档，退场平滑解暗",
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
        "闪光峰值、显影和下落三处都保留红礼服，退出后暗景平滑解除。"
      ],
      "expected": "源纹理实时，曝光到显影不断档，退场平滑解暗",
      "status": "passed",
      "id": "C4",
      "observation_refs": [
        "observation.film_4"
      ],
      "evidence_refs": [
        "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
        "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
        "evidence.f29512a6-9209-4240-addb-77f9e9c2ae93"
      ],
      "actual": "最终双人录像3.000s穿戴、3.033–3.067s暖光下仍为红衣，首帧相纸整幅乳白无叠眼，6.367s纸张滑落后背板仍有双人完整穿戴；退出后210ms内平滑解暗。实机性能与追踪丢失尚未测试，未上传或发布。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.17f5999a-2b84-46a9-a793-03ecc7fa4c5a",
  "status": "completed",
  "created_by": {
    "agent_name": "dot"
  },
  "confirmation": {
    "final_effect": "最新一版整体效果非常棒（眼部粒子避让、男生眼镜、纽扣、拍立得滑出和无 UI 画面都很满意）。请做最后一轮极小范围的收尾修复，不要改动其他已验证正常的逻辑：\n\n1. 修复进出拍立得瞬间“闪现素颜黑 T 恤”的跳变穿帮（核心）：\n   - 在 BURST 闪光峰值过渡帧、FREEZE 定格态及 RESETTING 滑出态下，后方的模糊压暗背景层必须基于“已叠加圣诞服装、头饰与妆容的完整渲染帧”进行模糊和压暗，绝不能回退渲染裸摄像头原画面。\n   - 同时保证从闪光结束到拍立得相框入场之间无缝衔接（0 帧空窗），拍立得滑出后背景平滑解除模糊与压暗，彻底消除穿帮与跳变。\n\n2. 女生鹿角发箍上移至发际线内：\n   - 将女生鹿角发箍的红褐色圆弧带沿头顶方向再上移（约脸高的 5%~7%），使其紧贴发际线上缘并自然隐藏/融入头顶黑发中（可进一步降低发箍条在额头中段的不透明度，保留两侧接入耳后的弧度），严禁横切在额头皮肤正中。\n\n3. 打散女生眉梢落霜，去掉“连续白线感”：\n   - 保持当前落霜整体亮度与色调不变，但打破女生眉毛上缘过于均匀连续的霜线排布：减少中段连续实白雾感，改为大小不一、疏密错落、带细微空隙的碎冰晶点簇（眉尾略密、眉中零星点缀、眉头自然淡出），像真实雪花落在眉梢上一样自然。",
    "input_refs": [
      "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7"
    ],
    "mode": "user"
  },
  "changes": [
    {
      "change_id": "change.efcfb1e1-bb6b-4a9f-8d55-aef677d147db",
      "before": {
        "fields": {},
        "items": [
          {
            "collection": "tasks",
            "id": "T0",
            "item": {
              "id": "T0",
              "title": "隔离原生穿戴画面并保持跟踪/状态机",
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
                "instructions": "双人自动装扮完整；衣装合成与上层闪光、UI、纸张分离。",
                "completion_criteria": "隔离原生穿戴画面并保持跟踪/状态机"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C0",
            "item": {
              "title": "隔离原生穿戴画面并保持跟踪/状态机",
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
                "双人自动装扮完整；衣装合成与上层闪光、UI、纸张分离。"
              ],
              "expected": "隔离原生穿戴画面并保持跟踪/状态机",
              "id": "C0"
            }
          },
          {
            "collection": "tasks",
            "id": "T1",
            "item": {
              "id": "T1",
              "title": "仅女生发箍沿脸部上轴抬升，淡化中央",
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
                "instructions": "预览眉眼额头自然留白，箍贴黑发且两侧轮廓保留。",
                "completion_criteria": "仅女生发箍沿脸部上轴抬升，淡化中央"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C1",
            "item": {
              "title": "仅女生发箍沿脸部上轴抬升，淡化中央",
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
                "预览眉眼额头自然留白，箍贴黑发且两侧轮廓保留。"
              ],
              "expected": "仅女生发箍沿脸部上轴抬升，淡化中央",
              "id": "C1"
            }
          },
          {
            "collection": "tasks",
            "id": "T2",
            "item": {
              "id": "T2",
              "title": "仅女生眉尾碎晶分簇，男生资源不动",
              "design": {
                "requirement_ids": [
                  "R2"
                ],
                "element_ids": [
                  "blush",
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
                "instructions": "女生眉尾晶霜分簇，头疏尾密，男款眉霜与精修版相同。",
                "completion_criteria": "仅女生眉尾碎晶分簇，男生资源不动"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C2",
            "item": {
              "title": "仅女生眉尾碎晶分簇，男生资源不动",
              "effect_ids": [
                "delayed",
                "glide"
              ],
              "requirement_ids": [
                "R2"
              ],
              "element_ids": [
                "blush",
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
                "女生眉尾晶霜分簇，头疏尾密，男款眉霜与精修版相同。"
              ],
              "expected": "仅女生眉尾碎晶分簇，男生资源不动",
              "id": "C2"
            }
          },
          {
            "collection": "tasks",
            "id": "T3",
            "item": {
              "id": "T3",
              "title": "暖闪独立于暗背景并维持避眼及所有旧按钮",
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
                "instructions": "闪光只在纸张外的最上层；按钮不进照片，光线不刺眼。",
                "completion_criteria": "暖闪独立于暗背景并维持避眼及所有旧按钮"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C3",
            "item": {
              "title": "暖闪独立于暗背景并维持避眼及所有旧按钮",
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
                "闪光只在纸张外的最上层；按钮不进照片，光线不刺眼。"
              ],
              "expected": "暖闪独立于暗背景并维持避眼及所有旧按钮",
              "id": "C3"
            }
          },
          {
            "collection": "tasks",
            "id": "T4",
            "item": {
              "id": "T4",
              "title": "源纹理实时，曝光到显影不断档，退场平滑解暗",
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
                "instructions": "闪光峰值、显影和下落三处都保留红礼服，退出后暗景平滑解除。",
                "completion_criteria": "源纹理实时，曝光到显影不断档，退场平滑解暗"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C4",
            "item": {
              "title": "源纹理实时，曝光到显影不断档，退场平滑解暗",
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
                "闪光峰值、显影和下落三处都保留红礼服，退出后暗景平滑解除。"
              ],
              "expected": "源纹理实时，曝光到显影不断档，退场平滑解暗",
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
                "result": "已采用内置 Render Group Input Texture，在上层曝光相纸组9002入口复用下层穿戴后的实时画面。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.6b12100c-e93d-4991-b946-d8a7cf79987a",
                  "evidence.ec6d88f0-2259-400f-a874-a77521d3b94a",
                  "evidence.8e8e146b-63c4-4062-9c93-1ab15f964de9"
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
                "observation.film_0"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.6b12100c-e93d-4991-b946-d8a7cf79987a",
                "evidence.ec6d88f0-2259-400f-a874-a77521d3b94a",
                "evidence.8e8e146b-63c4-4062-9c93-1ab15f964de9"
              ],
              "actual": "底层装扮和雪花保留；动态男生点头片里相纸内低头，退出时背后戴红帽和白领的实时人像已正视。像塑电脑端内置样片，不等于手机验证；Render Group Input Texture 需要支持此功能的 SDK。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T1",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "仅女生头箍沿头部纵轴抬移测量脸高6%，接触阴影、耳朵与铃随动。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
                  "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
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
                "observation.film_1"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
                "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
              ],
              "actual": "单人和双人预览保持两侧酒红发箍与耳朵，中央淡入发际位置。未直接检测发际线；按眉中和下巴估算脸高，刘海与极端俯仰需真机复看。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T2",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "女生单独使用带间隙的眉梢冰簇，保留男款精修版原图和系数。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
                  "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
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
                "observation.film_2"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.ce42dcf6-4c44-48d2-8f49-da8eeb6ac18b",
                "evidence.c2cc5eb3-717d-4595-b06f-59149adef8ea"
              ],
              "actual": "眉峰到眉尾有疏密层次，眉头自然淡出。远景小脸或手机缩放时局部冰点可能相连，需真机核验。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T3",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "曝光与两级高斯使用不同纹理，不再重写同一表面。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
                  "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
                  "evidence.3361a17f-c170-48b2-ab33-1788ae2e30df"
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
                "observation.film_3"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
                "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
                "evidence.3361a17f-c170-48b2-ab33-1788ae2e30df"
              ],
              "actual": "双人实录拍照前始终有服饰，纸面定格保留衣帽，UI不入纸面。未改动现有手势、阈值与演出时间。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T4",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "依照追加确认“改为首帧不透明”，仅让相框和相片自入场首帧即不透明，保留显影、弹入、停留与下落时序。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
                  "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
                  "evidence.f29512a6-9209-4240-addb-77f9e9c2ae93"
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
                "observation.film_4"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.323e7ecb-cee7-41b1-bb23-d501499da339",
                "evidence.8930b21e-84d4-4a73-b897-8aa21964d5ee",
                "evidence.f29512a6-9209-4240-addb-77f9e9c2ae93"
              ],
              "actual": "最终双人录像3.000s穿戴、3.033–3.067s暖光下仍为红衣，首帧相纸整幅乳白无叠眼，6.367s纸张滑落后背板仍有双人完整穿戴；退出后210ms内平滑解暗。实机性能与追踪丢失尚未测试，未上传或发布。"
            }
          }
        ]
      },
      "reason": "按用户明确选项补足原要求无缝衔接；仅回填已确认的验收事实。",
      "input_refs": [
        "Sentinel_42dd6ca1dc608191b306f8a2c4c823f7",
        "Sentinel_d8b909ba64088191a1f98c7020328a4c"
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
  ]
}
```
