# 圣诞双人雪绒版 · 冬夜成像

状态：completed

实现路线：Orion

根据我当前的实测效果，请对这个圣诞双人 AR 特效做一次全面视觉与服装重构，解决“缺少落霜、只有披肩没衣服、男生不好看、拍立得背景重影”四个问题：

【1. 找回并升级“自然雪夜落霜”妆效（男女均生效，强度略作区分）】
- 恢复第一版的眉梢落霜氛围，但彻底优化质感，严禁画成生硬不透明的白点阵列：
  - 使用多层叠加实现真实霜感：底层沿眉毛上缘与眉尾铺一层极低透明度（15%~25%）的冷白柔焦薄雾；表层叠加大小不一、疏密自然的半透明冰晶碎霜点（Alpha 0.3~0.75，边缘羽化），眉尾略密、眉头渐隐。
  - 女生保留鼻尖与眼下微醺蜜桃红晕 + 极细碎暖金微闪；男生改为极克制的冷天微红鼻尖 + 眉梢薄霜，干净清爽不显妆感。
  - 在鹿角顶缘、圣诞帽檐顶部额外撒少量细碎微光雪粒，让人物与雪夜环境统一。

【2. 从“短披肩”升级为“完整上半身圣诞服装”（彻底遮盖原衣物）】
- 引入人像分割掩码（若当前环境支持 MediaPipe SelfieSegmentation / 躯干掩码则优先裁剪到人体轮廓；否则基于肩宽与颈部锚点生成自然贴合躯干的动态服装网格），让服装从肩颈完整延伸至画面最底部，严禁在胸口处截断或发黑渐变：
  - 女生服装【双层丝绒圣诞裙装】：下层为延伸至画面底部的深酒红丝绒圣诞裙衣身（带自然竖向褶皱明暗与正面白色蓬松毛绒竖边/精致暖金圆扣）；上层叠加当前的白毛边圣诞小披肩与香槟金丝带蝴蝶结；在领口与皮肤交界处加一层柔和接触阴影，肩部两侧边缘略微羽化以尽量保留长发垂落的自然层次。
  - 男生服装【复古圣诞红绒大衣】：延伸至画面底部的完整深红丝绒大衣，带厚实暖白毛绒翻领 + 正中贯通到底的蓬松白毛绒门襟 + 暗金色纽扣；胸腰部加自然的丝绒暗部褶皱立体感，告别扁平渐变。

【3. 彻底重做男生圣诞老人造型（帅气、自然、去廉价面具感）】
- 砍掉原本糊住整个下巴的厚重死白大胡子！改为以下高审美方案：
  - 圣诞帽重构：去掉帽檐上奇怪的圆形徽章；帽檐向下压低并贴合额头与发际线弧度（不要像安全帽一样浮在头顶），帽檐下方叠加一层自然贴合额头的柔和阴影；帽身改为柔软向一侧自然斜垂的立体丝绒形态，末端带蓬松毛球与惯性微晃。
  - 面部清爽化：默认**不显示遮下巴的大胡子**，露出完整下颌线，仅保留贴合鼻梁的极细复古金丝圆框眼镜（降低镜框生硬高光，增加极淡玻璃反光）+ 眉梢落霜；
  - 俏皮胡子彩蛋（可选轻量化）：改为只在人中位置提供一个可开关的【轻薄半透明绒毛小八字卷胡】（羽化毛发边缘、不遮嘴唇和下巴），或在检测到男生微笑/张嘴时轻柔浮现，既点题又绝不毁颜值。

【4. 材质升级 + 氛围与拍立得穿帮修复】
- 消除“纯矢量塑料感”：在程序化绘制丝绒服装、毛绒领口、圣诞帽和鹿角时，叠加细微噪点布料纹理（Velvet Noise）与毛边锯齿抖动（Fluffy Fur Edge），并为毛绒边缘增加柔和体积高光与暗部投影；同时代码架构需支持“优先加载 assets/ 下的真实 PNG 贴图，无外部贴图时再回退到程序化渲染”，方便我后续直接替换高精素材。
- 恢复背景圣诞树暖金散景：在画面背景边缘加回第一版那种朦胧虚化的圣诞树轮廓与暖金/琥珀色呼吸光斑（用遮罩避开人脸），保留暗蓝雪夜与暖金灯光的电影感冷暖撞色。
- 修复拍立得定格重影：进入 FREEZE 拍立得定格态时，将相框后方的实时摄像头背景做轻度高斯模糊并压暗 35%~45%，同时让拍立得相框四周带柔和立体阴影，彻底避免后方人物轮廓从相框边缘露出造成重影。

```json
{
  "title": "圣诞双人雪绒版 · 冬夜成像",
  "objective": "另存独立工程；双人分流、自然眉梢落霜、全身丝绒装身形适配、清爽圣诞帽、动景虚化与实拍定格，留好贴图回退。",
  "workflow": "EffectWorkflow",
  "input_refs": [
    "Sentinel_0f9310de545c8191b15f76cace688cb1"
  ],
  "user_view": {
    "final_effect": "根据我当前的实测效果，请对这个圣诞双人 AR 特效做一次全面视觉与服装重构，解决“缺少落霜、只有披肩没衣服、男生不好看、拍立得背景重影”四个问题：\n\n【1. 找回并升级“自然雪夜落霜”妆效（男女均生效，强度略作区分）】\n- 恢复第一版的眉梢落霜氛围，但彻底优化质感，严禁画成生硬不透明的白点阵列：\n  - 使用多层叠加实现真实霜感：底层沿眉毛上缘与眉尾铺一层极低透明度（15%~25%）的冷白柔焦薄雾；表层叠加大小不一、疏密自然的半透明冰晶碎霜点（Alpha 0.3~0.75，边缘羽化），眉尾略密、眉头渐隐。\n  - 女生保留鼻尖与眼下微醺蜜桃红晕 + 极细碎暖金微闪；男生改为极克制的冷天微红鼻尖 + 眉梢薄霜，干净清爽不显妆感。\n  - 在鹿角顶缘、圣诞帽檐顶部额外撒少量细碎微光雪粒，让人物与雪夜环境统一。\n\n【2. 从“短披肩”升级为“完整上半身圣诞服装”（彻底遮盖原衣物）】\n- 引入人像分割掩码（若当前环境支持 MediaPipe SelfieSegmentation / 躯干掩码则优先裁剪到人体轮廓；否则基于肩宽与颈部锚点生成自然贴合躯干的动态服装网格），让服装从肩颈完整延伸至画面最底部，严禁在胸口处截断或发黑渐变：\n  - 女生服装【双层丝绒圣诞裙装】：下层为延伸至画面底部的深酒红丝绒圣诞裙衣身（带自然竖向褶皱明暗与正面白色蓬松毛绒竖边/精致暖金圆扣）；上层叠加当前的白毛边圣诞小披肩与香槟金丝带蝴蝶结；在领口与皮肤交界处加一层柔和接触阴影，肩部两侧边缘略微羽化以尽量保留长发垂落的自然层次。\n  - 男生服装【复古圣诞红绒大衣】：延伸至画面底部的完整深红丝绒大衣，带厚实暖白毛绒翻领 + 正中贯通到底的蓬松白毛绒门襟 + 暗金色纽扣；胸腰部加自然的丝绒暗部褶皱立体感，告别扁平渐变。\n\n【3. 彻底重做男生圣诞老人造型（帅气、自然、去廉价面具感）】\n- 砍掉原本糊住整个下巴的厚重死白大胡子！改为以下高审美方案：\n  - 圣诞帽重构：去掉帽檐上奇怪的圆形徽章；帽檐向下压低并贴合额头与发际线弧度（不要像安全帽一样浮在头顶），帽檐下方叠加一层自然贴合额头的柔和阴影；帽身改为柔软向一侧自然斜垂的立体丝绒形态，末端带蓬松毛球与惯性微晃。\n  - 面部清爽化：默认**不显示遮下巴的大胡子**，露出完整下颌线，仅保留贴合鼻梁的极细复古金丝圆框眼镜（降低镜框生硬高光，增加极淡玻璃反光）+ 眉梢落霜；\n  - 俏皮胡子彩蛋（可选轻量化）：改为只在人中位置提供一个可开关的【轻薄半透明绒毛小八字卷胡】（羽化毛发边缘、不遮嘴唇和下巴），或在检测到男生微笑/张嘴时轻柔浮现，既点题又绝不毁颜值。\n\n【4. 材质升级 + 氛围与拍立得穿帮修复】\n- 消除“纯矢量塑料感”：在程序化绘制丝绒服装、毛绒领口、圣诞帽和鹿角时，叠加细微噪点布料纹理（Velvet Noise）与毛边锯齿抖动（Fluffy Fur Edge），并为毛绒边缘增加柔和体积高光与暗部投影；同时代码架构需支持“优先加载 assets/ 下的真实 PNG 贴图，无外部贴图时再回退到程序化渲染”，方便我后续直接替换高精素材。\n- 恢复背景圣诞树暖金散景：在画面背景边缘加回第一版那种朦胧虚化的圣诞树轮廓与暖金/琥珀色呼吸光斑（用遮罩避开人脸），保留暗蓝雪夜与暖金灯光的电影感冷暖撞色。\n- 修复拍立得定格重影：进入 FREEZE 拍立得定格态时，将相框后方的实时摄像头背景做轻度高斯模糊并压暗 35%~45%，同时让拍立得相框四周带柔和立体阴影，彻底避免后方人物轮廓从相框边缘露出造成重影。"
  },
  "scene_representation": {
    "planning_mode": "explicit",
    "layout": "双人冷调暖灯，天鹅绒毛边长装。独立底片和实时虚化外景。"
  },
  "requirements": [
    {
      "description": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
      ],
      "id": "R0"
    },
    {
      "description": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
      ],
      "id": "R1"
    },
    {
      "description": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
      ],
      "id": "R2"
    },
    {
      "description": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
      ],
      "id": "R3"
    },
    {
      "description": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
      ],
      "id": "R4"
    }
  ],
  "elements": [
    {
      "name": "人像",
      "description": "每帧人像、全图掩码和双肩；两脸区域避光。",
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
        "description": "每帧人像、全图掩码和双肩；两脸区域避光。"
      },
      "id": "portrait"
    },
    {
      "name": "分流",
      "description": "继续官方属性分流，左右独立按钮。",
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
        "description": "继续官方属性分流，左右独立按钮。"
      },
      "id": "auto"
    },
    {
      "name": "雪夜微醺",
      "description": "双妆眉上薄雾及疏密变化冰晶；鹿妆暖金星、桃红；圣诞妆淡鼻尖。",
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
            "role": "frost_ice.png",
            "method": "authored",
            "description": "frost_ice.png"
          }
        ],
        "description": "双妆眉上薄雾及疏密变化冰晶；鹿妆暖金星、桃红；圣诞妆淡鼻尖。"
      },
      "id": "blush"
    },
    {
      "name": "鹿角",
      "description": "鹿角耳毛边、薄雪；保留铃铛惯性。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_snow.png",
            "method": "authored",
            "description": "deer_snow.png"
          },
          {
            "role": "deer_bell.png",
            "method": "authored",
            "description": "deer_bell.png"
          }
        ],
        "description": "鹿角耳毛边、薄雪；保留铃铛惯性。"
      },
      "id": "antler"
    },
    {
      "name": "小披肩",
      "description": "绒裙从颈下到屏底，白门襟、纽扣、旧披肩带白边金蝴蝶。",
      "design": {
        "requirement_ids": [
          "R1"
        ],
        "sources": [
          {
            "role": "deer_dress.png",
            "method": "authored",
            "description": "deer_dress.png"
          },
          {
            "role": "deer_cape.png",
            "method": "authored",
            "description": "deer_cape.png"
          },
          {
            "role": "NoelTailor.omtl",
            "method": "authored",
            "description": "NoelTailor.omtl"
          }
        ],
        "description": "绒裙从颈下到屏底，白门襟、纽扣、旧披肩带白边金蝴蝶。"
      },
      "id": "deerbody"
    },
    {
      "name": "圣诞帽",
      "description": "无徽章贴额低帽，暖白落霜绒缘与额头阴影、弹性毛球。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_cap.png",
            "method": "authored",
            "description": "santa_cap.png"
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
        "description": "无徽章贴额低帽，暖白落霜绒缘与额头阴影、弹性毛球。"
      },
      "id": "hat"
    },
    {
      "name": "圆眼镜",
      "description": "鼻梁贴合金丝圆眼镜，降低反光。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_specs.png",
            "method": "authored",
            "description": "santa_specs.png"
          }
        ],
        "description": "鼻梁贴合金丝圆眼镜，降低反光。"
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
      "description": "纵向延展红绒大衣、厚毛领、贯底门襟，暗金扣。",
      "design": {
        "requirement_ids": [
          "R2"
        ],
        "sources": [
          {
            "role": "santa_torso.png",
            "method": "authored",
            "description": "santa_torso.png"
          },
          {
            "role": "NoelFallback.omtl",
            "method": "authored",
            "description": "NoelFallback.omtl"
          }
        ],
        "description": "纵向延展红绒大衣、厚毛领、贯底门襟，暗金扣。"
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
      "description": "相框±3°和软投影，不透入重复人物。",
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
        "description": "相框±3°和软投影，不透入重复人物。"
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
      "description": "从两肩和人像轮廓取动态截面，映射服装和身体；不为双人共享完整全屏掩膜，按空间匹配。",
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
        "description": "从两肩和人像轮廓取动态截面，映射服装和身体；不为双人共享完整全屏掩膜，按空间匹配。"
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
      "title": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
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
        "instructions": "双人切换不触发；单图强制缺失时呈现程序化替代，不阻断捕获；双脸灯光避让。",
        "completion_criteria": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用"
      },
      "progress": {
        "status": "implemented",
        "result": "双人自动与独立手动切换、避脸散景和素材缺失备用已经实现。",
        "remaining": "",
        "evidence_refs": [
          "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
          "evidence.e65c17e6-8b5b-4c1a-a8af-6d1f30990605",
          "evidence.4e2cbf23-9d0b-465f-8b9a-6ffd3b50ff37",
          "evidence.909cbd63-5b69-4a7d-a450-7cf7c5fee724"
        ]
      }
    },
    {
      "id": "T1",
      "title": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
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
        "instructions": "近景、双人及半身三档：冷白雾与晶粒随机混合，眉头隐、眉尾明，露出衣身贯屏底，毛边不挡相邻脸。",
        "completion_criteria": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩"
      },
      "progress": {
        "status": "implemented",
        "result": "薄雾与碎霜双层眉妆、发箍落雪、肩披及贯底女式衣身已经实现。",
        "remaining": "",
        "evidence_refs": [
          "evidence.da916a82-1a6c-42a3-9b87-217c8970bc08",
          "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
          "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
          "evidence.1682f502-0d83-4d94-9908-f77d87081919",
          "evidence.e86c1ef3-bf81-4a17-a49b-dc0c52a75836"
        ]
      }
    },
    {
      "id": "T2",
      "title": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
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
        "instructions": "保留完整下巴，帽檐无标和硬反光，帽影自然，卷须不存在，厚毛领和门襟一直到底。",
        "completion_criteria": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须"
      },
      "progress": {
        "status": "implemented",
        "result": "采用低帽檐绒帽、帽边阴影、薄霜淡鼻、细金丝镜及贯底男士大衣，去除大胡须。",
        "remaining": "",
        "evidence_refs": [
          "evidence.12ac6fe6-6871-4f23-b67f-3dc96ddf3bff",
          "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
          "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
        ]
      }
    },
    {
      "id": "T3",
      "title": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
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
        "instructions": "张掌正例、虚拟角度序列回放、起拍保护和快门，画面不出现旧服装。",
        "completion_criteria": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪"
      },
      "progress": {
        "status": "implemented",
        "result": "起拍保护、张掌与抬头门限、点击兜底及雪花爆发已保留。",
        "remaining": "",
        "evidence_refs": [
          "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
          "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
          "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
        ]
      }
    },
    {
      "id": "T4",
      "title": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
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
        "instructions": "双人冻帧对照：纸上清晰静止，纸外暗糊仍动，自动回原亮度，冷却禁止重复。",
        "completion_criteria": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s"
      },
      "progress": {
        "status": "implemented",
        "result": "单帧相片、弹性显影、相纸阴影、双通道高斯压暗及自动返回已实现。",
        "remaining": "",
        "evidence_refs": [
          "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
          "evidence.c47f857b-260a-485a-9b19-93abde1d9460"
        ]
      }
    }
  ],
  "checks": [
    {
      "title": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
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
        "双人切换不触发；单图强制缺失时呈现程序化替代，不阻断捕获；双脸灯光避让。"
      ],
      "expected": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
      "status": "passed",
      "id": "C0",
      "observation_refs": [
        "observation.velvet_0"
      ],
      "evidence_refs": [
        "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
        "evidence.e65c17e6-8b5b-4c1a-a8af-6d1f30990605",
        "evidence.4e2cbf23-9d0b-465f-8b9a-6ffd3b50ff37",
        "evidence.909cbd63-5b69-4a7d-a450-7cf7c5fee724"
      ],
      "actual": "桌面原生实录右侧从自动切鹿、圣诞再回自动；左侧保持不变，切换不触发快门。备用图仅作容错，精细程度不等同于正式 PNG；整套框、交互按钮、基础雪粒及材质依赖须保留。"
    },
    {
      "title": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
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
        "近景、双人及半身三档：冷白雾与晶粒随机混合，眉头隐、眉尾明，露出衣身贯屏底，毛边不挡相邻脸。"
      ],
      "expected": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
      "status": "passed",
      "id": "C1",
      "observation_refs": [
        "observation.velvet_1"
      ],
      "evidence_refs": [
        "evidence.da916a82-1a6c-42a3-9b87-217c8970bc08",
        "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
        "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
        "evidence.1682f502-0d83-4d94-9908-f77d87081919",
        "evidence.e86c1ef3-bf81-4a17-a49b-dc0c52a75836"
      ],
      "actual": "近景、半身和双人样片中，眉尾轻霜、蜜桃红与眼角金点可见，蝴蝶结下方有连贯的竖边及扣子，肩缘避让头发。设备输出不是每人独立的语义分割；双人交叉、长发遮挡及背光场景仍需真机试拍。"
    },
    {
      "title": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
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
        "保留完整下巴，帽檐无标和硬反光，帽影自然，卷须不存在，厚毛领和门襟一直到底。"
      ],
      "expected": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
      "status": "passed",
      "id": "C2",
      "observation_refs": [
        "observation.velvet_2"
      ],
      "evidence_refs": [
        "evidence.12ac6fe6-6871-4f23-b67f-3dc96ddf3bff",
        "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
        "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
      ],
      "actual": "原生近景和双人样片内下巴、嘴唇无遮挡，帽檐无徽章，翻领和衣襟连接自然。选做的小胡子彩蛋未启用；近距离顶部出框由镜头构图决定。"
    },
    {
      "title": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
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
        "张掌正例、虚拟角度序列回放、起拍保护和快门，画面不出现旧服装。"
      ],
      "expected": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
      "status": "passed",
      "id": "C3",
      "observation_refs": [
        "observation.velvet_3"
      ],
      "evidence_refs": [
        "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
        "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
        "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
      ],
      "actual": "桌面张掌样片和点击均能拍摄；角度回放严格超过18度并持续200ms才触发，低于8度重新解锁。没有合适的正向仰头实拍片；角度正例是逻辑测试，不能替代真机方向和触发手感。"
    },
    {
      "title": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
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
        "双人冻帧对照：纸上清晰静止，纸外暗糊仍动，自动回原亮度，冷却禁止重复。"
      ],
      "expected": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
      "status": "passed",
      "id": "C4",
      "observation_refs": [
        "observation.velvet_4"
      ],
      "evidence_refs": [
        "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
        "evidence.c47f857b-260a-485a-9b19-93abde1d9460"
      ],
      "actual": "相片内保持静止，框外仍有动画；顶部背景亮度在本组截图降低40.83%，已落在目标35%至45%之间。数据是原生桌面样片指定区域测量，不代表所有曝光环境；低端手机功耗及帧率待测。"
    }
  ],
  "knowledge_refs": [],
  "issues": [],
  "plan_id": "plan.dcdc68d1-da60-4ab3-abb9-430d7abcf8a9",
  "status": "completed",
  "created_by": {
    "agent_name": "codex"
  },
  "confirmation": {
    "final_effect": "根据我当前的实测效果，请对这个圣诞双人 AR 特效做一次全面视觉与服装重构，解决“缺少落霜、只有披肩没衣服、男生不好看、拍立得背景重影”四个问题：\n\n【1. 找回并升级“自然雪夜落霜”妆效（男女均生效，强度略作区分）】\n- 恢复第一版的眉梢落霜氛围，但彻底优化质感，严禁画成生硬不透明的白点阵列：\n  - 使用多层叠加实现真实霜感：底层沿眉毛上缘与眉尾铺一层极低透明度（15%~25%）的冷白柔焦薄雾；表层叠加大小不一、疏密自然的半透明冰晶碎霜点（Alpha 0.3~0.75，边缘羽化），眉尾略密、眉头渐隐。\n  - 女生保留鼻尖与眼下微醺蜜桃红晕 + 极细碎暖金微闪；男生改为极克制的冷天微红鼻尖 + 眉梢薄霜，干净清爽不显妆感。\n  - 在鹿角顶缘、圣诞帽檐顶部额外撒少量细碎微光雪粒，让人物与雪夜环境统一。\n\n【2. 从“短披肩”升级为“完整上半身圣诞服装”（彻底遮盖原衣物）】\n- 引入人像分割掩码（若当前环境支持 MediaPipe SelfieSegmentation / 躯干掩码则优先裁剪到人体轮廓；否则基于肩宽与颈部锚点生成自然贴合躯干的动态服装网格），让服装从肩颈完整延伸至画面最底部，严禁在胸口处截断或发黑渐变：\n  - 女生服装【双层丝绒圣诞裙装】：下层为延伸至画面底部的深酒红丝绒圣诞裙衣身（带自然竖向褶皱明暗与正面白色蓬松毛绒竖边/精致暖金圆扣）；上层叠加当前的白毛边圣诞小披肩与香槟金丝带蝴蝶结；在领口与皮肤交界处加一层柔和接触阴影，肩部两侧边缘略微羽化以尽量保留长发垂落的自然层次。\n  - 男生服装【复古圣诞红绒大衣】：延伸至画面底部的完整深红丝绒大衣，带厚实暖白毛绒翻领 + 正中贯通到底的蓬松白毛绒门襟 + 暗金色纽扣；胸腰部加自然的丝绒暗部褶皱立体感，告别扁平渐变。\n\n【3. 彻底重做男生圣诞老人造型（帅气、自然、去廉价面具感）】\n- 砍掉原本糊住整个下巴的厚重死白大胡子！改为以下高审美方案：\n  - 圣诞帽重构：去掉帽檐上奇怪的圆形徽章；帽檐向下压低并贴合额头与发际线弧度（不要像安全帽一样浮在头顶），帽檐下方叠加一层自然贴合额头的柔和阴影；帽身改为柔软向一侧自然斜垂的立体丝绒形态，末端带蓬松毛球与惯性微晃。\n  - 面部清爽化：默认**不显示遮下巴的大胡子**，露出完整下颌线，仅保留贴合鼻梁的极细复古金丝圆框眼镜（降低镜框生硬高光，增加极淡玻璃反光）+ 眉梢落霜；\n  - 俏皮胡子彩蛋（可选轻量化）：改为只在人中位置提供一个可开关的【轻薄半透明绒毛小八字卷胡】（羽化毛发边缘、不遮嘴唇和下巴），或在检测到男生微笑/张嘴时轻柔浮现，既点题又绝不毁颜值。\n\n【4. 材质升级 + 氛围与拍立得穿帮修复】\n- 消除“纯矢量塑料感”：在程序化绘制丝绒服装、毛绒领口、圣诞帽和鹿角时，叠加细微噪点布料纹理（Velvet Noise）与毛边锯齿抖动（Fluffy Fur Edge），并为毛绒边缘增加柔和体积高光与暗部投影；同时代码架构需支持“优先加载 assets/ 下的真实 PNG 贴图，无外部贴图时再回退到程序化渲染”，方便我后续直接替换高精素材。\n- 恢复背景圣诞树暖金散景：在画面背景边缘加回第一版那种朦胧虚化的圣诞树轮廓与暖金/琥珀色呼吸光斑（用遮罩避开人脸），保留暗蓝雪夜与暖金灯光的电影感冷暖撞色。\n- 修复拍立得定格重影：进入 FREEZE 拍立得定格态时，将相框后方的实时摄像头背景做轻度高斯模糊并压暗 35%~45%，同时让拍立得相框四周带柔和立体阴影，彻底避免后方人物轮廓从相框边缘露出造成重影。",
    "input_refs": [
      "Sentinel_0f9310de545c8191b15f76cace688cb1"
    ],
    "mode": "user"
  },
  "changes": [
    {
      "change_id": "change.b6483a70-4dbc-47b7-a960-0ef0a7c4ec7c",
      "before": {
        "fields": {},
        "items": [
          {
            "collection": "tasks",
            "id": "T0",
            "item": {
              "id": "T0",
              "title": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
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
                "instructions": "双人切换不触发；单图强制缺失时呈现程序化替代，不阻断捕获；双脸灯光避让。",
                "completion_criteria": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C0",
            "item": {
              "title": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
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
                "双人切换不触发；单图强制缺失时呈现程序化替代，不阻断捕获；双脸灯光避让。"
              ],
              "expected": "继承双人自动/手动路由、避脸树灯、PNG 优先程序化备用",
              "id": "C0"
            }
          },
          {
            "collection": "tasks",
            "id": "T1",
            "item": {
              "id": "T1",
              "title": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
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
                "instructions": "近景、双人及半身三档：冷白雾与晶粒随机混合，眉头隐、眉尾明，露出衣身贯屏底，毛边不挡相邻脸。",
                "completion_criteria": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C1",
            "item": {
              "title": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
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
                "近景、双人及半身三档：冷白雾与晶粒随机混合，眉头隐、眉尾明，露出衣身贯屏底，毛边不挡相邻脸。"
              ],
              "expected": "自然落霜、微醺妆、鹿角、贯底绒裙与原有披肩",
              "id": "C1"
            }
          },
          {
            "collection": "tasks",
            "id": "T2",
            "item": {
              "id": "T2",
              "title": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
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
                "instructions": "保留完整下巴，帽檐无标和硬反光，帽影自然，卷须不存在，厚毛领和门襟一直到底。",
                "completion_criteria": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C2",
            "item": {
              "title": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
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
                "保留完整下巴，帽檐无标和硬反光，帽影自然，卷须不存在，厚毛领和门襟一直到底。"
              ],
              "expected": "无徽章圣诞帽、薄霜淡鼻、金丝镜、完整衣身，移除胡须",
              "id": "C2"
            }
          },
          {
            "collection": "tasks",
            "id": "T3",
            "item": {
              "id": "T3",
              "title": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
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
                "instructions": "张掌正例、虚拟角度序列回放、起拍保护和快门，画面不出现旧服装。",
                "completion_criteria": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C3",
            "item": {
              "title": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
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
                "张掌正例、虚拟角度序列回放、起拍保护和快门，画面不出现旧服装。"
              ],
              "expected": "保留前两秒保护、掌心与抬头、点按、双层雪和金色星尘暖闪",
              "id": "C3"
            }
          },
          {
            "collection": "tasks",
            "id": "T4",
            "item": {
              "id": "T4",
              "title": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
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
                "instructions": "双人冻帧对照：纸上清晰静止，纸外暗糊仍动，自动回原亮度，冷却禁止重复。",
                "completion_criteria": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s"
              }
            }
          },
          {
            "collection": "checks",
            "id": "C4",
            "item": {
              "title": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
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
                "双人冻帧对照：纸上清晰静止，纸外暗糊仍动，自动回原亮度，冷却禁止重复。"
              ],
              "expected": "留影 0.8s 显影，后景高斯压暗约40%、拍立得阴影，3s返回冷却1.5s",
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
                "result": "双人自动与独立手动切换、避脸散景和素材缺失备用已经实现。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                  "evidence.e65c17e6-8b5b-4c1a-a8af-6d1f30990605",
                  "evidence.4e2cbf23-9d0b-465f-8b9a-6ffd3b50ff37",
                  "evidence.909cbd63-5b69-4a7d-a450-7cf7c5fee724"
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
                "observation.velvet_0"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                "evidence.e65c17e6-8b5b-4c1a-a8af-6d1f30990605",
                "evidence.4e2cbf23-9d0b-465f-8b9a-6ffd3b50ff37",
                "evidence.909cbd63-5b69-4a7d-a450-7cf7c5fee724"
              ],
              "actual": "桌面原生实录右侧从自动切鹿、圣诞再回自动；左侧保持不变，切换不触发快门。备用图仅作容错，精细程度不等同于正式 PNG；整套框、交互按钮、基础雪粒及材质依赖须保留。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T1",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "薄雾与碎霜双层眉妆、发箍落雪、肩披及贯底女式衣身已经实现。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.da916a82-1a6c-42a3-9b87-217c8970bc08",
                  "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
                  "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
                  "evidence.1682f502-0d83-4d94-9908-f77d87081919",
                  "evidence.e86c1ef3-bf81-4a17-a49b-dc0c52a75836"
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
                "observation.velvet_1"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.da916a82-1a6c-42a3-9b87-217c8970bc08",
                "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
                "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
                "evidence.1682f502-0d83-4d94-9908-f77d87081919",
                "evidence.e86c1ef3-bf81-4a17-a49b-dc0c52a75836"
              ],
              "actual": "近景、半身和双人样片中，眉尾轻霜、蜜桃红与眼角金点可见，蝴蝶结下方有连贯的竖边及扣子，肩缘避让头发。设备输出不是每人独立的语义分割；双人交叉、长发遮挡及背光场景仍需真机试拍。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T2",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "采用低帽檐绒帽、帽边阴影、薄霜淡鼻、细金丝镜及贯底男士大衣，去除大胡须。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.12ac6fe6-6871-4f23-b67f-3dc96ddf3bff",
                  "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                  "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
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
                "observation.velvet_2"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.12ac6fe6-6871-4f23-b67f-3dc96ddf3bff",
                "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
              ],
              "actual": "原生近景和双人样片内下巴、嘴唇无遮挡，帽檐无徽章，翻领和衣襟连接自然。选做的小胡子彩蛋未启用；近距离顶部出框由镜头构图决定。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T3",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "起拍保护、张掌与抬头门限、点击兜底及雪花爆发已保留。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
                  "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                  "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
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
                "observation.velvet_3"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.2a2c1d19-367e-4bcc-8c20-2278c06da5e6",
                "evidence.c47f857b-260a-485a-9b19-93abde1d9460",
                "evidence.4b1e213b-113c-4ec9-8118-3482414b059d"
              ],
              "actual": "桌面张掌样片和点击均能拍摄；角度回放严格超过18度并持续200ms才触发，低于8度重新解锁。没有合适的正向仰头实拍片；角度正例是逻辑测试，不能替代真机方向和触发手感。"
            }
          },
          {
            "op": "update",
            "collection": "tasks",
            "id": "T4",
            "patch": {
              "progress": {
                "status": "implemented",
                "result": "单帧相片、弹性显影、相纸阴影、双通道高斯压暗及自动返回已实现。",
                "remaining": "",
                "evidence_refs": [
                  "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
                  "evidence.c47f857b-260a-485a-9b19-93abde1d9460"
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
                "observation.velvet_4"
              ],
              "status": "passed",
              "evidence_refs": [
                "evidence.4b1e213b-113c-4ec9-8118-3482414b059d",
                "evidence.c47f857b-260a-485a-9b19-93abde1d9460"
              ],
              "actual": "相片内保持静止，框外仍有动画；顶部背景亮度在本组截图降低40.83%，已落在目标35%至45%之间。数据是原生桌面样片指定区域测量，不代表所有曝光环境；低端手机功耗及帧率待测。"
            }
          }
        ]
      },
      "reason": "仅回填已批准雪绒设计的桌面验证结果、已实现任务与实测边界，不改变用户要求。",
      "input_refs": [
        "Sentinel_0f9310de545c8191b15f76cace688cb1"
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
