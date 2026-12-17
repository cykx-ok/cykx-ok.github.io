# 菜鱼博客 🐟

[打开博客](https://cykx-ok.github.io/) · [项目故事](https://cykx-ok.github.io/#articles) · [五个项目与版本](https://cykx-ok.github.io/#projects) · [订阅 RSS](https://cykx-ok.github.io/feed.xml)

从农历生日提醒，到在本地相册里找一张票根。这里记录我为什么做这些工具、怎么做，以及最后放弃了哪些设计。

[![菜鱼博客演示：小鱼游过星光与水纹，首页从暗夜切换到白天](screenshots/preview.gif)](https://cykx-ok.github.io/)

- **看文章**：按 ⌘K 搜索，按 F 沉浸阅读。每篇文章都有独立网址和 Giscus 评论区。
- **看作品**：五个项目各有介绍、源码与版本记录；没有安装包的博客项目直接在线使用。
- **换主题**：首次访问是暗夜。点右上角的太阳，或按 D 切换白天。偏好保存在本机；启用减少动态效果时，插画保持静止。

Built with plain HTML, CSS and JavaScript; a small build step (`node tools/build.mjs`) bundles and minifies assets with esbuild and generates static pages. GitHub Pages serves the blog, project notes, feeds and machine-readable Markdown. No frontend framework or runtime required.

## 构建与产物

```bash
npm install            # 仅安装 esbuild（devDependency）
npm run build          # 校验内容 → 打包压缩 → 生成全部页面
npm run check          # build + 资源预算审计 + 语法检查
CHROME_PATH=/usr/local/bin/chromium npm run smoke   # 无头浏览器验收
```

构建会生成 / 更新：

- **首屏核心包**：`css/core.min.css` + `js/core.min.js`（约 236 KB，预算 260 KB）；实验室、功能图解、编辑器、文章 Demo 按需懒加载（`*.min.js` / `*.min.css`）。
- **静态文章页** `posts/<id>/index.html` 与 **Markdown 孪生** `posts/<id>.md`（带 frontmatter；`<link rel="alternate" type="text/markdown">`）。
- **标签页** `tags/<slug>/index.html` + `feed.xml`、**系列页** `series/<id>/index.html` + `feed.xml`，并收录进 `sitemap.xml`；博客内仍可用 `/#tag-<slug>`、`/#series-<id>` 深链。
- **响应式图片**：`tools/responsive-images.py` 扫描 `assets/`、`screenshots/`，生成 WebP 多宽度变体到 `assets/resp/` 与清单 `content/images.json`；页面用 `<picture>` + `srcset` 输出，原图兜底。新增/替换大图后可重跑 `python3 tools/responsive-images.py`。
- **AI / 爬虫入口**：`llms.txt`（文章指向 `.md`）与 `llms-full.txt`（全站 Markdown 合集）。
- **统计**：GoatCounter 只在 `cykx-ok.github.io` 域名加载（`https://cykx-ok.goatcounter.com/count`），本地与测试零外链；点击事件用 `data-track` 或 `trackEvent()`。
- **IndexNow**：仓库根目录 `<32位key>.txt` + `tools/indexnow.mjs`；`.github/workflows/indexnow.yml` 在 main 推送、Pages 构建完成后提交变更 URL。可本地 `node tools/indexnow.mjs --dry-run --all` 检查。
- **SEO 验证占位**：`index.html` 里保留了 Google Search Console 与 Bing Webmaster 的注释占位，把账号里拿到的验证 meta 贴进去即可。

## 内容怎么改

### 在浏览器里写（日常用这个）

1. 打开站点 → 右上角登录（密码在 `js/02-core.js` 的 `OWNER_PASSWORD`）
2. 写作 → 发布：改动先落在本机，成为「工作副本」，随时可预览
3. 右上角 **同步** → `提交到 GitHub`：写进 `content/site.json`，等 Pages 部署完成后生效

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

| 暗夜首页 | 白天首页 |
|---|---|
| ![暗夜首页](screenshots/01-home.jpg) | ![白天首页](screenshots/02-day.jpg) |
| **文章阅读** | **项目与版本** |
| ![文章页](screenshots/03-post.jpg) | ![项目](screenshots/04-projects.jpg) |
| **实验室** | **站内搜索** |
| ![实验室](screenshots/05-lab.jpg) | ![搜索](screenshots/06-command.jpg) |

<details>
<summary>手机端 · 白天与暗夜</summary>

| 白天 | 暗夜 |
|---|---|
| ![移动端浅色](screenshots/07-mobile.jpg) | ![移动端深色](screenshots/08-mobile-dark.jpg) |

</details>

面试助手的 [项目介绍](https://cykx-ok.github.io/#project-interview-board-mac) 收录 Mac 看板截图和可点播的操作 GIF；首屏只加载静态封面。

[菜鱼小助手 v0.9.0](https://cykx-ok.github.io/#project-caiyu-mac) 收录电池适配器功率说明、键帽式键盘记录与里程碑、权限向导和四个桌面组件；[作品手记](https://cykx-ok.github.io/posts/10/) 有演示 GIF 与 Apple Silicon / Intel 双架构下载说明（均要求 macOS 13 Ventura 及以上）。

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
index.html            页面骨架、导航、主题初始化与首页小鱼插画
css/                  样式，加载顺序即原单文件的先后顺序
  01-base.css         设计变量、深色主题、重置、排版
  02-components.css   tooltip、toast、更新条、回到顶部、右键轮盘
  03-layout.css       导航、容器、列表卡片、文章页、目录
  04-content.css      正文 Markdown、代码块、生活页、分类页
  05-lab.css          实验室与画布
  06-editor.css       系列管理、块编辑器
  07-overlays.css     命令面板、灯箱、弹窗、响应式
  08-journal.css      博客排版、主题、收藏与阅读字号
  09-projects.css     首页双栏、项目和动态
js/                   经典脚本 + defer，按编号顺序执行
  00-boot.js          localStorage 适配层（不可用时降级内存）
  00-libs.js          第三方库按需加载（多源兜底）
  01-data.js          平台与快捷键判定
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
  17-projects.js      项目列表、详情、下载与版本动态
content/projects.json 五个公开仓库的项目快照，和文章分开维护
posts/ feed.xml       由构建生成的文章页面和 RSS，不直接编辑
content/site.json     文章 / 动态 / 系列——内容以这里为准
screenshots/          README 用的截图
tools/                构建与内容工具（无第三方依赖）
  build.mjs           校验内容、更新资源版本、生成站点地图
  sync-projects.mjs   读取 GitHub 公开元数据、正式版本和封面
  publish-posts.mjs   生成文章独立页面、结构化数据和 RSS
  package-pages.mjs   生成 dist/pages 公开部署包和内容指纹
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
npm run check      # 校验内容、更新 index.html 资源版本和 sitemap.xml、检查启动脚本
```

必须用 HTTP 打开：`content/site.json` 走 `fetch`，`file://` 下会被浏览器拦掉。加载失败时列表提供重试入口，静态文章页仍能阅读。

## 几个约定

- **访客只读**：访客拿到的永远是仓库里的 `content/site.json`，看不到写作 / 同步入口。
- **脚本顺序**：`js/` 靠 `defer` 按编号执行，共享全局作用域。新增文件请顺着编号放，并在 `index.html` 底部按顺序引入。
- **第三方库**：不写进 `<head>`。用 `ensureLib('katex' | 'mermaid' | 'lucide')` 按需加载，源在 `js/00-libs.js` 里配。
- **导出公开版**：会把本地 CSS / JS `fetch` 回来重新内联，导出的仍是能双击打开的单文件。
- **图片**：编辑器里可以先贴 base64，同步时自动转存成文件，JSON 不会膨胀。

运行 `npm run pages` 会校验内容、生成文章页和 RSS，并将发布文件整理到 `dist/pages/`。

## 已知限制

- 文章地址为 `/posts/<id>/`，兼容旧 `#post-<id>`。项目详情使用 `#project-<仓库名>`，需要 JavaScript。
- 评论走 Giscus（GitHub Discussions），需要访客有 GitHub 账号；国内访问速度看网络。
- 登录密码写在前端 `js/02-core.js` 里——它只是「别让路过的人误点」的门槛，不是安全边界；真正的写权限在 GitHub Token 上（Token 只在你浏览器里）。
- 同步是一次性提交整个 `content/site.json`，文章多了以后 diff 会比较大；暂时没有按篇提交。
- 样式里还留着一些历史追加导致的重复选择器（`nav` 定义过三次），可以慢慢合并，不影响渲染。

## 部署

使用 Node.js 22。本仓库的 GitHub Pages 从 `main` 根目录发布；构建后将源码和生成的文章页、RSS、站点地图一起提交，保留 `.nojekyll`。

发布前可用 `npm run sync:projects -- --gh` 刷新 GitHub 仓库简介、正式 Release 和下载数据。API 或封面请求失败时沿用本地快照，不改写手写文章。

个人主页 `cykx-ok/cykx-ok` 的独立工作流每 6 小时从公开站点同步已发布文章和项目版本，只改 README 的 `posts`、`projects` 标记区。先验证博客的项目快照、文章和 RSS，再同步个人主页。仓库为公开仓库，请勿提交私密草稿或个人数据。

```bash
git status -sb
npm run sync:projects -- --gh  # 已登录 GitHub CLI；匿名访问可省略 -- --gh
npm run pages
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/pages
git diff --check
git status --short
```

- 只发文章：站内同步可直接发布 `content/site.json`，不必改版本号。手动维护内容时请同时检查站点地图。
- 改页面、样式或脚本：运行检查后，将生成的 `index.html` 与对应源码、资源一起纳入本次发布。资源指纹由文件内容生成，不用手动维护；它不代替 SemVer。确认差异并获授权后再提交、推送。
- 新访客加载页面时获取文章并核对页面版本。已打开的页面在前台每 5 分钟检查一次，回到前台时也会检查（间隔至少 1 分钟）。提示可稍后处理，右上角刷新按钮保留提示点，不强制重载。
- 旧页面若还没有这套检测逻辑，需要先手动刷新一次。若 Pages 刚刚发布仍显示旧内容，等部署及缓存传播完成，再点刷新或在 Mac 上按 `⌘⇧R`。刷新不清除收藏或草稿，博主本地工作副本可能与访客版本不同。

站点地址 <https://cykx-ok.github.io/>，自定义域名时在仓库 Settings → Pages 里配，记得同步改 `index.html` 的 `canonical`、`og:url` 和 `sitemap.xml`。

## 许可

代码以 MIT 发布，见 [LICENSE](LICENSE)；文章正文、配图和「生活碎片」的内容版权归作者，转载注明出处就行。

页面里用到的第三方库（lucide、KaTeX、mermaid）都按需从 CDN 加载，遵循各自许可，不随仓库分发。
