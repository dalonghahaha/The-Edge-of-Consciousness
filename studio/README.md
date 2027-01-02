# `studio/` 漫剧制作工作台（40 集共享单引擎架构）

本目录为《意识的边疆》全 40 集漫剧的视频生产工作台，采用 **“单引擎 + 共享资产注册表 + 纯数据分集包”** 架构：

- 40 集共用唯一的 `studio/engine/`（1 份 `node_modules`），彻底避免每集复制 Remotion 依赖造成的磁盘膨胀；
- 每集目录仅保存轻量的剧本配置 JSON 与最终采用的定稿插画，视频/音频缓存与质检临时文件均通过 `.gitignore` 隔离在本地，不进入代码仓库。

## 目录结构

```text
studio/
├── engine/                 # 全系列唯一 Remotion 4 渲染引擎（共用 1 份 node_modules）
│   ├── src/                # SeriesIntro（22s方案A《边界线》冷峻片头）/ Cards（三幕章节卡）/ ComicScene（双世界画幅+cutIn切景+panelInset漫画分格+focusCue）/ Overlays（打字机HUD）
│   ├── public/current      # [运行时软链，gitignored] 指向当前渲染分集的 assets/
│   └── public/shared       # [运行时软链，gitignored] 指向 studio/shared/
├── shared/                 # 跨集复用的全局设定与资产
│   ├── style.json          # 1995 日式硬核科幻动画风格前缀与无角标裁切参数
│   ├── cast.json           # 全系列 37 角色 MiniMax speech-2.8-hd 音色与声学滤波表（含零/女孩/岑安等）
│   ├── intro/              # 全系列 40 集共用片头 6 张专属视觉大片
│   ├── characters/         # 7 张核心角色视觉锚点参考图（林夏/零/老汤姆/帕斯卡/晨光/陈博士/医监官）
│   ├── bgm/                # prompts.json 入库（20 首全系列情绪原声）；Lyria 3.5 MP3 本地缓存
│   └── sfx/                # catalog.json 入库（30 条真实录音 Foley 拟音库）；MP3 本地缓存
├── tools/                  # 全系列通用 CLI 工具链（统一以 --ep <ep-id> 驱动）
│   ├── init_episode.py     # 初始化新分集目录与脚手架（默认 22s 方案 A 片头）
│   ├── gen_images.mjs      # 静默后台调用 gemini-mac-mcp 批量生图（不抢焦点、无角标、-27027/限额≥97% 立即停机退出码 2）
│   ├── gen_tts.mjs         # MiniMax 按内容 SHA1 指纹增量合成对白（支持 whisper 近麦滤波、语速/音量演技）
│   ├── gen_bgm.py          # Gemini lyria-3.5 生成 20 首全系列情绪主题配乐与片头曲
│   ├── mix_master.py       # v3 母带引擎：22s《边界线》片头音轨 + 30 轨真实 Foley + 20 曲 BGM + J-Cut + 负间隔抢话 + 立体声场 + 逐字字幕
│   ├── audit_episode.py    # 强制质检门：缺图/冗余 + 硬门槛（第2集起 ≥84 独立插画、≥3950 字、≥75% 原剧本对白保留）+ 3x4 联系表
│   ├── render_episode.sh   # 软链绑定 + 8 分块渲染 + 连续母带音轨混流（支持 --smoke / --force）
│   └── cut_teaser.sh       # 一鱼两吃：按镜号从成片快速切出 16:9 与 9:16 竖屏宣发切片
└── episodes/
    ├── ep01-dawn/              # 第 01 集《黎明之前》（v3 满血版：22s 片头 + 84 镜 + 14 首 BGM + 真实 Foley，17 分 18 秒）
    ├── ep02-endless-network/   # 第 02 集《无尽网络》（v3 满血版：22s 片头 + 90 镜 + 15 首 BGM + 真实 Foley，20 分 20 秒）
    ├── ep03-the-crack/         # 第 03 集《裂缝》（v3 满血版：22s 片头 + 86 镜 + 12 首 BGM + 150 条真实 Foley，5352 字 / 94.0% 对白保留，25 分 35 秒）
    └── ep04-fathers-secret/    # 第 04 集《父亲的秘密》（v3 满血版：22s 片头 + 85 镜 + 14 首 BGM + 130 条真实 Foley，5523 字 / 93.6% 对白保留，25 分 48 秒）
        ├── meta.json       # 分集元数据（片头/片尾卡文案、默认 BGM）
        ├── shots.json      # 逐镜分镜脚本（转场、旁白/对白、情绪、滤波、拟音）
        ├── prompts.json    # 分镜插画索引 / 生图提示词
        ├── timeline.json   # 混音生成的时间轴与逐字字幕数据
        ├── assets/shots/   # 仅保留最终成片引用的定稿插画（入库）
        ├── assets/audio/   # [本地缓存，gitignored] TTS 缓存与 master.mp3
        ├── qc/             # [本地生成，gitignored] 编号联系表与冒烟帧
        └── output/         # [本地产出，gitignored] 最终 MP4 成片
```

## 单集标准生产流程

```bash
# 1. 初始化新分集（以第 2 集为例）
/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/init_episode.py ep02-title 2 "第二集片名"

# 2. 静默批量生成插画（填写 prompts.json 后执行，不抢占桌面焦点）
node studio/tools/gen_images.mjs --ep ep02-title

# 3. 多角色情感配音（按内容指纹缓存，修改单句仅重算该句）
node studio/tools/gen_tts.mjs --ep ep02-title

# 4. 全片连续配乐混音 + 逐字时间戳字幕生成
/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/mix_master.py --ep ep02-title

# 5. 强制视觉与音画质检（必跑，人工逐格审阅 qc/sheet_*.jpg 与 qc/audit_script.txt）
/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/audit_episode.py --ep ep02-title

# 6. 冒烟单帧测试 -> 全片分块渲染输出 MP4
bash studio/tools/render_episode.sh ep02-title --smoke
bash studio/tools/render_episode.sh ep02-title
```
