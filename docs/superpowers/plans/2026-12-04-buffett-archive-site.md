# 巴菲特档案站 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `cn/`、`en/` 下 96 篇致股东信构建成可离线阅读、可发布到 GitHub Pages 的静态站点。

**Architecture:** 一个 Node（零框架，唯一依赖 markdown-it）构建脚本：扫描配置中的栏目目录，生成内容索引，把 Markdown 渲染为 HTML，套用同一套模板写入 `dist/`。交互只有一页原生 JS。

**Tech Stack:** Node 22（ESM）、markdown-it 15、node:test、原生 CSS/JS、GitHub Actions。

**Spec:** `docs/superpowers/specs/2026-12-04-buffett-archive-site-design.md`

## Global Constraints

- 所有站内链接必须相对（`../`、`./`），不得出现以 `/` 开头的绝对路径
- 不引入外链字体、CDN、前端框架；`dist/` 与 `node_modules/` 不入库
- 目录 `cn/`、`en/` 中的 Markdown 一律不修改
- 页面在禁用 JavaScript 时仍完整可读
- 中文文案用简体中文，英文页文案用英文

## Review Focus

- 正文里 CJK 等宽表格：`<pre>` 内中文若按单宽渲染，列会错位 —— 需等宽中文字体栈 + 横向滚动
- 标题里含 `**`、`/`、`#` 时锚点必须稳定且唯一，否则目录跳转错位
- 英文页的「上一封/下一封」和语言切换必须落在英文侧，不能串到中文
- `dist/` 重复构建必须幂等（不残留上一次的页面）
- 空栏目或缺失的语言目录不能让构建崩溃

---

### Task 1: 内容索引

**Files:**
- Create: `site.config.mjs`, `scripts/lib/content.mjs`, `tests/content.test.mjs`
- Create: `package.json`

**Interfaces:**
- Produces: `loadSite(config)` → `{ title, sections: [{ id, title, kind, langs: { cn: Doc[], en: Doc[] } }] }`；
  `Doc = { year, lang, sectionId, sourcePath, title, titleHtml }`（`year` 为数字，按升序）；
  `neighbors(docs, year)` → `{ prev: Doc|null, next: Doc|null }`

- [ ] **Step 1: 写失败测试**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, neighbors } from '../scripts/lib/content.mjs';

test('按年份升序读取中英文', () => {
  const site = loadSite();
  const s = site.sections[0];
  assert.equal(s.id, 'letters');
  assert.equal(s.langs.cn.length, 48);
  assert.equal(s.langs.cn[0].year, 1977);
  assert.equal(s.langs.en.at(-1).year, 2024);
});

test('上一篇下一篇按年份相邻', () => {
  const docs = loadSite().sections[0].langs.cn;
  const n = neighbors(docs, 1990);
  assert.equal(n.prev.year, 1989);
  assert.equal(n.next.year, 1991);
  assert.equal(neighbors(docs, 1977).prev, null);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tests/content.test.mjs`
Expected: FAIL（`Cannot find module .../content.mjs`）

- [ ] **Step 3: 实现 `loadSite` / `neighbors`**

`loadSite(config)` 默认读 `site.config.mjs`；对每个栏目每个语言目录，读取 `./*.md`，用文件名的四位数字作 `year`（忽略无法解析的文件），并读出首个 `# ` 行作为 `title`。目录不存在时该语言返回 `[]`。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tests/content.test.mjs`
Expected: PASS，2 个测试

- [ ] **Step 5: 提交**

```bash
git add package.json site.config.mjs scripts/lib/content.mjs tests/content.test.mjs
git commit -m "feat(site): index letters by section, language and year"
```

### Task 2: Markdown 渲染与锚点

**Files:**
- Create: `scripts/lib/markdown.mjs`, `tests/markdown.test.mjs`
- Modify: `package.json`（加入 `markdown-it` 依赖）

**Interfaces:**
- Produces: `render(md)` → `{ html, headings: [{ level, id, text }] }`；`slugify(text)` → string。

- [ ] **Step 1: 写失败测试**

```js
test('GFM 表格渲染为 table', () => {
  const { html } = render('| a | b |\n| ---: | --- |\n| 1 | 2 |\n');
  assert.match(html, /<table>/);
  assert.match(html, /<td style="text-align:right">1<\/td>/);
});

test('围栏块原样保留，不下划线转义', () => {
  const { html } = render('```text\n净资产  10.0\n```');
  assert.match(html, /<pre><code class="language-text">净资产  10.0/);
});

test('标题重复时锚点唯一', () => {
  const { headings } = render('## 保险\n## 保险\n');
  assert.deepEqual(headings.map((h) => h.id), ['保险', '保险-1']);
});

test('原始 HTML 不被透传', () => {
  const { html } = render('<script>alert(1)</script>');
  assert.doesNotMatch(html, /<script>/);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tests/markdown.test.mjs`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现**

`markdown-it` 需 `html: false, linkify: false, typographer: false`；自定义 `heading_open` 规则注入 `id`（slugify 后去重，保留中文）；表格保持 GFM 对齐。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tests/markdown.test.mjs`
Expected: PASS，4 个测试

- [ ] **Step 5: 提交**

```bash
git add package.json package-lock.json scripts/lib/markdown.mjs tests/markdown.test.mjs
git commit -m "feat(site): render markdown with unique heading anchors"
```

### Task 3: 页面模板

**Files:**
- Create: `scripts/lib/pages.mjs`, `tests/pages.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `Doc`、Task 2 的 `render()`。
- Produces: `homePage(ctx)`、`sectionPage(ctx)`、`docPage(ctx)`，均返回 HTML 字符串；`urlFor(doc)` → 相对站点根的路径（如 `letters/en/1990.html`）。

- [ ] **Step 1: 写失败测试**

```js
test('正文页含语言切换与相邻年份', () => {
  const html = docPage(fixture);
  assert.match(html, /href="en\/1990\.html"/);        // 中文页 → 英文页
  assert.match(html, /href="1989\.html"/);
  assert.match(html, /href="1991\.html"/);
});

test('1977 没有上一篇时不渲染空链接', () => {
  assert.doesNotMatch(docPage(fixture1977), /rel="prev"/);
});

test('所有站内链接为相对路径', () => {
  assert.doesNotMatch(docPage(fixture), /(href|src)="\//);
});
```

- [ ] **Step 2: 运行，确认失败**

Run: `node --test tests/pages.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现模板**

共用 `<head>`（charset、viewport、相对 favicon、内联 critical 之外无外链资源）、顶栏、侧栏年份网格、`<main>`、页脚。`docPage` 在 `headings` 中 `h2` 数量 ≥4 时渲染目录。

- [ ] **Step 4: 运行，确认通过**

Run: `node --test tests/pages.test.mjs`
Expected: PASS，3 个测试

- [ ] **Step 5: 提交**

```bash
git add scripts/lib/pages.mjs tests/pages.test.mjs
git commit -m "feat(site): page templates for home, section and letter"
```

### Task 4: 构建命令

**Files:**
- Create: `scripts/build.mjs`, `tests/build.test.mjs`
- Modify: `package.json`（`build`/`watch`/`serve`/`test` 脚本）

**Interfaces:**
- Produces: CLI `node scripts/build.mjs [--out dist]`；导出 `build({ outDir })` 供测试调用。

- [ ] **Step 1: 写失败测试**

```js
test('构建产出 96 篇正文与 4 个索引页', () => {
  const out = mkdtempSync(join(tmpdir(), 'site-'));
  build({ outDir: out });
  const files = listFiles(out);
  assert.equal(files.filter((f) => /letters\/(en\/)?\d{4}\.html$/.test(f)).length, 96);
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('letters/index.html'));
  assert.ok(files.includes('letters/en/index.html'));
});

test('重复构建不残留旧文件', () => {
  writeFileSync(join(out, 'letters/9999.html'), 'stale');
  build({ outDir: out });
  assert.equal(existsSync(join(out, 'letters/9999.html')), false);
});
```

- [ ] **Step 2: 运行，确认失败**

Run: `node --test tests/build.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现**

`build()` 先清空 `outDir`，再写页面与 `assets/`；控制台输出页数与耗时。

- [ ] **Step 4: 运行，确认通过**

Run: `npm test`
Expected: 全部 PASS（4 个测试文件）

- [ ] **Step 5: 构建真实站点并抽查**

Run: `npm run build && ls dist/letters | head`
Expected: 48 个 `.html` 与 `en/` 目录

- [ ] **Step 6: 提交**

```bash
git add package.json scripts/build.mjs tests/build.test.mjs
git commit -m "feat(site): build all pages into dist"
```

### Task 5: 样式与交互

**Files:**
- Create: `site/assets/style.css`, `site/assets/site.js`, `site/assets/favicon.svg`, `tests/assets.test.mjs`

- [ ] **Step 1: 写检查测试**

```js
test('构建后样式与脚本被复制且被页面引用', () => {
  build({ outDir: out });
  assert.ok(existsSync(join(out, 'assets/style.css')));
  assert.ok(existsSync(join(out, 'assets/site.js')));
  assert.match(readFileSync(join(out, 'letters/1990.html'), 'utf8'), /assets\/style\.css/);
});
```

- [ ] **Step 2: 运行，确认失败**

Run: `node --test tests/assets.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现样式与脚本**

样式含 `prefers-color-scheme` 明暗变量、`pre{ overflow-x:auto; font-family: ui-monospace, "SFMono-Regular", Menlo, "Sarasa Mono SC", "Noto Sans Mono CJK SC", monospace }`、`article{ max-width:68ch }`、移动端侧栏折叠；`site.js` 做侧栏开关与目录 `IntersectionObserver` 高亮。

- [ ] **Step 4: 运行，确认通过**

Run: `npm test`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add site/assets tests/assets.test.mjs scripts/build.mjs
git commit -m "feat(site): reading styles and minimal navigation script"
```

### Task 6: 发布流程与说明

**Files:**
- Create: `.github/workflows/pages.yml`, `README.md`, `.gitignore`

- [ ] **Step 1: 写忽略与工作流**

`.gitignore` 忽略 `dist/`、`node_modules/`、`.npm-cache/`；`pages.yml` 在 `push: branches: [main]` 与手动触发时：`actions/checkout@v4` → `setup-node@v4`（node 22，npm 缓存）→ `npm ci` → `npm run build` → `upload-pages-artifact`（`dist`）→ `deploy-pages@v4`，权限 `pages: write`、`id-token: write`。

- [ ] **Step 2: 写 README**

包含：本站是什么、本地 `npm i && npm run build`、`npm run serve` 预览地址、如何加一年的信、如何加新栏目、GitHub 三步上线（建仓库推送 → Settings/Pages 选 GitHub Actions → 等 Actions 跑完访问 `https://<用户名>.github.io/warren-buffett-archive/`）、Cloudflare Pages 备选。

- [ ] **Step 3: 校验工作流语法**

Run: `node -e "JSON.parse(require('fs').readFileSync('.github/workflows/pages.yml','utf8'))" 2>/dev/null || npx --yes yaml-lint .github/workflows/pages.yml 2>/dev/null || python3 -c "import sys,yaml;yaml.safe_load(open('.github/workflows/pages.yml'))"`
Expected: 无输出 / 解析成功

- [ ] **Step 4: 提交**

```bash
git add .github/workflows/pages.yml README.md .gitignore
git commit -m "ci: publish site to GitHub Pages"
```

### Task 7: 全量验证

- [ ] **Step 1: 全量测试**：`npm test` → 全部通过
- [ ] **Step 2: 干净构建**：`rm -rf dist && npm run build` → 100 个 HTML（96 正文 + 4 索引）
- [ ] **Step 3: 链接检查**：脚本遍历 `dist/**/*.html` 的 `href`/`src`，确认目标存在
- [ ] **Step 4: 本地预览**：`npm run serve`，抽查 `/`、`/letters/1990.html`、`/letters/en/2014.html`、移动宽度
- [ ] **Step 5: 提交**

```bash
git add -A
git commit -m "chore: verify site build"
```

---

## 实施记录（与计划的偏差）

| # | 计划里写的 | 实际做法 | 原因 |
|---|---|---|---|
| 1 | 正文页相对链接示例 `../en/1990.html` | `en/1990.html` | 用 `posix.relative()` 从当前页目录算，`letters/1990.html` 到 `letters/en/1990.html` 就是 `en/1990.html`；计划里的示例算错了 |
| 2 | 索引页 6 个 | 4 个（`index.html`、`en/index.html`、`letters/index.html`、`letters/en/index.html`） | 首页也按语言各生成一份，语言切换才有一一对应关系 |
| 3 | 内容可迁移到 `content/letters/` | 保持根目录 `cn/`、`en/` | 用户刚把文件放好，不为站点美观再搬一次；新栏目统一放 `content/<id>/` |
| 4 | 所有正文都生成目录 | 只有 `h2` 数量 ≥ 4 才生成 | 1970–1990 年代的信多为小标题极少的长文，目录只有一两项反而碍事 |
| 5 | 字数 | 中文按去空白的字符数，英文按分词数 | 中英文的「长度」不是一回事，分别标注「约 N 字」「~N words」 |
| 6 | 方案里没写 | 额外加了 `scripts/check-links.mjs` 与打印样式 | 链接检查让 CI 能在发布前拦住坏链；打印样式是一行成本 |

## 评审后修复（2026-12-04）

独立评审跑出 4 个 Important，已全部修复并加测试：

| # | 问题 | 修复 |
|---|---|---|
| 1 | 另一种语言缺该年份时，语言切换是死链，并会让 `check-links` 挂掉 CI | `build()` 传入 `altDoc`；缺失时连接到对方栏目页（`scripts/lib/pages.mjs`、`scripts/build.mjs`） |
| 2 | 测试写死 96 篇 / 1977–2024，新增一年就 5 个失败，CI 在 `npm test` 阻断 | 计数、首尾年份、页数全部从 `loadSite()` 派生；单测改用临时 fixture root |
| 3 | `--out .` 会先清空仓库再失败 | `assertSafeOutDir()` 拒绝仓库根、上级目录与源码目录 |
| 4 | 窄屏禁用 JS 时侧栏不可达；抽屉关闭后仍能被 Tab 聚焦 | `html.no-js` + CSS 兜底；`site.js` 用 `inert` 管理抽屉，Esc 关闭后焦点回按钮 |

同时修掉的 Minor：meta description 丢空格、空栏目渲染「0 篇」、同名目录导致构建失败、无一级标题时页面标题为空、`--watch` 目录不存在时崩溃、预览服务器畸形 URL 崩溃、中文页 aria-label 仍是英文、打印时 `pre` 仍溢出、Workflow 权限过宽 / `cancel-in-progress` 会打断部署、`defaultLang` 死配置。
