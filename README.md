# 白杨 · ТОПОЛЬ

基于 Astro 构建的个人静态博客。已从《苔庭诗帖》完整导入全部 51 首诗稿，支持白天（构成主义 × 内亚 × 六七十年代）与夜晚（极乐迪斯科 × 陀思妥耶夫斯基 × 保罗·策兰 × 克尔凯郭尔 × 黑格尔）双场景切换，并内置本地可视化写作台。

## 1. 最省事的日常写作与更新方式

直接双击根目录下的 **`启动写作台.bat`**，会自动开启本地博客预览与「白杨 · 本地写作台」网页：

1. **手写发布**：选栏目、改日期（默认今天）、填标题和正文，右侧用汇文明朝体实时预览，点「保存并发布到本地博客」即可生成标准 `.md` 文件。
2. **批量导入 `.txt` / `.md`**：拖入多个文件，自动提取文件名里的标题与日期，确认无误后一键批量导入。
3. **上传图片进画廊**：拖入照片，默认会在浏览器内**自动压缩并清除 GPS / EXIF 隐私信息**，写入 `public/img/` 与 `src/data/gallery.json`。
4. **添加 GitHub 项目**：粘贴仓库链接可自动拉取简介与主要语言，生成「代码」栏目卡片。
5. **一键发布到 GitHub**：点写作台右上角「一键发布到 GitHub」，自动提交并推送到 `main` 分支。

## 2. 线上地址与自动部署

本仓库已关联到 `https://github.com/wbean113/wbean113.github.io`，并配置了 `.github/workflows/deploy.yml`：
- 每次推送到 `main` 分支，GitHub Actions 会自动构建 Astro 并发布到 **`https://wbean113.github.io/`**。
- 首次启用时，请到 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 中确认选择的是 **GitHub Actions**。

## 3. 常用命令

- `npm run dev`：仅启动本地博客预览（`http://localhost:4321/`）
- `npm run studio`：仅启动本地写作台（`http://127.0.0.1:4399/`）
- `npm run build`：生成最终静态文件到 `dist/`
