# cykx-ok.github.io

个人站点：技术笔记 + 生活碎片 + 实验室。纯静态，零框架，托管在 GitHub Pages（`main` 分支根目录）。

---

## 目录结构

```
index.html          # 页面骨架（导航、8 个页面、弹窗），不含样式和脚本
css/                # 样式，按职责拆开，加载顺序即原单文件的先后顺序
  01-base.css       #   设计变量、深色主题、重置、排版
  02-components.css #   tooltip、toast、更新条、回到顶部、右键轮盘
  03-layout.css     #   导航、页面容器、列表卡片、文章页布局、目录
  04-content.css    #   正文 Markdown、代码块、生活页、分类页
  05-lab.css        #   实验室与画布
  06-editor.css     #   系列管理、块编辑器
  07-overlays.css   #   命令面板、灯箱、草稿/预览弹窗、响应式
js/                 # 脚本，经典脚本 + defer，按编号顺序执行
  00-boot.js        #   localStorage 适配层（不可用时降级内存）
  00-libs.js        #   第三方库按需加载（多源兜底）
  01-data.js        #   平台判定 + 内置示例数据（仅在读不到 content 时兜底）
  02-core.js        #   全局状态、工具函数、toast、图片压缩
  03-storage.js     #   内容加载（仓库 JSON / 本地工作副本）、备份恢复
  04-auth.js        #   登录、访客模式、深色模式、图片上传
  05-checkins.js    #   生活打卡、点赞、评论区
  06-reader.js      #   灯箱、代码高亮、Markdown 渲染、目录
  07-home.js        #   首页列表、草稿箱、标签、系列、实验室入口
  08-lab.js         #   实验室（51KB，首次进入才下载）
  09-post.js        #   文章详情
  10-editor.js      #   块编辑器、斜杠菜单、自动保存、发布
  11-command.js     #   命令面板与快捷键
  12-export.js      #   导出单文件公开版
  13-series.js      #   系列管理
  14-nav.js         #   路由与拖拽
  15-app.js         #   启动流程
  16-sync.js        #   内容同步到 GitHub
content/site.json   # 站点内容（文章 / 动态 / 系列）——内容以这里为准
tools/              # 构建与内容工具（无第三方依赖）
   build.mjs        #   校验 content/site.json + 生成 sitemap.xml
   md-to-blocks.mjs #   Markdown → blocks，可直接写 md 发文
   import-backup.mjs#   站内「导出数据」的 JSON → content/site.json
assets/uploads/     # 图片（同步时自动把 base64 转存到这里）
```

---

## 内容怎么改

### 在浏览器里写（推荐日常用）

1. 打开站点 → 右上角登录（博主密码在 `js/02-core.js` 的 `OWNER_PASSWORD`）
2. 写作 → 发布：改动先存在浏览器里，成为「本地工作副本」
3. 右上角 **同步按钮** → `提交到 GitHub`：内容写进 `content/site.json`，约 30 秒后线上生效
   - 第一次用需要填一个 GitHub Token（fine-grained，只给本站 `Contents: Read and write` 权限），只存在你自己的浏览器里
   - 不想配 Token：点「下载 JSON」，把 `site.json` 拖到仓库 `content/` 覆盖同名文件，再提交，效果一样

### 用 Markdown 写

```bash
node tools/md-to-blocks.mjs posts/hello.md             # 看看转换结果
node tools/md-to-blocks.mjs posts/hello.md --append    # 直接写进 content/site.json
```

front matter 支持 `title / date / tags / series / color / draft / pinned`。

### 把历史文章搬进来

浏览器里点「关于 → 导出数据」拿到 `devblog-YYYY-MM-DD.json`，然后：

```bash
node tools/import-backup.mjs ~/Downloads/devblog-2026-12-10.json          # 覆盖
node tools/import-backup.mjs ~/Downloads/devblog-2026-12-10.json --merge  # 合并
node tools/build.mjs
```

---

## 本地预览

```bash
npm run serve      # 等价于 python3 -m http.server 8000
npm run build      # 校验内容 + 生成 sitemap
```

必须用 http 打开（`content/site.json` 走 fetch，`file://` 下会被拦；这种情况会用内置示例数据兜底）。

---

## 几个约定

- **访客只读**：访客拿到的永远是仓库里的 `content/site.json`，不写 localStorage，也看不到写作/同步按钮。
- **脚本顺序**：`js/` 下的文件靠 `defer` 按编号执行，共享全局作用域。新增文件请顺着编号放，并在 `index.html` 底部按顺序引入。
- **第三方库**：不写在 `<head>` 里。用 `ensureLib('katex' | 'mermaid' | 'lucide')` 按需加载，每个库在 `js/00-libs.js` 里配了多个源，前一个失败自动换下一个。
- **导出公开版**：会把本地 css/js 重新内联，导出的仍是一个可以双击打开的单文件。

---

## 部署

推到 `main` 即发布（GitHub Pages 自动构建）。改动内容记得先 `npm run build`，让 `sitemap.xml` 跟上。
