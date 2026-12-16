# 圣诞双人精修版 · 霜夜留影

状态：completed

实现路线：Orion

我看了最新一版的实录，整体框架、男生去胡子造型、完整圣诞装和拍立得显影都非常棒！请针对以下 6 个细节问题做一轮精细化抛光，不要破坏现有已跑通的追踪和状态机：

【1. 修复男生大衣穿帮与细节比例】
- 排查并彻底清除男生圣诞大衣最底部白毛边门襟处多出的灰色/褐色阴影杂块（切换为女生装时该杂块会消失，定位在男生大衣绘制逻辑里）。
- 缩小男女服装门襟上的金色纽扣尺寸约 30%~35%，降低高光刺眼度，改为更精致的暗金/香槟金质感并加微弱凹陷阴影，去掉“大圆扣扁平感”。
- 调整男生金丝圆框眼镜比例：镜圈整体放大 18%~20%，镜片略微下移贴合眼眶中心，加宽鼻梁架并补出两侧极细的镜腿延伸至太阳穴（边缘渐隐），呈现更时髦修饰脸型的复古圆框效果。

【2. 优化女生鹿角发箍与衣领贴合度】
- 鹿角发箍位置沿头顶方向略微上移，弱化横跨额头的红色发箍条（变细约 40%，颜色压深为暗酒红并在发际线交界处加柔和阴影/遮罩融入发丝），突出立体的鹿角、绒耳、冬青红果和小铃铛，避免额头出现生硬横条。
- 女生圣诞披肩与白毛领整体略微下移（约脸高的 6%~8%），留出自然的颈部过渡，并在白毛领下方与皮肤交界处补充柔和的接触投影；同时轻微羽化肩颈左右外侧边缘，减轻截断黑长发的生硬感。

【3. 适度增强“雪夜落霜”可见度（保持自然不死白）】
- 当前眉梢落霜过淡，手机端几乎看不出。请在不恢复第一版硬白点的前提下，将落霜层次略微加强：
  - 沿男女双方眉毛上缘与眉尾，增加细微的冰晶碎霜纹理（Alpha 提至 0.45~0.7，冷白略带极淡冰蓝，大小错落、边缘羽化、眉尾密眉头疏），确保肉眼清晰可见但与眉毛毛流融合。
  - 在女生鹿角顶端与男生圣诞帽檐上缘，增加少量细腻的积雪微粒与极微弱冷光星点，强化雪夜氛围。

【4. 修复拍立得退场“双脸重影”】
- 修改 RESETTING 阶段动效：不要让拍立得相框在屏幕中央原地慢速半透明淡出（会和背后的实时人脸重影）。
- 改为在 350ms 内使用 easeInCubic 缓动，让拍立得相片一边顺时针微旋（+6°）、向下滑落移出画面底部，一边在后半段快速淡出，保证退场干净利落。

【5. 顶部调试按钮轻量化】
- 将当前双人头顶的两个【自动】下拉胶囊，改为仅在画面左上角或底部角落提供一个小巧的半透明调试开关，或增加“点击屏幕右上角隐藏/显示 UI”的开关，方便最终录屏和上线发布。

【6. 雪花与星芒“眼部/面中避让”机制（保留氛围，彻底防止挡眼）】
- 复用当前所有人脸（支持单人与双人同框）的眼部与面部关键点，为每张人脸动态计算一个随头部缩放的“五官安全椭圆区”（重点覆盖双眼、眉心到鼻尖/嘴唇的核心区域）：
  - 实时渲染时：所有前景大雪花、星芒粒子与闪光高光，在靠近或穿过任意人脸的五官安全区时，通过平滑过渡函数（smoothstep）将透明度渐隐至 0（内圈核心眼周 100% 透明，外圈向发丝与脸颊边缘平滑恢复至 100% 不透明），严禁硬切闪烁。
  - 触发爆发粒子优化：进入 BURST 爆发态时的金色星尘粒子，出生点避开人脸核心区，改为沿人物头肩外围或手部位置向外扩散，避免刚炸开就糊在眼睛上。
  - 拍立得定格抓拍帧（关键）：在截取画面生成拍立得静态纹理的那一帧，执行更严格的面部核心清场（确保双眼、鼻梁、嘴部区域 0 粒子遮挡），但完整保留相框四周、头发外缘、肩部及背景区域的雪花、星芒与暖金光斑，保证每张定格照片既梦幻又不挡脸。

```json
{
  "title": "圣诞双人精修版 · 霜夜留影",
  "objective": "按反馈完成衣饰和薄霜、服装防穿帮、五官安全粒子、右上调试开关和相纸下滑退场的精修，保持双人跟踪与抓拍时序。",
  "workflow": "EffectWorkflow",
  "implementation_route": "orion",
  "input_refs": [
    "Sentinel_072e3887b7e88191bee8e41e10f38d27"
  ],
  "user_view": {
    "final_effect": "我看了最新一版的实录，整体框架、男生去胡子造型、完整圣诞装和拍立得显影都非常棒！请针对以下 6 个细节问题做一轮精细化抛光，不要破坏现有已跑通的追踪和状态机：\n\n【1. 修复男生大衣穿帮与细节比例】\n- 排查并彻底清除男生圣诞大衣最底部白毛边门襟处多出的灰色/褐色阴影杂块（切换为女生装时该杂块会消失，定位在男生大衣绘制逻辑里）。\n- 缩小男女服装门襟上的金色纽扣尺寸约 30%~35%，降低高光刺眼度，改为更精致的暗金/香槟金质感并加微弱凹陷阴影，去掉“大圆扣扁平感”。\n- 调整男生金丝圆框眼镜比例：镜圈整体放大 18%~20%，镜片略微下移贴合眼眶中心，加宽鼻梁架并补出两侧极细的镜腿延伸至太阳穴（边缘渐隐），呈现更时髦修饰脸型的复古圆框效果。\n\n【2. 优化女生鹿角发箍与衣领贴合度】\n- 鹿角发箍位置沿头顶方向略微上移，弱化横跨额头的红色发箍条（变细约 40%，颜色压深为暗酒红并在发际线交界处加柔和阴影/遮罩融入发丝），突出立体的鹿角、绒耳、冬青红果和小铃铛，避免额头出现生硬横条。\n- 女生圣诞披肩与白毛领整体略微下移（约脸高的 6%~8%），留出自然的颈部过渡，并在白毛领下方与皮肤交界处补充柔和的接触投影；同时轻微羽化肩颈左右外侧边缘，减轻截断黑长发的生硬感。\n\n【3. 适度增强“雪夜落霜”可见度（保持自然不死白）】\n- 当前眉梢落霜过淡，手机端几乎看不出。请在不恢复第一版硬白点的前提下，将落霜层次略微加强：\n  - 沿男女双方眉毛上缘与眉尾，增加细微的冰晶碎霜纹理（Alpha 提至 0.45~0.7，冷白略带极淡冰蓝，大小错落、边缘羽化、眉尾密眉头疏），确保肉眼清晰可见但与眉毛毛流融合。\n  - 在女生鹿角顶端与男生圣诞帽檐上缘，增加少量细腻的积雪微粒与极微弱冷光星点，强化雪夜氛围。\n\n【4. 修复拍立得退场“双脸重影”】\n- 修改 RESETTING 阶段动效：不要让拍立得相框在屏幕中央原地慢速半透明淡出（会和背后的实时人脸重影）。\n- 改为在 350ms 内使用 easeInCubic 缓动，让拍立得相片一边顺时针微旋（+6°）、向下滑落移出画面底部，一边在后半段快速淡出，保证退场干净利落。\n\n【5. 顶部调试按钮轻量化】\n- 将当前双人头顶的两个【自动】下拉胶囊，改为仅在画面左上角或底部角落提供一个小巧的半透明调试开关，或增加“点击屏幕右上角隐藏/显示 UI”的开关，方便最终录屏和上线发布。\n\n【6. 雪花与星芒“眼部/面中避让”机制（保留氛围，彻底防止挡眼）】\n- 复用当前所有人脸（支持单人与双人同框）的眼部与面部关键点，为每张人脸动态计算一个随头部缩放的“五官安全椭圆区”（重点覆盖双眼、眉心到鼻尖/嘴唇的核心区域）：\n  - 实时渲染时：所有前景大雪花、星芒粒子与闪光高光，在靠近或穿过任意人脸的五官安全区时，通过平滑过渡函数（smoothstep）将透明度渐隐至 0（内圈核心眼周 100% 透明，外圈向发丝与脸颊边缘平滑恢复至 100% 不透明），严禁硬切闪烁。\n  - 触发爆发粒子优化：进入 BURST 爆发态时的金色星尘粒子，出生点避开人脸核心区，改为沿人物头肩外围或手部位置向外扩散，避免刚炸开就糊在眼睛上。\n  - 拍立得定格抓拍帧（关键）：在截取画面生成拍立得静态纹理的那一帧，执行更严格的面部核心清场（确保双眼、鼻梁、嘴部区域 0 粒子遮挡），但完整保留相框四周、头发外缘、肩部及背景区域的雪花、星芒与暖金光斑，保证每张定格照片既梦幻又不挡脸。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "layout": "默认隐藏双人 UI，保留雪绒人物分割及独立状态；动态五官椭圆裁粒，双层薄霜和精修服装，照片朝下滑出。"
  },
  "requirements": [
    {
      "description": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
      ],
      "id": "R0"
    },
    {
      "description": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
      ],
      "id": "R1"
    },
    {
      "description": "双人下摆修补、暗金细扣、男式圆框和微雪",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
      ],
      "id": "R2"
    },
    {
      "description": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
      ],
      "id": "R3"
    },
    {
      "description": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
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
      "description": "增强双眉上缘偏蓝晶霜，尾部更密、柔边，眼尾微闪和原有鼻尖腮红妆不遮瞳。",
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
          }
        ],
        "description": "增强双眉上缘偏蓝晶霜，尾部更密、柔边，眼尾微闪和原有鼻尖腮红妆不遮瞳。"
      },
      "id": "blush"
    },
    {
      "name": "鹿角",
      "description": "雪鹿角略抬高，发箍减薄40%压深，接触影融合发际。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_snow_luxe.png",
            "method": "authored",
            "description": "deer_snow_luxe.png"
          },
          {
            "role": "deer_bell.png",
            "method": "authored",
            "description": "deer_bell.png"
          }
        ],
        "description": "雪鹿角略抬高，发箍减薄40%压深，接触影融合发际。"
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
      "description": "0.8s静帧显影，动态背景低通降低40%亮度。",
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
        "description": "0.8s静帧显影，动态背景低通降低40%亮度。"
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
      "title": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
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
        "instructions": "默认无按钮，按钮独立换装，启闭调试遮罩不透传，拍照不截入 UI。",
        "completion_criteria": "右上轻量调试开关、双人跟踪、原生属性及自动妆造"
      },
      "progress": {
        "status": "implemented",
        "result": "双人自动妆造按持续跟踪ID分配，隐藏UI；右上15%×15%热区切换调试。",
        "remaining": "",
        "evidence_refs": [
          "evidence.dc954f2d-ec8d-49df-9da6-d5f1a71aae80",
          "evidence.634a5d54-2f73-442e-987a-428494cff3f1",
          "evidence.af0db908-8d7b-45c7-8d71-bdffb9f16879"
        ]
      }
    },
    {
      "id": "T1",
      "title": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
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
        "instructions": "近景双眉有冷蓝霜点不成硬白块，发箍上提变细，衣领下移且外缘柔和。",
        "completion_criteria": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜"
      },
      "progress": {
        "status": "implemented",
        "result": "女生披肩下移脸高7%，减薄暗酒红发箍、外缘柔化、眉梢冰晶增细节。",
        "remaining": "",
        "evidence_refs": [
          "evidence.9a2d8a83-ab2d-45e3-9fb2-9aaeb7df8c41",
          "evidence.429e15dc-fabd-476c-92e9-a931631870d5"
        ]
      }
    },
    {
      "id": "T2",
      "title": "双人下摆修补、暗金细扣、男式圆框和微雪",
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
        "instructions": "对照原图与开关服装，按钮逆光不过曝，男下摆白毛领不透出灰块，侧腿和镜圈贴眼。",
        "completion_criteria": "双人下摆修补、暗金细扣、男式圆框和微雪"
      },
      "progress": {
        "status": "implemented",
        "result": "限制双人重叠时下方门襟透出的前臂；屏底截扣时以相邻白毛补齐。男女扣分别缩小32.8%和32.6%，金镜框半径增加19%。",
        "remaining": "",
        "evidence_refs": [
          "evidence.1266f58a-5786-4ce8-b45b-a522ba07367b",
          "evidence.429e15dc-fabd-476c-92e9-a931631870d5",
          "evidence.d0e8f803-88e6-4055-a56e-67aa3d766503",
          "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583"
        ]
      }
    },
    {
      "id": "T3",
      "title": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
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
        "instructions": "保持前两秒保护、张掌与仰头阈值及快门，单人和双人比较雪、发丝金星，眼鼻嘴不被粒子盖住。",
        "completion_criteria": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场"
      },
      "progress": {
        "status": "implemented",
        "result": "覆盖眉眼鼻唇的双旋转椭圆，按粒子半对角修正；快门外围发光、星尘外散，BURST 全程加强净空。",
        "remaining": "",
        "evidence_refs": [
          "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583",
          "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
          "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
          "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
        ]
      }
    },
    {
      "id": "T4",
      "title": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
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
        "instructions": "先显影并停3秒，退场前半相片不透，后半才快速隐去，下移出屏后再冷却1.5秒。",
        "completion_criteria": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复"
      },
      "progress": {
        "status": "implemented",
        "result": "保持定格3s，退场350ms向下加速、顺时针6°，同步柔影、后段快速消隐再回实时。",
        "remaining": "",
        "evidence_refs": [
          "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
          "evidence.2afa37d7-4187-4f97-9bfa-583b62caffac",
          "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
          "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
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
        "默认无按钮，按钮独立换装，启闭调试遮罩不透传，拍照不截入 UI。"
      ],
      "expected": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
      "status": "passed",
      "id": "C0",
      "observation_refs": [
        "observation.luxe_0"
      ],
      "evidence_refs": [
        "evidence.dc954f2d-ec8d-49df-9da6-d5f1a71aae80",
        "evidence.634a5d54-2f73-442e-987a-428494cff3f1",
        "evidence.af0db908-8d7b-45c7-8d71-bdffb9f16879"
      ],
      "actual": "默认双人画面无按钮。桌面实录点击右上角、点击右边按钮三次、再点右上角，左妆保持，右边分别切鹿、圣诞老人、自动，五次触控均未触发拍照。自动装扮依赖像塑属性与可用跟踪，不代表性别身份，也不能保证所有人始终分类正确。"
    },
    {
      "title": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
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
        "近景双眉有冷蓝霜点不成硬白块，发箍上提变细，衣领下移且外缘柔和。"
      ],
      "expected": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
      "status": "passed",
      "id": "C1",
      "observation_refs": [
        "observation.luxe_1"
      ],
      "evidence_refs": [
        "evidence.9a2d8a83-ab2d-45e3-9fb2-9aaeb7df8c41",
        "evidence.429e15dc-fabd-476c-92e9-a931631870d5"
      ],
      "actual": "单人眨眼、女子近景和双人都见柔蓝眉霜，发箍不再横压前额，披肩保留自然颈部。实际可见度会随肤色、光线、眉毛及发型改变，建议用户在真机复查。"
    },
    {
      "title": "双人下摆修补、暗金细扣、男式圆框和微雪",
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
        "对照原图与开关服装，按钮逆光不过曝，男下摆白毛领不透出灰块，侧腿和镜圈贴眼。"
      ],
      "expected": "双人下摆修补、暗金细扣、男式圆框和微雪",
      "status": "passed",
      "id": "C2",
      "observation_refs": [
        "observation.luxe_2"
      ],
      "evidence_refs": [
        "evidence.1266f58a-5786-4ce8-b45b-a522ba07367b",
        "evidence.429e15dc-fabd-476c-92e9-a931631870d5",
        "evidence.d0e8f803-88e6-4055-a56e-67aa3d766503",
        "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583"
      ],
      "actual": "对照原始底片、前版灰块、精修后同一姿势，白门襟底端不再有灰褐三角；单人张掌仍保留真实胳膊。复杂交叉手势、衣领与极端站位仍需不同真人复测。"
    },
    {
      "title": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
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
        "保持前两秒保护、张掌与仰头阈值及快门，单人和双人比较雪、发丝金星，眼鼻嘴不被粒子盖住。"
      ],
      "expected": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
      "status": "passed",
      "id": "C3",
      "observation_refs": [
        "observation.luxe_3"
      ],
      "evidence_refs": [
        "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583",
        "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
        "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
        "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
      ],
      "actual": "原生张掌及双人点击均拍到含装扮的同一帧，两脸五官清楚且未见飘雪遮眼。首帧人脸识别未就绪或跟踪中断时无法定位五官；仰头18°连续200ms、回落8°及物理遮挡仍需真人手机实测。"
    },
    {
      "title": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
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
        "先显影并停3秒，退场前半相片不透，后半才快速隐去，下移出屏后再冷却1.5秒。"
      ],
      "expected": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
      "status": "passed",
      "id": "C4",
      "observation_refs": [
        "observation.luxe_4"
      ],
      "evidence_refs": [
        "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
        "evidence.2afa37d7-4187-4f97-9bfa-583b62caffac",
        "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
        "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
      ],
      "actual": "原生实录定格前半不透出后景人脸，退场移出后恢复实时，再冷却1.5s。原生编辑器预置视频验证，不等同于不同终端实际帧率与平台发布审核。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.9de1d05d-ca86-4cef-9a48-c3e5e6b99ecd",
  "status": "completed",
  "created_by": {
    "agent_name": "dot"
  },
  "confirmation": {
    "final_effect": "我看了最新一版的实录，整体框架、男生去胡子造型、完整圣诞装和拍立得显影都非常棒！请针对以下 6 个细节问题做一轮精细化抛光，不要破坏现有已跑通的追踪和状态机：\n\n【1. 修复男生大衣穿帮与细节比例】\n- 排查并彻底清除男生圣诞大衣最底部白毛边门襟处多出的灰色/褐色阴影杂块（切换为女生装时该杂块会消失，定位在男生大衣绘制逻辑里）。\n- 缩小男女服装门襟上的金色纽扣尺寸约 30%~35%，降低高光刺眼度，改为更精致的暗金/香槟金质感并加微弱凹陷阴影，去掉“大圆扣扁平感”。\n- 调整男生金丝圆框眼镜比例：镜圈整体放大 18%~20%，镜片略微下移贴合眼眶中心，加宽鼻梁架并补出两侧极细的镜腿延伸至太阳穴（边缘渐隐），呈现更时髦修饰脸型的复古圆框效果。\n\n【2. 优化女生鹿角发箍与衣领贴合度】\n- 鹿角发箍位置沿头顶方向略微上移，弱化横跨额头的红色发箍条（变细约 40%，颜色压深为暗酒红并在发际线交界处加柔和阴影/遮罩融入发丝），突出立体的鹿角、绒耳、冬青红果和小铃铛，避免额头出现生硬横条。\n- 女生圣诞披肩与白毛领整体略微下移（约脸高的 6%~8%），留出自然的颈部过渡，并在白毛领下方与皮肤交界处补充柔和的接触投影；同时轻微羽化肩颈左右外侧边缘，减轻截断黑长发的生硬感。\n\n【3. 适度增强“雪夜落霜”可见度（保持自然不死白）】\n- 当前眉梢落霜过淡，手机端几乎看不出。请在不恢复第一版硬白点的前提下，将落霜层次略微加强：\n  - 沿男女双方眉毛上缘与眉尾，增加细微的冰晶碎霜纹理（Alpha 提至 0.45~0.7，冷白略带极淡冰蓝，大小错落、边缘羽化、眉尾密眉头疏），确保肉眼清晰可见但与眉毛毛流融合。\n  - 在女生鹿角顶端与男生圣诞帽檐上缘，增加少量细腻的积雪微粒与极微弱冷光星点，强化雪夜氛围。\n\n【4. 修复拍立得退场“双脸重影”】\n- 修改 RESETTING 阶段动效：不要让拍立得相框在屏幕中央原地慢速半透明淡出（会和背后的实时人脸重影）。\n- 改为在 350ms 内使用 easeInCubic 缓动，让拍立得相片一边顺时针微旋（+6°）、向下滑落移出画面底部，一边在后半段快速淡出，保证退场干净利落。\n\n【5. 顶部调试按钮轻量化】\n- 将当前双人头顶的两个【自动】下拉胶囊，改为仅在画面左上角或底部角落提供一个小巧的半透明调试开关，或增加“点击屏幕右上角隐藏/显示 UI”的开关，方便最终录屏和上线发布。\n\n【6. 雪花与星芒“眼部/面中避让”机制（保留氛围，彻底防止挡眼）】\n- 复用当前所有人脸（支持单人与双人同框）的眼部与面部关键点，为每张人脸动态计算一个随头部缩放的“五官安全椭圆区”（重点覆盖双眼、眉心到鼻尖/嘴唇的核心区域）：\n  - 实时渲染时：所有前景大雪花、星芒粒子与闪光高光，在靠近或穿过任意人脸的五官安全区时，通过平滑过渡函数（smoothstep）将透明度渐隐至 0（内圈核心眼周 100% 透明，外圈向发丝与脸颊边缘平滑恢复至 100% 不透明），严禁硬切闪烁。\n  - 触发爆发粒子优化：进入 BURST 爆发态时的金色星尘粒子，出生点避开人脸核心区，改为沿人物头肩外围或手部位置向外扩散，避免刚炸开就糊在眼睛上。\n  - 拍立得定格抓拍帧（关键）：在截取画面生成拍立得静态纹理的那一帧，执行更严格的面部核心清场（确保双眼、鼻梁、嘴部区域 0 粒子遮挡），但完整保留相框四周、头发外缘、肩部及背景区域的雪花、星芒与暖金光斑，保证每张定格照片既梦幻又不挡脸。",
    "input_refs": [
      "Sentinel_072e3887b7e88191bee8e41e10f38d27"
    ],
    "mode": "user"
  },
  "changes": [
    {
      "change_id": "change.a29d463c-03bb-40df-91d2-ee5c574328cb",
      "before": {
        "fields": {},
        "items": [
          {
            "collection": "tasks",
            "id": "T0",
            "item": {
              "id": "T0",
              "title": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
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
                "instructions": "默认无按钮，按钮独立换装，启闭调试遮罩不透传，拍照不截入 UI。",
                "completion_criteria": "右上轻量调试开关、双人跟踪、原生属性及自动妆造"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C0",
            "item": {
              "title": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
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
                "默认无按钮，按钮独立换装，启闭调试遮罩不透传，拍照不截入 UI。"
              ],
              "expected": "右上轻量调试开关、双人跟踪、原生属性及自动妆造",
              "id": "C0"
            }
          },
          {
            "collection": "tasks",
            "id": "T1",
            "item": {
              "id": "T1",
              "title": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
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
                "instructions": "近景双眉有冷蓝霜点不成硬白块，发箍上提变细，衣领下移且外缘柔和。",
                "completion_criteria": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C1",
            "item": {
              "title": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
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
                "近景双眉有冷蓝霜点不成硬白块，发箍上提变细，衣领下移且外缘柔和。"
              ],
              "expected": "鹿角细发箍、长发和披肩颈部过渡、眉梢冰蓝晶霜",
              "id": "C1"
            }
          },
          {
            "collection": "tasks",
            "id": "T2",
            "item": {
              "id": "T2",
              "title": "双人下摆修补、暗金细扣、男式圆框和微雪",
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
                "instructions": "对照原图与开关服装，按钮逆光不过曝，男下摆白毛领不透出灰块，侧腿和镜圈贴眼。",
                "completion_criteria": "双人下摆修补、暗金细扣、男式圆框和微雪"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C2",
            "item": {
              "title": "双人下摆修补、暗金细扣、男式圆框和微雪",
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
                "对照原图与开关服装，按钮逆光不过曝，男下摆白毛领不透出灰块，侧腿和镜圈贴眼。"
              ],
              "expected": "双人下摆修补、暗金细扣、男式圆框和微雪",
              "id": "C2"
            }
          },
          {
            "collection": "tasks",
            "id": "T3",
            "item": {
              "id": "T3",
              "title": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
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
                "instructions": "保持前两秒保护、张掌与仰头阈值及快门，单人和双人比较雪、发丝金星，眼鼻嘴不被粒子盖住。",
                "completion_criteria": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C3",
            "item": {
              "title": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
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
                "保持前两秒保护、张掌与仰头阈值及快门，单人和双人比较雪、发丝金星，眼鼻嘴不被粒子盖住。"
              ],
              "expected": "双脸五官椭圆、头肩星尘、快门面中避让及单帧预清场",
              "id": "C3"
            }
          },
          {
            "collection": "tasks",
            "id": "T4",
            "item": {
              "id": "T4",
              "title": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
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
                "instructions": "先显影并停3秒，退场前半相片不透，后半才快速隐去，下移出屏后再冷却1.5秒。",
                "completion_criteria": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C4",
            "item": {
              "title": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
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
                "先显影并停3秒，退场前半相片不透，后半才快速隐去，下移出屏后再冷却1.5秒。"
              ],
              "expected": "350ms 顺时针 6° 加速下滑退场，纸与阴影同步、暗景延迟恢复",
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
                "result": "双人自动妆造按持续跟踪ID分配，隐藏UI；右上15%×15%热区切换调试。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.dc954f2d-ec8d-49df-9da6-d5f1a71aae80",
                  "evidence.634a5d54-2f73-442e-987a-428494cff3f1",
                  "evidence.af0db908-8d7b-45c7-8d71-bdffb9f16879"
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
                "observation.luxe_0"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.dc954f2d-ec8d-49df-9da6-d5f1a71aae80",
                "evidence.634a5d54-2f73-442e-987a-428494cff3f1",
                "evidence.af0db908-8d7b-45c7-8d71-bdffb9f16879"
              ],
              "actual": "默认双人画面无按钮。桌面实录点击右上角、点击右边按钮三次、再点右上角，左妆保持，右边分别切鹿、圣诞老人、自动，五次触控均未触发拍照。自动装扮依赖像塑属性与可用跟踪，不代表性别身份，也不能保证所有人始终分类正确。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T1",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "女生披肩下移脸高7%，减薄暗酒红发箍、外缘柔化、眉梢冰晶增细节。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.9a2d8a83-ab2d-45e3-9fb2-9aaeb7df8c41",
                  "evidence.429e15dc-fabd-476c-92e9-a931631870d5"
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
                "observation.luxe_1"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.9a2d8a83-ab2d-45e3-9fb2-9aaeb7df8c41",
                "evidence.429e15dc-fabd-476c-92e9-a931631870d5"
              ],
              "actual": "单人眨眼、女子近景和双人都见柔蓝眉霜，发箍不再横压前额，披肩保留自然颈部。实际可见度会随肤色、光线、眉毛及发型改变，建议用户在真机复查。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T2",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "限制双人重叠时下方门襟透出的前臂；屏底截扣时以相邻白毛补齐。男女扣分别缩小32.8%和32.6%，金镜框半径增加19%。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.1266f58a-5786-4ce8-b45b-a522ba07367b",
                  "evidence.429e15dc-fabd-476c-92e9-a931631870d5",
                  "evidence.d0e8f803-88e6-4055-a56e-67aa3d766503",
                  "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583"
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
                "observation.luxe_2"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.1266f58a-5786-4ce8-b45b-a522ba07367b",
                "evidence.429e15dc-fabd-476c-92e9-a931631870d5",
                "evidence.d0e8f803-88e6-4055-a56e-67aa3d766503",
                "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583"
              ],
              "actual": "对照原始底片、前版灰块、精修后同一姿势，白门襟底端不再有灰褐三角；单人张掌仍保留真实胳膊。复杂交叉手势、衣领与极端站位仍需不同真人复测。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T3",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "覆盖眉眼鼻唇的双旋转椭圆，按粒子半对角修正；快门外围发光、星尘外散，BURST 全程加强净空。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583",
                  "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
                  "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
                  "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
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
                "observation.luxe_3"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.00b39cf4-9d21-4a86-b4bf-f4df171c8583",
                "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
                "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
                "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
              ],
              "actual": "原生张掌及双人点击均拍到含装扮的同一帧，两脸五官清楚且未见飘雪遮眼。首帧人脸识别未就绪或跟踪中断时无法定位五官；仰头18°连续200ms、回落8°及物理遮挡仍需真人手机实测。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T4",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "保持定格3s，退场350ms向下加速、顺时针6°，同步柔影、后段快速消隐再回实时。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
                  "evidence.2afa37d7-4187-4f97-9bfa-583b62caffac",
                  "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
                  "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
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
                "observation.luxe_4"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.403b34f9-f9d5-459b-b031-57a2b4a8d776",
                "evidence.2afa37d7-4187-4f97-9bfa-583b62caffac",
                "evidence.5c77d093-0b03-4e9c-9689-e5631caa1579",
                "evidence.583b4b66-024b-4f69-aa77-7620cdd9cbc6"
              ],
              "actual": "原生实录定格前半不透出后景人脸，退场移出后恢复实时，再冷却1.5s。原生编辑器预置视频验证，不等同于不同终端实际帧率与平台发布审核。"
            }
          }
        ]
      },
      "reason": "仅回填桌面精修验收与适用边界。",
      "input_refs": [
        "Sentinel_072e3887b7e88191bee8e41e10f38d27"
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
