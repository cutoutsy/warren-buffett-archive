import { posix } from 'node:path';

/** 页面内部链接一律用相对路径，方便 file:// 打开与子路径部署。 */
export function rel(fromPath, toPath) {
  const value = posix.relative(posix.dirname(fromPath), toPath);
  return value === '' ? '.' : value;
}

export function homePath(lang) {
  return lang === 'cn' ? 'index.html' : `${lang}/index.html`;
}

export function sectionPath(lang, section) {
  return lang === 'cn' ? `${section.id}/index.html` : `${section.id}/${lang}/index.html`;
}

export function docPath(lang, section, year) {
  return lang === 'cn' ? `${section.id}/${year}.html` : `${section.id}/${lang}/${year}.html`;
}

const TEXT = {
  cn: {
    skip: '跳到正文',
    home: '首页',
    archive: '档案',
    years: '年份',
    allYears: '全部年份',
    toc: '目录',
    prev: '上一封',
    next: '下一封',
    count: (chars) => `约 ${chars.toLocaleString('zh-CN')} 字`,
    span: (a, b) => (a === b ? `${a} 年` : `${a}–${b} 年`),
    languageLabel: '语言',
    pagerLabel: '翻页',
    footer: '内容版权归伯克希尔·哈撒韦公司所有，本站仅供个人阅读。',
    items: (n) => `${n} 篇`,
    bilingual: (n) => `${n} 封 · 中英双语`,
    latest: '最新一封',
    other: 'English',
    this: '中文',
  },
  en: {
    skip: 'Skip to content',
    home: 'Home',
    archive: 'Archive',
    years: 'Years',
    allYears: 'All years',
    toc: 'Contents',
    prev: 'Previous letter',
    next: 'Next letter',
    count: (words) => `~${words.toLocaleString('en-US')} words`,
    span: (a, b) => (a === b ? `${a}` : `${a}–${b}`),
    languageLabel: 'Language',
    pagerLabel: 'Letters',
    footer: 'Letters © Berkshire Hathaway Inc. This site is for personal reading.',
    items: (n) => `${n} entries`,
    bilingual: (n) => `${n} letters · Chinese & English`,
    latest: 'Latest letter',
    other: '中文',
    this: 'English',
  },
};

const HTML_LANG = { cn: 'zh-CN', en: 'en' };

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 每个语言下站点的整体年份范围。 */
export function yearSpan(site, lang) {
  const years = site.sections.flatMap((section) => section.langs[lang].map((doc) => doc.year));
  if (!years.length) return null;
  return [Math.min(...years), Math.max(...years)];
}

function layout({
  site,
  lang,
  pageTitle,
  description,
  currentPath,
  altPath,
  sidebar,
  main,
  modifier = '',
}) {
  const t = TEXT[lang];
  const alt = lang === 'cn' ? 'en' : 'cn';

  return `<!doctype html>
<html lang="${HTML_LANG[lang]}" data-lang="${lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(pageTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="icon" href="${rel(currentPath, 'assets/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${rel(currentPath, 'assets/style.css')}">
</head>
<body class="${modifier}">
<a class="skip-link" href="#main">${t.skip}</a>
<header class="topbar">
  <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="sidebar">${t.years}</button>
  <a class="brand" href="${rel(currentPath, homePath(lang))}">${escapeHtml(site.title[lang])}</a>
  <nav class="lang-switch" aria-label="${t.languageLabel}">
    <span aria-current="true">${t.this}</span>
    <a href="${rel(currentPath, altPath)}" hreflang="${HTML_LANG[alt]}">${t.other}</a>
  </nav>
</header>
<div class="shell">
  <aside class="sidebar" id="sidebar">
${sidebar}
  </aside>
  <main id="main" class="main">
${main}
  </main>
</div>
<footer class="footer">
  <p>${escapeHtml(site.title[lang])} · ${t.footer}</p>
</footer>
<script src="${rel(currentPath, 'assets/site.js')}" defer></script>
</body>
</html>
`;
}

function yearGrid(lang, section, docs, currentYear, currentPath, { label, className = 'year-grid' } = {}) {
  const t = TEXT[lang];
  if (!docs.length) return '';

  const items = docs
    .map((doc) => {
      const href = rel(currentPath, docPath(lang, section, doc.year));
      const current = doc.year === currentYear ? ' aria-current="page"' : '';
      return `      <li><a${current} href="${href}">${doc.year}</a></li>`;
    })
    .join('\n');

  return `    <p class="sidebar-title">${label ?? t.years}</p>
    <ol class="${className}">
${items}
    </ol>`;
}

function siteSidebar(site, lang, currentPath) {
  const t = TEXT[lang];
  const items = site.sections
    .map(
      (section) =>
        `      <li><a href="${rel(currentPath, sectionPath(lang, section))}">${escapeHtml(section.title[lang])}</a></li>`,
    )
    .join('\n');

  return `    <p class="sidebar-title">${t.archive}</p>
    <ul class="section-list">
${items}
    </ul>`;
}

function sectionSidebar(lang, section, docs, currentYear, currentPath) {
  const t = TEXT[lang];
  const home = rel(currentPath, homePath(lang));
  const sectionHome = rel(currentPath, sectionPath(lang, section));

  return `    <p class="sidebar-title"><a href="${home}">${t.home}</a> / <a href="${sectionHome}">${escapeHtml(section.title[lang])}</a></p>
${yearGrid(lang, section, docs, currentYear, currentPath)}`;
}

function nav(prev, next, lang, section, currentPath) {
  const t = TEXT[lang];
  const parts = [];

  if (prev) {
    parts.push(
      `      <a class="pager-link" rel="prev" href="${rel(currentPath, docPath(lang, section, prev.year))}"><span>${t.prev}</span><strong>${prev.year}</strong></a>`,
    );
  }
  if (next) {
    parts.push(
      `      <a class="pager-link pager-next" rel="next" href="${rel(currentPath, docPath(lang, section, next.year))}"><span>${t.next}</span><strong>${next.year}</strong></a>`,
    );
  }
  if (!parts.length) return '';

  return `    <nav class="pager" aria-label="${t.pagerLabel}">
${parts.join('\n')}
    </nav>`;
}

function toc(headings, lang) {
  const items = headings.filter((heading) => heading.level >= 2 && heading.level <= 3);
  const h2Count = headings.filter((heading) => heading.level === 2).length;
  if (h2Count < 4) return '';

  const links = items
    .map(
      (heading) =>
        `        <li class="toc-l${heading.level}"><a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`,
    )
    .join('\n');

  return `    <nav class="toc" aria-label="${TEXT[lang].toc}">
      <p class="toc-title">${TEXT[lang].toc}</p>
      <ol>
${links}
      </ol>
    </nav>`;
}

/** 供 meta description 使用的纯文本摘要：去掉 Markdown 记号与代码块，保留词间空格。 */
export function plainText(body, limit = 110) {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*|`_~\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text.length > limit ? `${text.slice(0, limit).trim()}…` : text;
}

export function homePage({ site, lang }) {
  const t = TEXT[lang];
  const currentPath = homePath(lang);
  const altPath = homePath(lang === 'cn' ? 'en' : 'cn');
  const span = yearSpan(site, lang);

  const cards = site.sections
    .map((section) => {
      const docs = section.langs[lang];
      const years = docs.map((doc) => doc.year);
      const range = years.length ? t.span(Math.min(...years), Math.max(...years)) : '';
      const href = rel(currentPath, sectionPath(lang, section));
      const latest = docs.length
        ? ` · <a class="card-latest" href="${rel(currentPath, docPath(lang, section, years.at(-1)))}">${t.latest}</a>`
        : '';
      const meta = docs.length ? `        <p class="card-meta">${range} · ${t.items(docs.length)}${latest}</p>\n` : '';

      return `      <li class="card">
        <a class="card-link" href="${href}">
          <h2>${escapeHtml(section.title[lang])}</h2>
          <p>${escapeHtml(section.intro?.[lang] ?? '')}</p>
        </a>
${meta}      </li>`;
    })
    .join('\n');

  const main = `    <section class="hero">
      <p class="kicker">${t.archive}</p>
      <h1>${escapeHtml(site.title[lang])}</h1>
      <p class="lede">${escapeHtml(site.description?.[lang] ?? '')}</p>
      ${span ? `<p class="stats">${t.span(span[0], span[1])} · ${t.bilingual(site.sections.flatMap((section) => section.langs[lang]).length)}</p>` : ''}
    </section>
    <ul class="cards">
${cards}
    </ul>`;

  return layout({
    site,
    lang,
    pageTitle: `${site.title[lang]} · ${site.description?.[lang] ?? ''}`,
    description: site.description?.[lang] ?? '',
    currentPath,
    altPath,
    sidebar: siteSidebar(site, lang, currentPath),
    main,
    modifier: 'page-home',
  });
}

export function sectionPage({ site, lang, section }) {
  const t = TEXT[lang];
  const docs = section.langs[lang];
  const currentPath = sectionPath(lang, section);
  const altPath = sectionPath(lang === 'cn' ? 'en' : 'cn', section);
  const years = docs.map((doc) => doc.year);
  const range = years.length ? t.span(Math.min(...years), Math.max(...years)) : '';

  const main = `    <header class="section-head">
      <p class="kicker"><a href="${rel(currentPath, homePath(lang))}">${t.home}</a></p>
      <h1>${escapeHtml(section.title[lang])}</h1>
      <p class="lede">${escapeHtml(section.intro?.[lang] ?? '')}</p>
      ${years.length ? `<p class="stats">${range} · ${t.items(docs.length)}</p>` : ''}
    </header>
${yearGrid(lang, section, docs, null, currentPath, { label: t.allYears, className: 'year-grid year-grid--all' })}`;

  return layout({
    site,
    lang,
    pageTitle: `${section.title[lang]} · ${site.title[lang]}`,
    description: section.intro?.[lang] ?? site.description?.[lang] ?? '',
    currentPath,
    altPath,
    sidebar: sectionSidebar(lang, section, docs, null, currentPath),
    main,
    modifier: 'page-section',
  });
}

export function docPage({ site, lang, section, doc, docs, prev, next, content, stats, altDoc = null }) {
  const t = TEXT[lang];
  const altLang = lang === 'cn' ? 'en' : 'cn';
  const currentPath = docPath(lang, section, doc.year);
  // 另一种语言没有这一篇时，切换到它的栏目页，避免死链。
  const altPath = altDoc ? docPath(altLang, section, altDoc.year) : sectionPath(altLang, section);
  const amount = lang === 'cn' ? stats?.chars : stats?.words;
  const meta = [doc.year, amount ? t.count(amount) : ''].filter(Boolean).join(' · ');
  const heading = doc.title || String(doc.year);

  const main = `    <article class="letter">
      <header class="letter-head">
        <p class="kicker"><a href="${rel(currentPath, sectionPath(lang, section))}">${escapeHtml(section.title[lang])}</a></p>
        <h1>${escapeHtml(heading)}</h1>
        <p class="meta">${escapeHtml(meta)}</p>
      </header>
${toc(content.headings, lang)}
      <div class="prose">
${content.html}      </div>
    </article>
${nav(prev, next, lang, section, currentPath)}`;

  return layout({
    site,
    lang,
    pageTitle: `${heading} · ${site.title[lang]}`,
    description: plainText(doc.body),
    currentPath,
    altPath,
    sidebar: sectionSidebar(lang, section, docs, doc.year, currentPath),
    main,
    modifier: 'page-letter',
  });
}
