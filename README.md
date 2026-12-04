# 巴菲特档案 · Warren Buffett Archive

沃伦·巴菲特（Warren Buffett）写给伯克希尔·哈撒韦股东的信，1977–2024 年，中英文各 48 封。

这个仓库同时是一个**静态阅读站**：构建脚本把 Markdown 渲染成纯 HTML，不需要服务器、数据库或前端框架，可以双击打开，也可以免费托管在 GitHub Pages。

- 中文：<https://fengxc.me/warren-buffett-archive/>
- English：<https://fengxc.me/warren-buffett-archive/en/>

已绑定自定义域名 `fengxc.me`；`cutoutsy.github.io/warren-buffett-archive/` 会自动跳转过去。

> 信的内容版权归伯克希尔·哈撒韦公司所有，本站仅供个人阅读。

## 本地阅读

需要 Node.js 20 或更高版本。

```bash
npm install      # 只装一个渲染依赖 markdown-it
npm run build    # 生成 dist/
npm run serve    # 打开 http://127.0.0.1:4173/
```

构建产物在 `dist/`，直接用浏览器打开 `dist/index.html` 也能读（链接都是相对路径）。日常写作时：

```bash
npm run watch    # 监听 cn/、en/ 的改动并自动重建
```

## 目录结构

```
cn/ en/                     致股东信正文（中文 / 英文），每年一个文件
content/                    以后新增的栏目放这里（可选）
site/assets/                样式、脚本、图标
scripts/                    构建、预览、链接检查
site.config.mjs             站点标题与栏目配置
docs/superpowers/           设计文档与实施计划
dist/                       构建产物（不入库）
```

## 添加内容

### 增加一年的信

在 `cn/` 和 `en/` 各放一个 `年份.md`，例如 `cn/2025.md`：

```markdown
# 伯克希尔·哈撒韦致股东信 - 2025

正文从第二段开始……
```

首行 `# ` 会作为页面标题，其余按普通 Markdown 渲染。文件名必须是四位年份；只放一个语言也可以，侧栏和翻页会自动跳过缺失的年份。

### 增加一个新栏目

1. 建目录 `content/meetings/cn/`、`content/meetings/en/`，把文件按 `年份.md` 放进去。
2. 在 `site.config.mjs` 的 `sections` 里加一项：

```js
{
  id: 'meetings',
  kind: 'yearly',
  title: { cn: '股东大会', en: 'Annual Meetings' },
  intro: { cn: '股东大会问答实录。', en: 'Annual meeting transcripts.' },
  dirs: { cn: 'content/meetings/cn', en: 'content/meetings/en' },
}
```

重新构建后，首页会出现新栏目，年份导航自动生成。

## 发布到 GitHub Pages

1. 在 GitHub 新建仓库 `warren-buffett-archive`（公开仓库），把本仓库推上去：

   ```bash
   git remote add origin git@github.com:<你的用户名>/warren-buffett-archive.git
   git push -u origin main
   ```

2. 打开仓库 **Settings → Pages**，把 **Source** 设为 **GitHub Actions**。

3. 之后每次 `git push` 到 `main`，`.github/workflows/pages.yml` 会自动测试、构建并发布；几十秒后访问站点地址即可。

本仓库当前已上线：<https://fengxc.me/warren-buffett-archive/>。

以后想加内容，可以直接在 GitHub 网页上编辑或上传 Markdown，提交后站点自动更新，不需要在本地装环境。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run build` | 生成 `dist/` |
| `npm run watch` | 监听正文改动，自动重建 |
| `npm run serve` | 本地预览 `dist/` |
| `npm test` | 运行单元测试 |
| `node scripts/check-links.mjs` | 检查构建产物中的链接、锚点与标签配对 |

## 说明

- 站点没有外部字体、统计脚本或 CDN，离线可读。
- 明暗主题跟随系统设置。
- 少数年份的财务数据表在原文里是用空格对齐的等宽文本，页面会保留等宽排版并允许横向滚动；列宽可能因字体略有差异，属于预期。
- 如果 `github.io` 访问不畅，可以把仓库接到 Cloudflare Pages（免费，支持私有仓库），构建命令填 `npm run build`，输出目录填 `dist`。
