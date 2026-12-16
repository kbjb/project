# 雪夜留影 · Merry Christmas 2026

状态：completed

实现路线：Orion

帮我实现一个抖音圣诞主题 AR 特效：“雪夜冻伤妆 + 拍立得定格”。

【核心体验流程】
1. IDLE（待机氛围态）：
   - 人脸区域叠加自然微红的“雪地冻伤妆”（鼻尖、双颊泛红，睫毛/眉梢带细碎白霜质感）。
   - 背景叠加暖黄色圣诞树虚化光斑（Bokeh），整体画面为“微冷雪夜环境光 + 暖金高光”的电影感撞色。
   - 屏幕持续飘落双层视差雪花（前景大颗粒虚化慢落，中景细碎清晰快落）。
   - 保留前 2 秒的干净氛围画面，不自动触发特效爆发，方便用户卡点拍视频。

2. TRIGGER（触发动作）：
   - 支持“张开手掌”或“抬头仰视（Pitch 角超过阈值保持 0.25s）”任一动作触发；同时保留点击屏幕作为调试/兜底触发。
   - 触发后进入爆发态：雪花密度与下落速度瞬间翻倍，伴随少量金色星尘粒子从手部/画面中心散开，随后触发一次 150ms 的暖白相机闪光灯过曝过渡。

3. POLAROID_FREEZE（拍立得定格态）：
   - 闪光峰值瞬间截取当前摄像头渲染画面（含妆容与调色）存入静态纹理。
   - 截取画面缩小至约 75% 比例并叠加复古拍立得白边相框（带轻微 -3°~+3° 随机倾角，底部印有手写体“Merry Christmas 2026”与小雪花印章），以弹性缓动（easeOutBack）定格在画面中央。
   - 拍立得相片定格期间，后方的实时摄像头背景与大雪粒子继续动态播放，形成“动静对比”。
   - 定格展示 3 秒后自动淡出恢复 IDLE，或再次点击屏幕/张开手掌提前重置；重置后加 1.5 秒冷却时间防误触。

【实现要求】
- 请先检查当前仓库已有的引擎 API/依赖环境（如像塑 AmazingEngine TS/JS SDK 或 WebGL/MediaPipe 栈），按现有架构模块化实现。
- 关键视觉参数（冻伤妆透明度、雪花密度、抬头阈值、闪光时长、拍立得停留时间）集中暴露为可调配置项，方便后续微调。

```json
{
  "title": "雪夜留影 · Merry Christmas 2026",
  "objective": "像塑原生 AR。自然冻红与细霜、树灯雪夜；掌心、抬头或点击触发金尘暖闪，画面峰值截帧后弹出拍立得，背后画面实时。",
  "workflow": "EffectWorkflow",
  "input_refs": [
    "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
  ],
  "user_view": {
    "final_effect": "帮我实现一个抖音圣诞主题 AR 特效：“雪夜冻伤妆 + 拍立得定格”。\n\n【核心体验流程】\n1. IDLE（待机氛围态）：\n   - 人脸区域叠加自然微红的“雪地冻伤妆”（鼻尖、双颊泛红，睫毛/眉梢带细碎白霜质感）。\n   - 背景叠加暖黄色圣诞树虚化光斑（Bokeh），整体画面为“微冷雪夜环境光 + 暖金高光”的电影感撞色。\n   - 屏幕持续飘落双层视差雪花（前景大颗粒虚化慢落，中景细碎清晰快落）。\n   - 保留前 2 秒的干净氛围画面，不自动触发特效爆发，方便用户卡点拍视频。\n\n2. TRIGGER（触发动作）：\n   - 支持“张开手掌”或“抬头仰视（Pitch 角超过阈值保持 0.25s）”任一动作触发；同时保留点击屏幕作为调试/兜底触发。\n   - 触发后进入爆发态：雪花密度与下落速度瞬间翻倍，伴随少量金色星尘粒子从手部/画面中心散开，随后触发一次 150ms 的暖白相机闪光灯过曝过渡。\n\n3. POLAROID_FREEZE（拍立得定格态）：\n   - 闪光峰值瞬间截取当前摄像头渲染画面（含妆容与调色）存入静态纹理。\n   - 截取画面缩小至约 75% 比例并叠加复古拍立得白边相框（带轻微 -3°~+3° 随机倾角，底部印有手写体“Merry Christmas 2026”与小雪花印章），以弹性缓动（easeOutBack）定格在画面中央。\n   - 拍立得相片定格期间，后方的实时摄像头背景与大雪粒子继续动态播放，形成“动静对比”。\n   - 定格展示 3 秒后自动淡出恢复 IDLE，或再次点击屏幕/张开手掌提前重置；重置后加 1.5 秒冷却时间防误触。\n\n【实现要求】\n- 请先检查当前仓库已有的引擎 API/依赖环境（如像塑 AmazingEngine TS/JS SDK 或 WebGL/MediaPipe 栈），按现有架构模块化实现。\n- 关键视觉参数（冻伤妆透明度、雪花密度、抬头阈值、闪光时长、拍立得停留时间）集中暴露为可调配置项，方便后续微调。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "layout": "竖屏人像保留脸部空间，背景冷色调、边缘树光。相片出现在中部，避免挡拍摄键。"
  },
  "requirements": [
    {
      "description": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
      "input_refs": [
        "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
      ],
      "id": "R0"
    },
    {
      "description": "掌心、仰头持续250ms、轻触触发暖闪",
      "input_refs": [
        "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
      ],
      "id": "R1"
    },
    {
      "description": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
      "input_refs": [
        "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
      ],
      "id": "R2"
    }
  ],
  "elements": [
    {
      "name": "摄像人像",
      "description": "摄像机实时输入保留构图，冷调暗部金色高光。",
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
        "description": "摄像机实时输入保留构图，冷调暗部金色高光。"
      },
      "id": "portrait"
    },
    {
      "name": "冻红",
      "description": "双颊与鼻尖三片柔光，随106点脸部移动。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "blush.png",
            "method": "authored",
            "description": "blush.png"
          }
        ],
        "description": "双颊与鼻尖三片柔光，随106点脸部移动。"
      },
      "id": "blush"
    },
    {
      "name": "细霜",
      "description": "眉梢上睫毛细晶，随头倾和脸距缩放。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "frost.png",
            "method": "authored",
            "description": "frost.png"
          }
        ],
        "description": "眉梢上睫毛细晶，随头倾和脸距缩放。"
      },
      "id": "rime"
    },
    {
      "name": "树灯",
      "description": "金色失焦边缘灯点，面部中心通透。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "bokeh.png",
            "method": "authored",
            "description": "bokeh.png"
          }
        ],
        "description": "金色失焦边缘灯点，面部中心通透。"
      },
      "id": "lights"
    }
  ],
  "ui_elements": [
    {
      "name": "相纸",
      "description": "9:16 白边拍立得居中，签名 Merry Christmas 2026 与雪印，随机三度内。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "frame.png",
            "method": "authored",
            "description": "frame.png"
          }
        ],
        "description": "9:16 白边拍立得居中，签名 Merry Christmas 2026 与雪印，随机三度内。"
      },
      "id": "print"
    },
    {
      "name": "快照",
      "description": "相纸内独立捕获纹理，合成闪光之前的画面，不含 UI。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "CaptureFrameHelper",
            "method": "builtin",
            "description": "CaptureFrameHelper"
          }
        ],
        "description": "相纸内独立捕获纹理，合成闪光之前的画面，不含 UI。"
      },
      "id": "still"
    }
  ],
  "effects": [
    {
      "name": "双层雪",
      "description": "前大虚慢、中小实快，爆发时速度与数量翻倍。",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "sources": [
          {
            "role": "snow_soft.png",
            "method": "authored",
            "description": "snow_soft.png"
          },
          {
            "role": "snow_sharp.png",
            "method": "authored",
            "description": "snow_sharp.png"
          }
        ],
        "targets": [
          {
            "element_id": "portrait",
            "role": "层",
            "anchor": "中心"
          }
        ],
        "description": "前大虚慢、中小实快，爆发时速度与数量翻倍。"
      },
      "id": "snow"
    },
    {
      "name": "掌心星尘",
      "description": "识别中心或画面中心射出金星，迅速衰落。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "star.png",
            "method": "authored",
            "description": "star.png"
          }
        ],
        "targets": [
          {
            "element_id": "portrait",
            "role": "层",
            "anchor": "中心"
          }
        ],
        "description": "识别中心或画面中心射出金星，迅速衰落。"
      },
      "id": "spark"
    },
    {
      "name": "暖白过曝",
      "description": "150ms 上升后下降，峰值触发捕获。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "portrait",
            "role": "层",
            "anchor": "中心"
          }
        ],
        "description": "150ms 上升后下降，峰值触发捕获。"
      },
      "id": "flash"
    },
    {
      "name": "相片弹动",
      "description": "easeOutBack，从小到约75%后轻回弹，停留3秒再淡出。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [],
        "targets": [
          {
            "element_id": "print",
            "role": "层",
            "anchor": "中心"
          }
        ],
        "description": "easeOutBack，从小到约75%后轻回弹，停留3秒再淡出。"
      },
      "id": "spring"
    }
  ],
  "behavior": {
    "states": [
      {
        "description": "待机，启动前2秒禁触发",
        "initial": true,
        "visible_element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "active_effect_ids": [
          "snow"
        ],
        "enabled_interaction_ids": [
          "start"
        ],
        "id": "IDLE"
      },
      {
        "description": "爆发和单次捕获",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "active_effect_ids": [
          "snow",
          "flash",
          "spark"
        ],
        "enabled_interaction_ids": [
          "shot"
        ],
        "id": "FIRE"
      },
      {
        "description": "弹入与照片留影，底层继续动",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights",
          "print",
          "still"
        ],
        "active_effect_ids": [
          "snow",
          "spring"
        ],
        "enabled_interaction_ids": [
          "reset"
        ],
        "id": "PHOTO"
      },
      {
        "description": "恢复现场并锁定1.5秒",
        "initial": false,
        "visible_element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "active_effect_ids": [
          "snow"
        ],
        "enabled_interaction_ids": [
          "ready"
        ],
        "id": "REST"
      }
    ],
    "interactions": [
      {
        "affected_element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "effect_ids": [
          "snow",
          "spark",
          "flash"
        ],
        "requirement_ids": [
          "R1"
        ],
        "from_state_ids": [
          "IDLE"
        ],
        "id": "start",
        "trigger": "单次张掌、抬头保持0.25s或轻点",
        "target": "摄像构图",
        "to_state_id": "FIRE",
        "response": "IDLE→FIRE"
      },
      {
        "affected_element_ids": [
          "print",
          "still"
        ],
        "effect_ids": [
          "spring",
          "flash"
        ],
        "requirement_ids": [
          "R2"
        ],
        "from_state_ids": [
          "FIRE"
        ],
        "id": "shot",
        "trigger": "闪光到峰",
        "target": "摄像构图",
        "to_state_id": "PHOTO",
        "response": "FIRE→PHOTO"
      },
      {
        "affected_element_ids": [
          "print",
          "still"
        ],
        "effect_ids": [
          "spring"
        ],
        "requirement_ids": [
          "R2"
        ],
        "from_state_ids": [
          "PHOTO"
        ],
        "id": "reset",
        "trigger": "3秒后或再点或重新张掌",
        "target": "摄像构图",
        "to_state_id": "REST",
        "response": "PHOTO→REST"
      },
      {
        "affected_element_ids": [
          "print",
          "still"
        ],
        "effect_ids": [
          "snow"
        ],
        "requirement_ids": [
          "R2"
        ],
        "from_state_ids": [
          "REST"
        ],
        "id": "ready",
        "trigger": "冷却到期",
        "target": "摄像构图",
        "to_state_id": "IDLE",
        "response": "REST→IDLE"
      }
    ]
  },
  "tasks": [
    {
      "id": "T0",
      "title": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
      "design": {
        "requirement_ids": [
          "R0"
        ],
        "element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "effect_ids": [
          "snow"
        ],
        "interaction_ids": [],
        "state_ids": [
          "IDLE"
        ],
        "depends_on": [],
        "check_ids": [
          "C0"
        ],
        "instructions": "核对待机人像、动雪、中央透视频面及干净前2秒",
        "completion_criteria": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发"
      },
      "progress": {
        "status": "implemented",
        "result": "藏蓝冷调、两侧树灯，脸部中心无遮罩；观察到脸颊鼻尖泛红、眉梢细霜及远近雪。初始拦截有效。",
        "remaining": "",
        "evidence_refs": [
          "evidence.8c027b88-d379-4167-b29d-115b0ab8ab0e",
          "evidence.caed4a9d-78fa-441a-8970-348ac9e4d530",
          "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
        ]
      }
    },
    {
      "id": "T1",
      "title": "掌心、仰头持续250ms、轻触触发暖闪",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "element_ids": [
          "portrait",
          "blush",
          "rime",
          "lights"
        ],
        "effect_ids": [
          "snow",
          "flash",
          "spark"
        ],
        "interaction_ids": [
          "start"
        ],
        "state_ids": [
          "IDLE",
          "FIRE"
        ],
        "depends_on": [
          "T0"
        ],
        "check_ids": [
          "C1"
        ],
        "instructions": "轻触、仰头与张掌分开测试；检视反复触发抑制及暖闪",
        "completion_criteria": "掌心、仰头持续250ms、轻触触发暖闪"
      },
      "progress": {
        "status": "implemented",
        "result": "桌面手掌和点击实测；仰头为真实脚本模拟姿态输入，低头为内置男女视频反例。暖白曝光及快照出现。",
        "remaining": "真人仰头正例须在计划外用真机复核。",
        "evidence_refs": [
          "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
          "evidence.4003e3d4-5dbd-4ef8-ba7d-0fead22dce62",
          "evidence.197a0856-8377-466e-a153-86c57374f0d0",
          "evidence.559e4eef-404b-4221-b846-be172b567acf",
          "evidence.939cb9b0-22c8-42f9-abd0-ca2a2a2a04fe"
        ]
      }
    },
    {
      "id": "T2",
      "title": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "element_ids": [
          "print",
          "still"
        ],
        "effect_ids": [
          "spring",
          "snow"
        ],
        "interaction_ids": [
          "shot",
          "reset",
          "ready"
        ],
        "state_ids": [
          "FIRE",
          "PHOTO",
          "REST"
        ],
        "depends_on": [
          "T1"
        ],
        "check_ids": [
          "C2"
        ],
        "instructions": "交互录制检查闪光前后静帧和实时背景变化；查自动和提前复位及冷却",
        "completion_criteria": "快照弹入、动静分离、提前/自动复位与1.5秒冷却"
      },
      "progress": {
        "status": "implemented",
        "result": "相纸、冷暖调色和星光人像显示正常，框内相片静止且纸外雪花和人像继续动。手掌、点击、计时回落和冷却均有记录。",
        "remaining": "",
        "evidence_refs": [
          "evidence.fdabae3a-638e-4bb2-a399-504ad0c62444",
          "evidence.0920172d-18e0-425a-91a2-9286b84c051f",
          "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
          "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
      "effect_ids": [
        "snow"
      ],
      "requirement_ids": [
        "R0"
      ],
      "element_ids": [
        "portrait",
        "blush",
        "rime",
        "lights"
      ],
      "interaction_ids": [],
      "state_ids": [
        "IDLE"
      ],
      "steps": [
        "核对待机人像、动雪、中央透视频面及干净前2秒"
      ],
      "expected": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
      "status": "passed",
      "id": "C0",
      "observation_refs": [
        "observation.noel_0"
      ],
      "evidence_refs": [
        "evidence.8c027b88-d379-4167-b29d-115b0ab8ab0e",
        "evidence.caed4a9d-78fa-441a-8970-348ac9e4d530",
        "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
      ],
      "actual": "待机和启动保护通过。桌面 9:16 的内置人像，非真机色彩验收。"
    },
    {
      "title": "掌心、仰头持续250ms、轻触触发暖闪",
      "effect_ids": [
        "snow",
        "flash",
        "spark"
      ],
      "requirement_ids": [
        "R1"
      ],
      "element_ids": [
        "portrait",
        "blush",
        "rime",
        "lights"
      ],
      "interaction_ids": [
        "start"
      ],
      "state_ids": [
        "IDLE",
        "FIRE"
      ],
      "steps": [
        "轻触、仰头与张掌分开测试",
        "检视反复触发抑制及暖闪"
      ],
      "expected": "掌心、仰头持续250ms、轻触触发暖闪",
      "status": "passed",
      "id": "C1",
      "observation_refs": [
        "observation.noel_1"
      ],
      "evidence_refs": [
        "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
        "evidence.4003e3d4-5dbd-4ef8-ba7d-0fead22dce62",
        "evidence.197a0856-8377-466e-a153-86c57374f0d0",
        "evidence.559e4eef-404b-4221-b846-be172b567acf",
        "evidence.939cb9b0-22c8-42f9-abd0-ca2a2a2a04fe"
      ],
      "actual": "输入路由、250 ms 保护和快门在编辑器通过；仰头正例未用真人摄像头。无真实仰头向上达到14°且持续0.25s的预置素材，仰头真实识别仍需手机验收。150ms 是设置值，按渲染帧取样。"
    },
    {
      "title": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
      "effect_ids": [
        "spring",
        "snow"
      ],
      "requirement_ids": [
        "R2"
      ],
      "element_ids": [
        "print",
        "still"
      ],
      "interaction_ids": [
        "shot",
        "reset",
        "ready"
      ],
      "state_ids": [
        "FIRE",
        "PHOTO",
        "REST"
      ],
      "steps": [
        "交互录制检查闪光前后静帧和实时背景变化",
        "查自动和提前复位及冷却"
      ],
      "expected": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
      "status": "passed",
      "id": "C2",
      "observation_refs": [
        "observation.noel_2"
      ],
      "evidence_refs": [
        "evidence.fdabae3a-638e-4bb2-a399-504ad0c62444",
        "evidence.0920172d-18e0-425a-91a2-9286b84c051f",
        "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
        "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
      ],
      "actual": "静态 GPU 快照与背景分离通过。不会把暖闪与边框回拍。未在手机摄像头验证机型差异。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.802db206-6ce4-485a-a6f0-3965890d1569",
  "status": "completed",
  "created_by": {
    "agent_name": "chatgpt"
  },
  "confirmation": {
    "final_effect": "帮我实现一个抖音圣诞主题 AR 特效：“雪夜冻伤妆 + 拍立得定格”。\n\n【核心体验流程】\n1. IDLE（待机氛围态）：\n   - 人脸区域叠加自然微红的“雪地冻伤妆”（鼻尖、双颊泛红，睫毛/眉梢带细碎白霜质感）。\n   - 背景叠加暖黄色圣诞树虚化光斑（Bokeh），整体画面为“微冷雪夜环境光 + 暖金高光”的电影感撞色。\n   - 屏幕持续飘落双层视差雪花（前景大颗粒虚化慢落，中景细碎清晰快落）。\n   - 保留前 2 秒的干净氛围画面，不自动触发特效爆发，方便用户卡点拍视频。\n\n2. TRIGGER（触发动作）：\n   - 支持“张开手掌”或“抬头仰视（Pitch 角超过阈值保持 0.25s）”任一动作触发；同时保留点击屏幕作为调试/兜底触发。\n   - 触发后进入爆发态：雪花密度与下落速度瞬间翻倍，伴随少量金色星尘粒子从手部/画面中心散开，随后触发一次 150ms 的暖白相机闪光灯过曝过渡。\n\n3. POLAROID_FREEZE（拍立得定格态）：\n   - 闪光峰值瞬间截取当前摄像头渲染画面（含妆容与调色）存入静态纹理。\n   - 截取画面缩小至约 75% 比例并叠加复古拍立得白边相框（带轻微 -3°~+3° 随机倾角，底部印有手写体“Merry Christmas 2026”与小雪花印章），以弹性缓动（easeOutBack）定格在画面中央。\n   - 拍立得相片定格期间，后方的实时摄像头背景与大雪粒子继续动态播放，形成“动静对比”。\n   - 定格展示 3 秒后自动淡出恢复 IDLE，或再次点击屏幕/张开手掌提前重置；重置后加 1.5 秒冷却时间防误触。\n\n【实现要求】\n- 请先检查当前仓库已有的引擎 API/依赖环境（如像塑 AmazingEngine TS/JS SDK 或 WebGL/MediaPipe 栈），按现有架构模块化实现。\n- 关键视觉参数（冻伤妆透明度、雪花密度、抬头阈值、闪光时长、拍立得停留时间）集中暴露为可调配置项，方便后续微调。",
    "input_refs": [
      "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
    ],
    "mode": "user"
  },
  "changes": [
    {
      "change_id": "change.8233c2b8-e745-4b5d-811c-47e2d525bbaa",
      "before": {
        "fields": {},
        "items": [
          {
            "collection": "tasks",
            "id": "T0",
            "item": {
              "id": "T0",
              "title": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
              "design": {
                "requirement_ids": [
                  "R0"
                ],
                "element_ids": [
                  "portrait",
                  "blush",
                  "rime",
                  "lights"
                ],
                "effect_ids": [
                  "snow"
                ],
                "interaction_ids": [],
                "state_ids": [
                  "IDLE"
                ],
                "depends_on": [],
                "check_ids": [
                  "C0"
                ],
                "instructions": "核对待机人像、动雪、中央透视频面及干净前2秒",
                "completion_criteria": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C0",
            "item": {
              "title": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
              "effect_ids": [
                "snow"
              ],
              "requirement_ids": [
                "R0"
              ],
              "element_ids": [
                "portrait",
                "blush",
                "rime",
                "lights"
              ],
              "interaction_ids": [],
              "state_ids": [
                "IDLE"
              ],
              "steps": [
                "核对待机人像、动雪、中央透视频面及干净前2秒"
              ],
              "expected": "冷暖人像、鼻颊霜妆及双层落雪，前2秒不触发",
              "id": "C0"
            }
          },
          {
            "collection": "tasks",
            "id": "T1",
            "item": {
              "id": "T1",
              "title": "掌心、仰头持续250ms、轻触触发暖闪",
              "design": {
                "requirement_ids": [
                  "R1"
                ],
                "element_ids": [
                  "portrait",
                  "blush",
                  "rime",
                  "lights"
                ],
                "effect_ids": [
                  "snow",
                  "flash",
                  "spark"
                ],
                "interaction_ids": [
                  "start"
                ],
                "state_ids": [
                  "IDLE",
                  "FIRE"
                ],
                "depends_on": [
                  "T0"
                ],
                "check_ids": [
                  "C1"
                ],
                "instructions": "轻触、仰头与张掌分开测试；检视反复触发抑制及暖闪",
                "completion_criteria": "掌心、仰头持续250ms、轻触触发暖闪"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C1",
            "item": {
              "title": "掌心、仰头持续250ms、轻触触发暖闪",
              "effect_ids": [
                "snow",
                "flash",
                "spark"
              ],
              "requirement_ids": [
                "R1"
              ],
              "element_ids": [
                "portrait",
                "blush",
                "rime",
                "lights"
              ],
              "interaction_ids": [
                "start"
              ],
              "state_ids": [
                "IDLE",
                "FIRE"
              ],
              "steps": [
                "轻触、仰头与张掌分开测试",
                "检视反复触发抑制及暖闪"
              ],
              "expected": "掌心、仰头持续250ms、轻触触发暖闪",
              "id": "C1"
            }
          },
          {
            "collection": "tasks",
            "id": "T2",
            "item": {
              "id": "T2",
              "title": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
              "design": {
                "requirement_ids": [
                  "R2"
                ],
                "element_ids": [
                  "print",
                  "still"
                ],
                "effect_ids": [
                  "spring",
                  "snow"
                ],
                "interaction_ids": [
                  "shot",
                  "reset",
                  "ready"
                ],
                "state_ids": [
                  "FIRE",
                  "PHOTO",
                  "REST"
                ],
                "depends_on": [
                  "T1"
                ],
                "check_ids": [
                  "C2"
                ],
                "instructions": "交互录制检查闪光前后静帧和实时背景变化；查自动和提前复位及冷却",
                "completion_criteria": "快照弹入、动静分离、提前/自动复位与1.5秒冷却"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C2",
            "item": {
              "title": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
              "effect_ids": [
                "spring",
                "snow"
              ],
              "requirement_ids": [
                "R2"
              ],
              "element_ids": [
                "print",
                "still"
              ],
              "interaction_ids": [
                "shot",
                "reset",
                "ready"
              ],
              "state_ids": [
                "FIRE",
                "PHOTO",
                "REST"
              ],
              "steps": [
                "交互录制检查闪光前后静帧和实时背景变化",
                "查自动和提前复位及冷却"
              ],
              "expected": "快照弹入、动静分离、提前/自动复位与1.5秒冷却",
              "id": "C2"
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
                "result": "藏蓝冷调、两侧树灯，脸部中心无遮罩；观察到脸颊鼻尖泛红、眉梢细霜及远近雪。初始拦截有效。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.8c027b88-d379-4167-b29d-115b0ab8ab0e",
                  "evidence.caed4a9d-78fa-441a-8970-348ac9e4d530",
                  "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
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
                "observation.noel_0"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.8c027b88-d379-4167-b29d-115b0ab8ab0e",
                "evidence.caed4a9d-78fa-441a-8970-348ac9e4d530",
                "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
              ],
              "actual": "待机和启动保护通过。桌面 9:16 的内置人像，非真机色彩验收。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T1",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "桌面手掌和点击实测；仰头为真实脚本模拟姿态输入，低头为内置男女视频反例。暖白曝光及快照出现。",
                "remaining": "真人仰头正例须在计划外用真机复核。",
                "evidence_refs": [
                  "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
                  "evidence.4003e3d4-5dbd-4ef8-ba7d-0fead22dce62",
                  "evidence.197a0856-8377-466e-a153-86c57374f0d0",
                  "evidence.559e4eef-404b-4221-b846-be172b567acf",
                  "evidence.939cb9b0-22c8-42f9-abd0-ca2a2a2a04fe"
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
                "observation.noel_1"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
                "evidence.4003e3d4-5dbd-4ef8-ba7d-0fead22dce62",
                "evidence.197a0856-8377-466e-a153-86c57374f0d0",
                "evidence.559e4eef-404b-4221-b846-be172b567acf",
                "evidence.939cb9b0-22c8-42f9-abd0-ca2a2a2a04fe"
              ],
              "actual": "输入路由、250 ms 保护和快门在编辑器通过；仰头正例未用真人摄像头。无真实仰头向上达到14°且持续0.25s的预置素材，仰头真实识别仍需手机验收。150ms 是设置值，按渲染帧取样。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T2",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "相纸、冷暖调色和星光人像显示正常，框内相片静止且纸外雪花和人像继续动。手掌、点击、计时回落和冷却均有记录。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.fdabae3a-638e-4bb2-a399-504ad0c62444",
                  "evidence.0920172d-18e0-425a-91a2-9286b84c051f",
                  "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
                  "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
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
                "observation.noel_2"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.fdabae3a-638e-4bb2-a399-504ad0c62444",
                "evidence.0920172d-18e0-425a-91a2-9286b84c051f",
                "evidence.253d0db7-ab44-43f3-b9e1-5cfb81a0a116",
                "evidence.0ad37c44-09f8-4a63-8271-d1700e239015"
              ],
              "actual": "静态 GPU 快照与背景分离通过。不会把暖闪与边框回拍。未在手机摄像头验证机型差异。"
            }
          }
        ]
      },
      "reason": "仅回填已批准设计的验收证据与桌面测试边界，不改变设计或用户要求。",
      "input_refs": [
        "Sentinel_3b2b9500a2d08191aa2fca6b691c54b8"
      ],
      "affected_ids": [
        "T0",
        "C0",
        "T1",
        "C1",
        "T2",
        "C2"
      ],
      "status": "applied",
      "confirmation": null
    }
  ],
  "implementation_route": "orion"
}
```
