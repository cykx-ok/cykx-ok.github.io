# 菜鱼菜鱼菜 · cycyc

**一个写给自己看的个人站：技术笔记、生活碎片、几个实验室小玩意。**
纯静态、零框架、零构建——写完点一下同步，30 秒后线上就是新的。

[![site](https://img.shields.io/badge/site-cykx--ok.github.io-5b5bd6)](https://cykx-ok.github.io/)
[![pages](https://img.shields.io/github/deployments/cykx-ok/cykx-ok.github.io/github-pages?label=Pages&color=5b5bd6)](https://github.com/cykx-ok/cykx-ok.github.io/deployments)
[![commit](https://img.shields.io/github/last-commit/cykx-ok/cykx-ok.github.io?label=last%20commit&color=5b5bd6)](https://github.com/cykx-ok/cykx-ok.github.io/commits/main)
[![first-screen](https://img.shields.io/badge/first%20screen-61%20KB%20gzip-3fbf7f)](#%E5%AE%9E%E6%B5%8B%E6%95%B0%E5%AD%97)
[![vanilla](https://img.shields.io/badge/vanilla%20JS-no%20build-3fbf7f)](#%E5%87%A0%E4%B8%AA%E7%BA%A6%E5%AE%9A)

![首页：技术笔记列表、标签筛选、深色模式](screenshots/01-home.jpg)

站点在线：**<https://cykx-ok.github.io/>** · 托管在 GitHub Pages（`main` 分支根目录，推上去就发布）

## English

A personal blog for technical notes, daily fragments and a few browser toys. Plain HTML/CSS/JS — no framework, no bundler, no build step to deploy.

- **Content lives in the repo** — `content/site.json` is the single source of truth; visitors always read that file, so a cleared cache or a new laptop changes nothing.
- **Write in the browser** — a block editor with a `/` slash menu, drag-to-reorder blocks, per-block autosave and Markdown paste; publishing commits `content/site.json` straight to GitHub via the Contents API.
- **Fast first screen** — 61 KB gzipped for the whole first view. Highlight/mermaid/KaTeX and the 61 KB lab module are only fetched when actually needed.
- **Dark mode, command palette (⌘K), full-text search, table of contents, reading progress, series, tags, check-ins** — all hand-written, no dependencies at runtime.
- **One-file export** — "导出公开版" inlines every local CSS/JS back into a single HTML file you can double-click or hand to someone.

Live: <https://cykx-ok.github.io/> · Content: [`content/site.json`](content/site.json) · Writing guide: [内容怎么改](#%E5%86%85%E5%AE%B9%E6%80%8E%E4%B9%88%E6%94%B9)

## 三个最要命的问题

这个站最早是一个 `index.html` 从头写到尾：**4470 行、245 KB**。能跑，但每改一处都得靠搜索；后来文章又只存在浏览器里，换台电脑就空站。这一轮把三件事拆开处理了。

### 一、单文件 4470 行：改一处样式要在 245 KB 里翻

拆之前，样式、脚本、页面结构、8 个页面的模板全挤在一个文件里；`nav` 的样式在三个地方各定义一次，谁生效看运气。

现在按职责切成 **1 个骨架 + 7 个 CSS + 18 个 JS**，加载顺序就是文件编号顺序：

| | 之前 | 现在 |
|---|---|---|
| 页面骨架 | 4470 行 | 426 行 / 22 KB（只有结构，没有样式和脚本） |
| 样式 | 混在 HTML 里 | 7 个文件 / 80 KB，按 变量 → 组件 → 布局 → 内容 → 实验室 → 编辑器 → 弹层 分层 |
| 脚本 | 混在 HTML 里，中间还有 96 行兼容补丁 | 18 个文件 / 209 KB，`00-boot` 打底、`01`–`16` 按职责编号 |
| 第三方库 | `<head>` 里 4 个 CDN `<script>` | 全部移出首屏，`ensureLib()` 按需加载 + 多源兜底 |

拆分不是手工剪切，是按行区间切完再把 20 个片段拼回去，**与原文件逐字节比对一致**；18 个 JS 各自过 `node --check`；无头 Chrome 抓改前 / 改后的 DOM 文本，166 行零差异，移动端截图逐字节相同，26 项交互断言数值全等。所以拆完那一版，行为上等于没改。

### 二、文章住在浏览器里：清个缓存，站就空了

原来的数据只在 `localStorage`：写文章是本机的事，读者看到的其实是「你浏览器里的那篇」，别人打开是另一份。换电脑、清缓存、换浏览器，全丢。

现在 `content/site.json` 是唯一内容源：

- **访客**永远读仓库里的 `site.json`，不写 localStorage，也看不到写作 / 同步按钮。
- **博主**登录后，本机改动变成「工作副本」，点同步按钮 → GitHub Contents API 提交 → Pages 重建，30 秒后所有人看到同一份。
- 第一次登录会自动接管浏览器里残留的旧版整站数据（`devblog_v12`），不用手工搬。
- 不想配 Token 也行：点「下载 JSON」，把 `site.json` 覆盖进仓库再提交，效果一样。

图片同理：编辑器里贴的图是 base64，同步时自动落盘到 `assets/uploads/` 并把正文换成相对路径——JSON 不会越写越肥。

### 三、首屏背了 4 个 CDN 库和一个 61 KB 的实验室

以前 `<head>` 里挂着图标库、数学公式、流程图和拖拽排序四个 CDN 脚本，页面一打开就先等它们；实验室那 51 KB（格式化后 61 KB）的小游戏代码也一起下载，哪怕你只想看一篇文章。

现在首屏只加载自己的 24 个文件：

- 图标 / KaTeX / mermaid 走 `ensureLib()`，真的用到公式或流程图时才拉，每个库配了多个源，前一个失败自动换下一个；
- 实验室脚本改成第一次点进「实验室」才注入 `<script>`；
- 拖拽排序那个库全站没人用，直接删了。

首屏 **61 KB gzip**（含 HTML、全部 CSS、除实验室外的全部 JS）。手机上打开不再有「白屏等库」的那两秒。

## 内容怎么改

### 在浏览器里写（日常用这个）

1. 打开站点 → 右上角登录（密码在 `js/02-core.js` 的 `OWNER_PASSWORD`）
2. 写作 → 发布：改动先落在本机，成为「工作副本」，随时可预览
3. 右上角 **同步** → `提交到 GitHub`：写进 `content/site.json`，约 30 秒后线上生效

第一次同步要填一个 GitHub Token（fine-grained，只给本仓库 `Contents: Read and write`），只存你自己的浏览器里。想撤回就点「丢弃本地副本」，回到仓库内容。

### 用 Markdown 写

```bash
node tools/md-to-blocks.mjs posts/hello.md             # 先看转换结果
node tools/md-to-blocks.mjs posts/hello.md --append    # 直接写进 content/site.json
```

front matter 支持 `title / date / tags / series / color / draft / pinned`。

### 把历史文章搬进来

浏览器「关于 → 导出数据」拿到 `devblog-YYYY-MM-DD.json`，然后：

```bash
node tools/import-backup.mjs ~/Downloads/devblog-2026-12-10.json          # 覆盖
node tools/import-backup.mjs ~/Downloads/devblog-2026-12-10.json --merge  # 合并
node tools/build.mjs
```

## 界面

首页：按标签筛选，卡片左侧色条来自每篇文章的主色，右侧是阅读时长。

![首页](screenshots/01-home.jpg)

深色模式：记住上次选择，`D` 一键切换，切换有过渡动画。

![深色模式](screenshots/02-dark.jpg)

文章页：目录跟随滚动高亮，支持沉浸阅读（`F`）、阅读进度、上一篇 / 下一篇。

![文章页](screenshots/03-post.jpg)

代码块：行号、语言标签、一键复制、JS 可原地运行；高亮是自己写的词法扫描，不引第三方高亮库。

![代码块](screenshots/04-code.jpg)

实验室：12 个小玩意（生成艺术 + 轻量小游戏），全部 Canvas 手写，代码在第一次进入时才下载。

![实验室](screenshots/05-lab.jpg)

命令面板：`⌘K` 唤起，搜文章 / 跳页面 / 切主题 / 导出，键盘全流程可用。

![命令面板](screenshots/06-command.jpg)

手机上：导航折成两行（6 个入口 3×2 网格），正文单列，标签自动换行。

| 移动端 · 浅色 | 移动端 · 深色 |
|---|---|
| ![移动端浅色](screenshots/07-mobile.jpg) | ![移动端深色](screenshots/08-mobile-dark.jpg) |

> 截图里的 4 篇文章、4 条打卡都是示例内容，正文用来说明排版，不是真实经历。

## 功能

| 功能 | 说明 |
|---|---|
| 块编辑器 | 标题 / 段落 / 引用 / 列表 / 代码 / 表格 / 图片 / 公式 / 流程图 / 分割线，`/` 唤起菜单，拖拽排序 |
| 同步到仓库 | GitHub Contents API 提交 `content/site.json`，dataURL 图片自动转存 `assets/uploads/` |
| 全文搜索 | 标题、正文、标签一起搜，`⌘K` 面板里按分组给出结果 |
| 深色模式 | 全站变量化配色，手动切换 + 记住选择，刷新后不闪白 |
| 阅读体验 | 目录滚动高亮、阅读进度条、沉浸模式、代码复制 / 运行、图片灯箱 |
| 系列与标签 | 文章归入系列按序阅读；标签页按主题聚合 |
| 生活打卡 | 短记录 + 心情 + 图片 + 点赞 + 评论区（Giscus） |
| 导出公开版 | 把本地 CSS / JS 重新内联，导出一个双击即开的单 HTML |
| 导入 / 备份 | 站内导出 JSON，`tools/import-backup.mjs` 导回仓库 |

## 目录结构

```
index.html            页面骨架：导航、9 个页面、弹窗；不含样式和脚本
css/                  样式，加载顺序即原单文件的先后顺序
  01-base.css         设计变量、深色主题、重置、排版
  02-components.css   tooltip、toast、更新条、回到顶部、右键轮盘
  03-layout.css       导航、容器、列表卡片、文章页、目录
  04-content.css      正文 Markdown、代码块、生活页、分类页
  05-lab.css          实验室与画布
  06-editor.css       系列管理、块编辑器
  07-overlays.css     命令面板、灯箱、弹窗、响应式
js/                   经典脚本 + defer，按编号顺序执行
  00-boot.js          localStorage 适配层（不可用时降级内存）
  00-libs.js          第三方库按需加载（多源兜底）
  01-data.js          平台判定 + 内置示例数据（读不到 content 时兜底）
  02-core.js          全局状态、工具函数、toast、图片压缩
  03-storage.js       内容加载（仓库 JSON / 本地工作副本）、备份恢复
  04-auth.js          登录、访客模式、深色模式、图片上传
  05-checkins.js      生活打卡、点赞、评论区
  06-reader.js        灯箱、代码高亮、Markdown 渲染、目录
  07-home.js          首页列表、草稿箱、标签、系列、实验室入口
  08-lab.js           实验室 12 个小玩意（61 KB，首次进入才下载）
  09-post.js          文章详情
  10-editor.js        块编辑器、斜杠菜单、自动保存、发布
  11-command.js       命令面板与快捷键
  12-export.js        导出单文件公开版（内联本地 CSS / JS）
  13-series.js        系列管理
  14-nav.js           路由与拖拽
  15-app.js           启动流程
  16-sync.js          同步到 GitHub（Contents API）
content/site.json     文章 / 动态 / 系列——内容以这里为准
screenshots/          README 用的截图
tools/                构建与内容工具（无第三方依赖）
  build.mjs           校验 content/site.json + 生成 sitemap.xml
  md-to-blocks.mjs    Markdown → blocks
  import-backup.mjs   站内导出的 JSON → content/site.json
assets/uploads/       同步时自动转存的图片
404.html              404 页
robots.txt sitemap.xml favicon.svg og-cover.svg
```

## 内容放在哪

| 内容 | 位置 |
|---|---|
| 正文、动态、系列（**准的这份**） | `content/site.json`（约 10 KB） |
| 图片 | `assets/uploads/`，正文里存相对路径 |
| 博主未同步的改动 | 浏览器 `devblog_workcopy_v1` |
| 旧版整站数据（首次登录自动接管） | 浏览器 `devblog_v12` |
| 深色模式 / 草稿 / 访客打卡 | `devblog_v12_prefs`、`devblog_v12_draft`、`devblog_guest_checkins` |
| 同步用的 Token | 浏览器 `gh_token`（只在你自己这台机器上） |

访客端除了「点赞 / 打卡」这类交互，不写任何内容数据。

## 本地预览与构建

```bash
npm run serve      # 本地静态服务（python3 -m http.server 8000）
npm run build      # 校验 content/site.json + 重新生成 sitemap.xml
```

必须用 http 打开：`content/site.json` 走 `fetch`，`file://` 下会被浏览器拦掉（这种情况会退回 `js/01-data.js` 的内置示例数据）。

## 几个约定

- **访客只读**：访客拿到的永远是仓库里的 `content/site.json`，看不到写作 / 同步入口。
- **脚本顺序**：`js/` 靠 `defer` 按编号执行，共享全局作用域。新增文件请顺着编号放，并在 `index.html` 底部按顺序引入。
- **第三方库**：不写进 `<head>`。用 `ensureLib('katex' | 'mermaid' | 'lucide')` 按需加载，源在 `js/00-libs.js` 里配。
- **导出公开版**：会把本地 CSS / JS `fetch` 回来重新内联，导出的仍是能双击打开的单文件。
- **图片**：编辑器里可以先贴 base64，同步时自动转存成文件，JSON 不会膨胀。

## 实测数字

| 项目 | 结果 |
|---|---|
| 拆分保真 | 20 个片段拼回后与原文件**逐字节一致**；18 个 JS 各自 `node --check` 通过 |
| 行为等价 | 无头 Chrome 抓 DOM 文本 166 行零差异；移动端截图逐字节相同；26 项交互断言全等 |
| 页面骨架 | 4470 行 / 245 KB → **426 行 / 22 KB** |
| 首屏体积 | **61 KB gzip**（24 个请求，不含 61 KB 实验室脚本） |
| 按需加载 | 首屏 0 个第三方库；进入实验室后才有 `08-lab.js`，用到公式 / 流程图才有 KaTeX / mermaid |
| 线上冒烟 | 4 篇文章 / 4 条打卡 / 2 个系列 / 8 个标签 / 58 个图标全部渲染，控制台 0 报错 |
| 导出公开版 | 270 KB 单文件，`file://` 直接打开可用，CSS / JS 全部内联 |

## 已知限制

- 单页应用，**文章没有独立 URL**：靠 hash 路由，搜索引擎收录不到具体文章；想要文章级 SEO 得预渲染成静态页。
- 评论走 Giscus（GitHub Discussions），需要访客有 GitHub 账号；国内访问速度看网络。
- 登录密码写在前端 `js/02-core.js` 里——它只是「别让路过的人误点」的门槛，不是安全边界；真正的写权限在 GitHub Token 上（Token 只在你浏览器里）。
- 同步是一次性提交整个 `content/site.json`，文章多了以后 diff 会比较大；暂时没有按篇提交。
- 样式里还留着一些历史追加导致的重复选择器（`nav` 定义过三次），可以慢慢合并，不影响渲染。

## 部署

推 `main` 即发布，GitHub Pages 自动构建，约 30 秒生效：

```bash
npm run build        # 内容改过就先跑，让 sitemap 跟上
git add -A && git commit -m "post: 新文章标题"
git push origin main
```

站点地址 <https://cykx-ok.github.io/>，自定义域名时在仓库 Settings → Pages 里配，记得同步改 `index.html` 的 `canonical`、`og:url` 和 `sitemap.xml`。

## 许可

代码以 MIT 发布，见 [LICENSE](LICENSE)；文章正文、配图和「生活碎片」的内容版权归作者，转载注明出处就行。

页面里用到的第三方库（lucide、KaTeX、mermaid）都按需从 CDN 加载，遵循各自许可，不随仓库分发。
