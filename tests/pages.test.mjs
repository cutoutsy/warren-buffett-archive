import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadSite, neighbors } from '../scripts/lib/content.mjs';
import { render } from '../scripts/lib/markdown.mjs';
import { docPage, homePage, sectionPage } from '../scripts/lib/pages.mjs';

const site = loadSite();
const section = site.sections[0];
const cnDocs = section.langs.cn;
const year = cnDocs[Math.floor(cnDocs.length / 2)].year;
const withToc = (docs) => docs.find((doc) => (doc.body.match(/^## /gm) ?? []).length >= 4);
const longDoc = withToc(cnDocs);
const longEnDoc = withToc(section.langs.en);

function page(targetYear, lang = 'cn', options = {}) {
  const docs = section.langs[lang];
  const doc = docs.find((item) => item.year === targetYear);
  const { prev, next } = neighbors(docs, targetYear);
  const other = section.langs[lang === 'cn' ? 'en' : 'cn'];
  const altDoc = options.altDoc === undefined
    ? (other.find((item) => item.year === targetYear) ?? null)
    : options.altDoc;

  return docPage({
    site,
    lang,
    section,
    doc,
    docs,
    prev,
    next,
    content: render(doc.body),
    stats: { chars: 9500, words: 5100 },
    altDoc,
  });
}

test('中文正文页链到英文同一年份', () => {
  assert.match(page(year), new RegExp(`href="en/${year}\\.html"`));
});

test('英文正文页链回中文同一年份', () => {
  assert.match(page(year, 'en'), new RegExp(`href="\\.\\./${year}\\.html"`));
});

test('另一种语言缺这一篇时，语言切换退回栏目页而不是死链', () => {
  const html = page(year, 'cn', { altDoc: null });
  assert.match(html, /href="en\/index\.html"/);
  assert.doesNotMatch(html, new RegExp(`href="en/${year}\\.html"`));
});

test('相邻年份链接与首尾边界', () => {
  const index = cnDocs.findIndex((doc) => doc.year === year);
  const html = page(year);
  assert.match(html, new RegExp(`href="${cnDocs[index - 1].year}\\.html"`));
  assert.match(html, new RegExp(`href="${cnDocs[index + 1].year}\\.html"`));

  const first = page(cnDocs[0].year);
  assert.doesNotMatch(first, /rel="prev"/);
  assert.match(first, /rel="next"/);

  const last = page(cnDocs.at(-1).year);
  assert.doesNotMatch(last, /rel="next"/);
});

test('年份编号在侧栏高亮当前页', () => {
  const html = page(year);
  assert.match(html, new RegExp(`<a aria-current="page" href="${year}\\.html">${year}</a>`));
});

test('所有站内链接和资源都是相对路径', () => {
  const pages = [
    page(year),
    page(year, 'en'),
    homePage({ site, lang: 'cn' }),
    sectionPage({ site, lang: 'en', section }),
  ];

  for (const html of pages) {
    assert.doesNotMatch(html, /(?:href|src)="\//);
  }
});

test('英文页文案为英文，html lang 与 aria-label 同步', () => {
  const html = page(longEnDoc.year, 'en');
  assert.match(html, /<html lang="en"/);
  assert.match(html, />Contents</);
  assert.match(html, /Previous letter/);
  assert.match(html, /aria-label="Language"/);
});

test('中文页的 aria-label 用中文', () => {
  const html = page(longDoc.year);
  assert.match(html, /aria-label="语言"/);
  assert.match(html, /aria-label="翻页"/);
});

test('首页列出栏目与年份范围', () => {
  const html = homePage({ site, lang: 'cn' });
  assert.match(html, /href="letters\/index\.html"/);
  assert.match(html, /致股东信/);
  assert.match(html, /\d{4}–\d{4} 年/);
});

test('栏目页列出全部年份，且不重复', () => {
  const html = sectionPage({ site, lang: 'cn', section });
  const years = new Set(html.match(/href="\d{4}\.html"/g) ?? []);
  assert.equal(years.size, cnDocs.length);
});

test('h2 达到 4 个才生成目录，短文不生成', () => {
  assert.match(page(longDoc.year), /class="toc"/);

  const short = {
    ...section,
    langs: {
      cn: [{ ...cnDocs[0], year: 1977, body: '简短内容\n\n## 只有一个标题\n' }],
      en: [],
    },
  };
  const html = docPage({
    site,
    lang: 'cn',
    section: short,
    doc: short.langs.cn[0],
    docs: short.langs.cn,
    prev: null,
    next: null,
    content: render(short.langs.cn[0].body),
    stats: { chars: 12, words: 2 },
    altDoc: null,
  });

  assert.doesNotMatch(html, /class="toc"/);
});
