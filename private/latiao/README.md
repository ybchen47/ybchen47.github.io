# 《致辣条：穿过世界的每一扇窗》

> 送给女朋友“辣条”的 2 分 54 秒（120 BPM · 87 小节 · 1920×1080 @ 30fps）程序化手绘、水彩与宣纸水墨纪念动画短片与 1080p 高清视频生成系统。

---

## 绘本精修版

角色沿用约 5 头身的绘本比例。18 幕顺序、87 小节和原版音轨保持不变。成片为项目文件夹旁的 `致辣条-绘本精修版-1080p.mp4`，直接复用原片 AAC 音轨。网页放映室实时合成配乐和拟音，最终听感请以 MP4 为准。

打开 `index.html` 后，点击「沉浸放映」可收起控制栏。点击画面播放或暂停，按 Esc 退出沉浸模式。播放器按音频时钟定位画面，支持跳转章节、分幕和逐帧检查。

- 日期由 `src/main/director.js` 在全帧合成后绘制。八广车站翻页时切换到 2025.08。
- `src/rig/pose.js` 控制步态、坐姿、自拍和低头看手机。`src/rig/couple.js` 绘制面部、衣褶和手部细节，`src/rig/sunset.js` 单独绘制日落时的侧脸及交握手臂。
- `src/kit/illustration.js` 提供云层、枝叶和木纹等绘制工具。`src/main/cuts.js` 处理车窗、月洞门和巴士遮罩转场、随节拍变化的光照与纸纹。
- 第 13 幕把雨限制在窗格内。第 16 幕保留台阶相遇的短暂双重曝光，进入室内后只绘制一对人物。
- 结尾叙事在 156.70 秒结束，祝福从 157.00 秒起淡入。30 fps 测试中，末行与标题之间有 11 帧没有绘制这两组文字，包含淡入淡出时透明度低于绘制阈值的帧。

本机项目包含 Apple Silicon 环境与依赖。精简源码压缩包保留预构建网页和字体，重新编译前请用 Node.js 20 以上版本执行 `npm ci`。如需指定浏览器，可通过 `CHROME_PATH` 指向本地浏览器。请在项目根目录运行以下命令。

```bash
node tools/review.js
node tools/verify-revision.js
node tools/lint-copy.js
# 以原片 AAC 音轨重新导出，目标必须是新路径
node tools/export-revision.js "/原片所在目录/原版.mp4" "out/revision.mp4"
```

查看 `out/review/修订检查.jpg`。前四行按指定的 16 个时间点排列，后六行补查日期、转场和结尾。导出脚本以 0.98 质量 JPEG 传帧并编码为 H.264。下方原有分幕工具继续支持 PNG 传帧和独立混音。

## 一、核心技术与项目结构

- **预览与导出**：
  1. **浏览器交互放映室**（`index.html`）：底部带播放/暂停、进度条、小节/秒数码表、8 大章节快捷跳转胶囊、18 幕直达菜单，并支持**直接拖入本地 `princess_destiny.mp3` / `.wav` 实时混音试听**；
  2. **角色定妆与四季着装设定表**（`character-sheet.html`）：基于 `svg.html` 精细绘本风适配的 180cm/175cm 身高标尺、四季着装与逆光剪影预览；
  3. **1080p 高清成片 MP4**（`out/致辣条-穿过世界的每一扇窗-1080p.mp4`）：按 8 大章节分批重启无头浏览器进程逐帧渲染，FFmpeg 无损拼接并混入 48 kHz AAC 256k 立体声音轨。
- **核心目录**：
  - `src/data/subtitles.js` — **全片唯一文案配置中心**（18 幕实现 0 硬编码，支持零代码改字与年龄切换）
  - `src/beat/config.js` — 音频节拍速度（`bpm`）、外挂音频裁剪起点（`audioStartOffset`）与智能闪避/低通滤波区间（`atmosphereZones`）
  - `src/rig/` — 双人参数化骨骼绑定、四季着装与跨画风（插画/水彩/落日厚涂/蓝调逆光剪影/琥珀残影）渲染器
  - `src/kit/` — 离屏 LRU 缓存管理器、单例 Metal WebGL2 `p5.brush` 水彩/水墨工坊、GLSL 宣纸着色器、粒子与建筑地标造型库
  - `src/scenes/` — 18 个独立场景模块（`scene00_invite.js` ～ `scene17_sydney.js`），每幕严格分离静态离屏预烘焙 `initScene()` 与纯函数逐帧绘制 `renderAt()`
  - `audio/` — 双模式同源 Web Audio 引擎（`voices.js` 原声乐器与音乐厅混响、`score.js` 87 小节梦幻总谱、`foley.js` 地域环境拟音、`engine.js` 双模式总线）
  - `assets/audio/` — 外挂《Princess Destiny》音频放置目录
  - `assets/fonts/` — 本地打包中/日/等宽字体（Noto Serif SC / JP、JetBrains Mono，杜绝无头渲染缺字）
  - `briefs/` — 全部 18 幕独立美术分镜简报
  - `tools/` — 打包、零硬编码校验、接触表质检、按单幕/章节分段渲染、离线 48kHz 音频导出与 FFmpeg 无损拼接脚本

---

## 二、快速预览体验

### 方式 1：直接用浏览器打开（零服务依赖）
直接双击打开或拖入浏览器：
- 全片放映室：`index.html`（空格播放/暂停、左右方向键跳 1 小节、`,` / `.` 逐帧微调、`M` 静音；可将 `princess_destiny.mp3` 直接拖进窗口试听）
- 角色定妆台：`character-sheet.html`

### 方式 2：启动本地热更新预览服务
本机完整版可使用 `.toolchain/` 下的便携 Node，精简源码包请先安装依赖并跳过下方的 PATH 命令：

```bash
# 将项目内置 Node 加入当前终端 PATH（一次性生效）
export PATH="$PWD/.toolchain/node-v22.14.0-darwin-arm64/bin:$PATH"

# 启动本地热更新服务（默认端口 5178）
npm run dev
```
访问 `http://127.0.0.1:5178/index.html` 或 `http://127.0.0.1:5178/character-sheet.html`。

---

## 三、零代码修改文案、年龄与专属情话

打开 `src/data/subtitles.js`，按中文注释修改保存后执行 `node tools/build.js` 并刷新网页，或使用热更新服务：

1. **开启具体年龄生日祝福**：
   ```js
   export const couple = {
     girlfriendName: '辣条',
     boyfriendName: '十五',
     age: 25, // 保持 null 显示“祝辣条生日快乐”；填入数字如 25 自动切换为“祝辣条 25 岁生日快乐”
   };
   ```
2. **自定义开场手机聊天对话**：修改 `openingChat.messages` 里的每条 `text` 与 `time`。
3. **在终幕追加专属情话**：在 `captions.extraLoveNote` 中填入一句话（如 `'从东京到蛇口，谢谢你照亮了我的每一扇窗。'`），留空 `''` 时不占用排版空间。
4. **验证全片 0 硬编码**：
   ```bash
   npm run lint:copy
   ```

---

## 四、替换外挂《Princess Destiny》原声配乐（模式 A）

1. 将准备好的音频文件放入 `assets/audio/` 并命名为：
   - `assets/audio/princess_destiny.mp3` 或 `assets/audio/princess_destiny.wav`
2. 如需跳过原曲前奏空白或微调节拍，编辑 `src/beat/config.js`：
   ```js
   export const beatConfig = {
     bpm: 120,
     audioStartOffset: 0.0, // 例如改为 2.5 表示从原曲 2.5 秒处对齐第 0 帧
     masterVolume: 0.88,
     // atmosphereZones 会自动在雨雾西湖、苏州台风与蛇口大阶梯执行平滑闪避与低通滤波
   };
   ```
3. 重新生成离线 48kHz 混音母带（自动保留全部地域环境音效如新干线、烟花、西湖雨、台风、穿窗海浪与悉尼倒带钟声）并秒级重新封装成片：
   ```bash
   npm run render:audio
   npm run stitch
   ```
> 未放置外挂音频文件时，系统自动启用 **模式 B（内置 87 小节《Princess Destiny》灵感梦幻管弦乐 + 地域环境拟音 + 望海翼《祝你生日快乐》慢板变奏）**。

---

## 五、单幕秒级重渲与全片无损导出命令速查

每次只改了某一幕文案或细节时，**无需重渲全片 5,220 帧**，只需重渲对应 6～22 秒单幕再秒级无损拼接：

```bash
export PATH="$PWD/.toolchain/node-v22.14.0-darwin-arm64/bin:$PATH"

# 1. 仅重渲单个场景（例如改了开场聊天第 0 幕，或终幕生日祝福第 16 幕）
npm run render -- --scene 0
npm run render -- --scene 16

# 2. 同时重渲多幕或按章节重渲（章节 1~8）
npm run render -- --scene 0,16
npm run render -- --chapter 7

# 3. 全片 8 章分批重启浏览器进程重渲全部 18 幕（防 Chromium 内存累积）
npm run render -- --all

# 4. 导出 48kHz 立体声双模式母带音轨 -> build/audio/master.wav
npm run render:audio

# 5. 秒级 FFmpeg 无损拼接 18 幕并混入音轨 -> out/致辣条-穿过世界的每一扇窗-1080p.mp4
npm run stitch

# 6. 质检辅助：生成角色定妆图、18 幕总览接触表与分批 15 帧接触表
npm run contact-sheet
node tools/stage3-batch-sheet.js --batch 1
node tools/stage3-batch-sheet.js --batch 2
node tools/stage3-batch-sheet.js --batch 3
```

---

## 六、开源许可与版权边界

- 全部第三方库与本地打包字体许可明细见 `THIRD_PARTY_NOTICES.md`。
- 全片原创艺术化绘制所有聊天界面、主题乐园、车站、建筑地标与人物，严格不含任何真实商业软件 Logo、品牌商标或受版权保护的动漫/影视角色。
