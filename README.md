# 万象清算 Galgame

这是《万象清算：重生后我让天命退位》的本地 Galgame / Visual Novel 改编工程。

## 运行

双击 `run.bat`。它会先验证数据和图片资源，再启动本地服务器并自动打开浏览器。也可以在 PowerShell 中运行：

```powershell
python .\tools\serve.py --open
```

```text
http://localhost:8787
```

如果 8787 被占用，启动器会自动切到后续可用端口，并把实际地址写入 `.last_server.json`。

不要直接双击 `index.html`，浏览器会阻止读取 `data/script.json`。

## 公网分享

双击 `share_public.bat` 可以创建一个 Cloudflare Quick Tunnel 公网地址；也可以运行 `tools\share_public.ps1`。地址会写入：

```text
.public_tunnel.json
```

注意：

- 这是免账号临时公网地址，不保证长期固定。
- 电脑睡眠、关机、关闭 Python 服务或关闭 `cloudflared.exe` 后，公网地址会失效。
- 如果失效，重新双击 `share_public.bat` 获取新的地址。

## 还原策略

- 游戏文本来自 `..\rebirth_system_xuanhuan_1m\exports\novel_full.txt`。
- `tools/build_script.py` 会把原文按章节和段落转换为 `data/manifest.json` 和 `data/chapters/*.json`；`data/script.json` 保留为完整备份。
- 显示内容保留原文段落；背景、角色、说话人只作为附加元数据。
- 物理场景按章节基线与明确移动语句持续保留；人物提及、回忆和地点传闻不会再触发换景。
- 系统界面使用独立 `overlay` 元数据叠加在当前场景上，提示结束后无需重新切回物理背景。
- 说话人只在行内署名、前后动作或明确身份能够支持时归属；证据不足的对白保留匿名，不强行判给主角。
- `data/manifest.json` 中记录了源文件 SHA-256，可用于确认脚本来自同一份原文。
- 首页只加载轻量目录，正文按章节懒加载，适合公网隧道分享。

## 已接入资源

当前已接入 25 张背景和 8 张透明角色立绘，资源格式为 WEBP（验证器同时兼容 PNG）。

- `assets/backgrounds/key_art.webp`：标题和命运清算封面。
- `assets/backgrounds/sacrifice_hall.webp`：第一章祭坛/鼎炉开场。
- `assets/backgrounds/rebirth_room.webp`：重生雨夜房间。
- `assets/backgrounds/qinglan_city_night.webp`：青岚城雨夜街道。
- `assets/backgrounds/lu_family_hall.webp`：陆家族堂/族老审判。
- `assets/backgrounds/lin_family_hall.webp`：林家退婚厅。
- `assets/backgrounds/clan_stage.webp`：陆家大比演武场。
- `assets/backgrounds/qinglan_zong_gate.webp`：青岚宗山门/考核。
- `assets/backgrounds/law_enforcement_hall.webp`：青岚宗执法殿。
- `assets/backgrounds/sect_trial_realm.webp`：宗门秘境/试炼。
- `assets/backgrounds/pill_pavilion.webp`：丹阁/炼丹危机。
- `assets/backgrounds/royal_court.webp`：大乾王朝朝堂。
- `assets/backgrounds/sacred_judgement_hall.webp`：圣地审判厅。
- `assets/backgrounds/tianjiao_banquet.webp`：九州天骄宴。
- `assets/backgrounds/ancient_world_gate.webp`：古界之门。
- `assets/backgrounds/ancient_battlefield.webp`：古战场/禁区。
- `assets/backgrounds/burial_emperor_plain.webp`：葬帝原。
- `assets/backgrounds/outer_heaven_battlefield.webp`：天外战场。
- `assets/backgrounds/return_zero_gate.webp`：归零之门。
- `assets/backgrounds/system_interface.webp`：系统通用界面。
- `assets/backgrounds/system_mission_panel.webp`：任务/奖励界面。
- `assets/backgrounds/causality_debt_ledger.webp`：因果债册。
- `assets/backgrounds/shock_value_surge.webp`：震惊值/显圣值涌动。
- `assets/backgrounds/reverse_causality_space.webp`：逆转因果空间。
- `assets/characters/lu_chenyuan.webp`：陆沉渊透明立绘。
- `assets/characters/lin_qingxue.webp`：林清雪透明立绘。
- `assets/characters/qin_wuque.webp`：秦无缺透明立绘。
- `assets/characters/yunheng_zhenren.webp`：云衡真人透明立绘。
- `assets/characters/xiaozhu.webp`：小竹透明立绘。
- `assets/characters/shen_qingluan.webp`：沈清鸾透明立绘。
- `assets/characters/lu_chuan.webp`：陆川透明立绘。
- `assets/characters/lu_chengyuan.webp`：陆承远透明立绘。

## 本轮演出优化

- 场景采用双层背景交叉切换，并增加轻量场景闪白与镜头感过渡。
- 物理场景与系统显影分层：430 章共 177 次物理换景、0 个单段物理场景；2,334 段系统画面以半透明叠层呈现，不再制造整屏背景闪烁。
- 按场景自动生成克制的雨、灰烬、尘埃或因果粒子氛围；可在阅读设置中关闭动效。
- 浏览器会离线合成祭火余烬、雨夜檐声、荒原风声、幽殿回声和因果低鸣五类环境声景；物理场景与系统显影采用独立声层并平滑交叉淡入淡出，不加载外部音频文件。
- 环境声默认保持低音量，支持设置面板调节、顶栏或 `M` 键快速静音，音量和静音状态随新旧存档兼容恢复。
- 阅读设置支持文字大小、四档文字显现速度、自动播放速度、自然分页和减弱动效，设置随存档恢复。
- 全书 2,818 个超过 80 字的长段落可按自然标点分页；上一页/下一页不会提前切换剧情段落，也可关闭分页恢复滚动阅读。
- 正文按标点节奏逐字显现；点击、Space 或“下一页”会先补全当前页，再次操作才推进剧情。
- 自动播放会等待文字显现完成，再按当前页长度计算停留时间，长段落逐页播放；减弱动效模式会直接显示全文。
- 新增“只跳已读”：点击“跳读”或按 `K` 只会快进已完成段落，并在首个未读段自动停止，不会越过新剧情。
- 章节目录支持关键词搜索，并为 430 章显示“未读 / 当前段数 / 已读完”状态与细进度条。
- 已读进度独立持久化；分页模式只有当前段最后一页完整显示后才计入，重载或读取存档不会倒退。
- 存档升级为 v5，记录段落页码与字符偏移，兼容旧 v1/v2/v3/v4 自动存档，并保留 3 个手动剧情节点槽。
- 说话人识别改为高置信上下文推断；第一章关键对白设有回归检查，匿名对白在界面显示为“？？？”。
- 立绘按最近剧情窗口持续保留，当前说话人高亮、同场人物压暗，减少逐段闪现和消失。
- 剧情回看扩展为本章最近 80 段，点击任一段可直接回到对应位置。
- 移动端顶栏默认只保留“目录 / 菜单”，回看、设置、存档和全屏按需展开。
- 视觉小说界面 2.0：标题页加入开局钩子、作品统计和命运印记；正文加入场景标签、段落编号、章节进度条、点击翻页和古风对话框。
- 修复减弱动效设置下标题层收起的可见性时序，避免进入正文后底层 HUD 或对话框残留。

这些能力对应 LetsGal Studio 的场景、角色、镜头演出、个性化和时间轴调试思路。当前仓库仍是自研 HTML/JavaScript 数据格式，LetsGal Studio 没有公开的“一键导入本项目”转换器，因此没有强行改成不可验证的伪原生工程。

## 运行时架构

- `app.js` 只负责剧情流程、界面事件和各模块编排，不再同时承担存储、分页、声景与舞台渲染。
- `js/config.js`、`js/storage.js`、`js/text-core.js`、`js/audio.js`、`js/stage.js` 分别收口配置、兼容存档、正文规则、程序化声景和场景/立绘生命周期。
- 保持原生 HTML/CSS/JavaScript 和零构建依赖，双击脚本即可运行；模块按固定顺序同步加载，仍兼容 GitHub Pages 静态托管。
- 诊断接口仅在本机地址开放写操作；公网版本只能读取运行快照，避免调试能力污染正式游玩状态。

## 重新生成脚本

```powershell
python .\tools\build_script.py
```

## 验证

```powershell
node .\tools\core_smoke.cjs
python .\tools\validate_game.py
```

如果小说源文件不在仓库旁边，可通过环境变量指定源文件，再执行严格的原文 SHA-256 和逐段还原校验：

```powershell
$env:WANXIANG_NOVEL_SOURCE = "D:\path\to\novel_full.txt"
python .\tools\validate_game.py
```

未提供源文件时，验证器仍会检查 430 章、25,330 段脚本和全部 PNG/WEBP 资源，但会明确标记为 packaged-only 验证。

浏览器验收脚本（需要本机 Playwright Python 环境和 Edge）：

```powershell
python .\tools\browser_smoke.py
```

验证内容包括：

- 原文 SHA-256 对齐。
- `data/script.json` 的章节、段落、正文和演出元数据逐段等于当前构建结果。
- 第一章关键对白的说话人回归检查。
- 第一、二章及关键转场的物理场景/系统叠层回归检查，并限制全书物理换景噪声。
- 背景和立绘 PNG/WEBP 存在且分辨率达标。
- 角色立绘带透明通道。
- 配置归一化、自然分页、文字节奏、自动播放延迟及 v1-v5 存档兼容的纯逻辑回归检查。
- 桌面端逐字显现/点击补全、只跳已读并在未读段刹停、自然分页完整性、页级存档恢复、章节已读进度与重载持久化、物理场景连续性、系统叠层、声景切换/音量/静音恢复、说话人/立绘连续性、章节搜索、设置持久化、三槽存档与可跳转回看。
- 移动端点按补全、声景启动、章节进度目录、折叠菜单、水平溢出、对话框尺寸和双立绘上限。

## 当前限制

- 当前声景为浏览器程序化环境音，尚未接入配音、角色语音和主题音乐。
- 已完成开局、家族、退婚、宗门、丹阁、王朝、圣地、古界、天外战场、系统界面等关键图片资源；更多角色和场景提示词在 `data/asset_prompts.json`。
- 这是长篇原文播放型 Galgame，当前没有分支选项，以保证剧情不偏离原作。
