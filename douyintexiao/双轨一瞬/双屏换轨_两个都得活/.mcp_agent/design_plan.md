# 别按错，两个都得活

状态：completed

实现路线：AGame

标签：MCP_AGame

AGame 制作任务：978b4aed-1498-4a0d-9fbb-f5b2f778b96c

待机显示日落和月夜两条空中线，上下各一名骑手。开拍自动出发，点一下两人同时换轨，闸墙接触判定线时同轨即出局。先看到上屏的危险也要等下屏闸尾离线；一次错点会显示哪一屏、何时、抢换还是慢了。坚持18秒，过27道闸即双双到站。换轨、过闸和终局有短音效，不用配乐；结算点按再试，停拍回待机。

```json
{
  "title": "别按错，两个都得活",
  "objective": "独立工程内制作双屏双轨联动挑战。上下两层角色同时反向换轨，碰到障碍立即回放判因，18秒两者全部生还。",
  "workflow": "EffectWorkflow",
  "implementation_route": "agame",
  "input_refs": [
    "f20de1fa-c514-4d77-9081-2d4f37a61172",
    "9d4df182-be27-41ef-bfa2-c574ec1282fb",
    "d8ce200a-ed5a-4850-9c28-c74c2a3df6df"
  ],
  "user_view": {
    "final_effect": "待机显示日落和月夜两条空中线，上下各一名骑手。开拍自动出发，点一下两人同时换轨，闸墙接触判定线时同轨即出局。先看到上屏的危险也要等下屏闸尾离线；一次错点会显示哪一屏、何时、抢换还是慢了。坚持18秒，过27道闸即双双到站。换轨、过闸和终局有短音效，不用配乐；结算点按再试，停拍回待机。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "visual_direction": {
      "style_rules": [
        "上日下夜，实心红墙，轨道判定点和障碍预警分层，所有可交互元素避让拍摄遮挡。"
      ]
    }
  },
  "requirements": [
    {
      "description": "两屏共享一键，18s高难度编排，及时解释早晚失误",
      "input_refs": [
        "f20de1fa-c514-4d77-9081-2d4f37a61172",
        "9d4df182-be27-41ef-bfa2-c574ec1282fb",
        "d8ce200a-ed5a-4850-9c28-c74c2a3df6df"
      ],
      "id": "req.play"
    },
    {
      "description": "昼夜纹理与一眼可认的飞车、闸、轨道，进度灯与结算反馈，独立新工程",
      "input_refs": [
        "f20de1fa-c514-4d77-9081-2d4f37a61172",
        "9d4df182-be27-41ef-bfa2-c574ec1282fb",
        "d8ce200a-ed5a-4850-9c28-c74c2a3df6df"
      ],
      "id": "req.look"
    }
  ],
  "elements": [
    {
      "name": "日线骑手",
      "kind": "sprite",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "白橙飞车，朝右"
          }
        ],
        "appearance": "白橙飞车，朝右",
        "position": "上屏两轨之一，起上轨"
      },
      "id": "element.sun"
    },
    {
      "name": "夜线骑手",
      "kind": "sprite",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "紫蓝飞车，朝右"
          }
        ],
        "appearance": "紫蓝飞车，朝右",
        "position": "下屏两轨之一，起下轨"
      },
      "id": "element.moon"
    },
    {
      "name": "警示闸",
      "kind": "sprite",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "红色实心 X 闸，接近时预警"
          }
        ],
        "appearance": "红色实心 X 闸，接近时预警",
        "position": "由右向左，墙宽=持续时间×速度"
      },
      "id": "element.wall"
    },
    {
      "name": "双城轨道",
      "kind": "sprite",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "橙与蓝两座城市配横向导轨"
          }
        ],
        "appearance": "橙与蓝两座城市配横向导轨",
        "position": "上、下屏各两轨，正交侧视"
      },
      "id": "element.rail"
    }
  ],
  "ui_elements": [
    {
      "name": "联动提示",
      "kind": "hud",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "一句操作指引与局中阶段"
          }
        ],
        "appearance": "一句操作指引与局中阶段",
        "position": "中缝，非独立按钮"
      },
      "id": "ui.tip"
    },
    {
      "name": "计时与判因",
      "kind": "hud",
      "design": {
        "sources": [
          {
            "role": "visual",
            "method": "authored",
            "description": "剩余时间、通过闸数、早晚/错屏/时间"
          }
        ],
        "appearance": "剩余时间、通过闸数、早晚/错屏/时间",
        "position": "顶部及结算板"
      },
      "id": "ui.score"
    }
  ],
  "effects": [
    {
      "name": "联动残影及切换音",
      "design": {
        "sources": [
          {
            "role": "feedback",
            "method": "authored",
            "description": "程序闪光、合成提示音"
          }
        ],
        "targets": [
          {
            "element_id": "element.sun",
            "role": "focus",
            "anchor": "center"
          }
        ],
        "appearance": "联动残影及切换音"
      },
      "id": "effect.flash"
    },
    {
      "name": "过闸灯光、失误定格和成功火花，短促提示音",
      "design": {
        "sources": [
          {
            "role": "feedback",
            "method": "authored",
            "description": "程序闪光、合成提示音"
          }
        ],
        "targets": [
          {
            "element_id": "ui.score",
            "role": "focus",
            "anchor": "center"
          }
        ],
        "appearance": "过闸灯光、失误定格和成功火花，短促提示音"
      },
      "id": "effect.finish"
    }
  ],
  "behavior": {
    "states": [
      {
        "description": "待机演示，不推进实局",
        "initial": true,
        "visible_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "enabled_interaction_ids": [
          "ix.start"
        ],
        "id": "state.idle"
      },
      {
        "description": "双人飞行中",
        "initial": false,
        "visible_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "enabled_interaction_ids": [
          "ix.tap",
          "ix.hit",
          "ix.goal",
          "ix.stop"
        ],
        "id": "state.run"
      },
      {
        "description": "冻结，允许重试",
        "initial": false,
        "visible_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "enabled_interaction_ids": [
          "ix.retry",
          "ix.stop"
        ],
        "id": "state.result"
      }
    ],
    "interactions": [
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.idle"
        ],
        "id": "ix.start",
        "trigger": "点击开拍",
        "response": "自动出发",
        "to_state_id": "state.run",
        "target": "全屏",
        "feedback": "自动出发"
      },
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [
          "effect.flash"
        ],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.run"
        ],
        "id": "ix.tap",
        "trigger": "触屏",
        "response": "120ms去抖，双轨切换",
        "to_state_id": "state.run",
        "target": "全屏",
        "feedback": "120ms去抖，双轨切换"
      },
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [
          "effect.finish"
        ],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.run"
        ],
        "id": "ix.hit",
        "trigger": "任一角色的判定点进入红墙",
        "response": "定格，标明时间和失误原因",
        "to_state_id": "state.result",
        "target": "全屏",
        "feedback": "定格，标明时间和失误原因"
      },
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [
          "effect.finish"
        ],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.run"
        ],
        "id": "ix.goal",
        "trigger": "全员到站",
        "response": "成功火花与闸数",
        "to_state_id": "state.result",
        "target": "全屏",
        "feedback": "成功火花与闸数"
      },
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.result"
        ],
        "id": "ix.retry",
        "trigger": "结算点屏",
        "response": "重置再来",
        "to_state_id": "state.run",
        "target": "全屏",
        "feedback": "重置再来"
      },
      {
        "affected_element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [],
        "requirement_ids": [
          "req.play"
        ],
        "from_state_ids": [
          "state.run",
          "state.result"
        ],
        "id": "ix.stop",
        "trigger": "停止拍摄",
        "response": "清空计时和计分",
        "to_state_id": "state.idle",
        "target": "全屏",
        "feedback": "清空计时和计分"
      }
    ]
  },
  "tasks": [
    {
      "id": "task.level",
      "title": "编排双屏关卡和原生录制事件",
      "design": {
        "requirement_ids": [
          "req.play"
        ],
        "element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [
          "effect.flash"
        ],
        "interaction_ids": [
          "ix.start",
          "ix.tap",
          "ix.hit",
          "ix.goal",
          "ix.retry",
          "ix.stop"
        ],
        "state_ids": [
          "state.idle",
          "state.run",
          "state.result"
        ],
        "depends_on": [],
        "check_ids": [
          "check.level"
        ],
        "instructions": "编排双屏关卡和原生录制事件",
        "completion_criteria": "不动1.68秒上屏出局、点一次则双人切轨，最后过完27道闸可通关"
      },
      "progress": {
        "status": "implemented",
        "result": "本地像塑验证：不碰屏1.68秒上屏撞闸；局内再试后单次交换同时改变上下角色轨道。第七次预设7750ms时游戏读数7.73秒下屏抢换；预设8300ms时第七次按键未及生效，8.24秒上屏错过。19次正常间隔完整回放18.00秒/27闸通关。",
        "evidence_refs": [
          "evidence.ebe7f8a5-e12d-4cf8-bcf3-84146e50bbc3",
          "evidence.8273214f-4d62-45a1-b8f0-080f1a711573",
          "evidence.6fe598b4-7640-41d8-8ce0-1a9f96f831d3",
          "evidence.570bad7b-3e17-4a6d-83ec-f7d677f7354f"
        ]
      }
    },
    {
      "id": "task.style",
      "title": "绘制昼夜城与状态反馈，导入并实测",
      "design": {
        "requirement_ids": [
          "req.look"
        ],
        "element_ids": [
          "element.sun",
          "element.moon",
          "element.wall",
          "element.rail",
          "ui.tip",
          "ui.score"
        ],
        "effect_ids": [
          "effect.finish"
        ],
        "interaction_ids": [
          "ix.start",
          "ix.hit",
          "ix.goal",
          "ix.stop"
        ],
        "state_ids": [
          "state.idle",
          "state.run",
          "state.result"
        ],
        "depends_on": [
          "task.level"
        ],
        "check_ids": [
          "check.style"
        ],
        "instructions": "绘制昼夜城与状态反馈，导入并实测",
        "completion_criteria": "两车同时能见，红墙有实体宽度，失误定格或成功界面可辨，停拍回初始，两次拍摄不叠加"
      },
      "progress": {
        "status": "implemented",
        "result": "已绑定唯一游戏组件s1、资产r1，正式包SHA-256 2cb0fd1a9cbd19bcbdb39d5ae3e26d1fa7ee4f7eea1981df61d4a79d134f751c。六次宿主截图确认双色飞车、红墙、换轨、失败、局内重试、停拍重置、再次录制，另外截图与录像确认27闸通关。仅本地预览，未实机确认声音、遮挡或平台验收。",
        "evidence_refs": [
          "evidence.ebe7f8a5-e12d-4cf8-bcf3-84146e50bbc3",
          "evidence.570bad7b-3e17-4a6d-83ec-f7d677f7354f"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "编排双屏关卡和原生录制事件",
      "effect_ids": [
        "effect.flash"
      ],
      "requirement_ids": [
        "req.play"
      ],
      "element_ids": [
        "element.sun",
        "element.moon",
        "element.wall",
        "element.rail",
        "ui.tip",
        "ui.score"
      ],
      "interaction_ids": [
        "ix.start",
        "ix.tap",
        "ix.hit",
        "ix.goal",
        "ix.retry",
        "ix.stop"
      ],
      "state_ids": [
        "state.idle",
        "state.run",
        "state.result"
      ],
      "steps": [
        "开拍后不操作",
        "重试并在 0.9 秒点一次，再观察下一次失误",
        "按标准时序完成18秒"
      ],
      "expected": "不动1.68秒上屏出局、点一次则双人切轨，最后过完27道闸可通关",
      "status": "passed",
      "id": "check.level",
      "evidence_refs": [
        "evidence.ebe7f8a5-e12d-4cf8-bcf3-84146e50bbc3",
        "evidence.8273214f-4d62-45a1-b8f0-080f1a711573",
        "evidence.6fe598b4-7640-41d8-8ce0-1a9f96f831d3",
        "evidence.570bad7b-3e17-4a6d-83ec-f7d677f7354f"
      ],
      "actual": "本地像塑验证：不碰屏1.68秒上屏撞闸；局内再试后单次交换同时改变上下角色轨道。第七次预设7750ms时游戏读数7.73秒下屏抢换；预设8300ms时第七次按键未及生效，8.24秒上屏错过。19次正常间隔完整回放18.00秒/27闸通关。"
    },
    {
      "title": "绘制昼夜城与状态反馈，导入并实测",
      "effect_ids": [
        "effect.finish"
      ],
      "requirement_ids": [
        "req.look"
      ],
      "element_ids": [
        "element.sun",
        "element.moon",
        "element.wall",
        "element.rail",
        "ui.tip",
        "ui.score"
      ],
      "interaction_ids": [
        "ix.start",
        "ix.hit",
        "ix.goal",
        "ix.stop"
      ],
      "state_ids": [
        "state.idle",
        "state.run",
        "state.result"
      ],
      "steps": [
        "检查待机、局内、结算截图并停拍",
        "核查游戏组件、资源和重复拍摄"
      ],
      "expected": "两车同时能见，红墙有实体宽度，失误定格或成功界面可辨，停拍回初始，两次拍摄不叠加",
      "status": "passed",
      "id": "check.style",
      "evidence_refs": [
        "evidence.ebe7f8a5-e12d-4cf8-bcf3-84146e50bbc3",
        "evidence.570bad7b-3e17-4a6d-83ec-f7d677f7354f"
      ],
      "actual": "已绑定唯一游戏组件s1、资产r1，正式包SHA-256 2cb0fd1a9cbd19bcbdb39d5ae3e26d1fa7ee4f7eea1981df61d4a79d134f751c。六次宿主截图确认双色飞车、红墙、换轨、失败、局内重试、停拍重置、再次录制，另外截图与录像确认27闸通关。仅本地预览，未实机确认声音、遮挡或平台验收。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.dee5d0cf-2049-414e-bd8e-3b311fa61dac",
  "status": "completed",
  "created_by": {
    "agent_name": "dot"
  },
  "confirmation": {
    "final_effect": "待机显示日落和月夜两条空中线，上下各一名骑手。开拍自动出发，点一下两人同时换轨，闸墙接触判定线时同轨即出局。先看到上屏的危险也要等下屏闸尾离线；一次错点会显示哪一屏、何时、抢换还是慢了。坚持18秒，过27道闸即双双到站。换轨、过闸和终局有短音效，不用配乐；结算点按再试，停拍回待机。",
    "input_refs": [
      "f20de1fa-c514-4d77-9081-2d4f37a61172",
      "9d4df182-be27-41ef-bfa2-c574ec1282fb",
      "d8ce200a-ed5a-4850-9c28-c74c2a3df6df"
    ],
    "mode": "auto",
    "authorization": "方案制定，游戏制作贴图制作，特效实际制作，全流程你自己完成；做① 双屏换轨。授权仅限本地新工程的设计与制作验收，不发布、不上传。"
  },
  "changes": [],
  "labels": [
    "MCP_AGame"
  ],
  "agame_task_id": "978b4aed-1498-4a0d-9fbb-f5b2f778b96c"
}
```
