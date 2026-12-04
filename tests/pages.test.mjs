import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadSite, neighbors } from '../scripts/lib/content.mjs';
import { render } from '../scripts/lib/markdown.mjs';
import { docPage, homePage, sectionPage } from '../scripts/lib/pages.mjs';

const site = loadSite();
const section = site.sections[0];

function page(year, lang = 'cn') {
  const docs = section.langs[lang];
  const doc = docs.find((d) => d.year === year);
  const { prev, next } = neighbors(docs, year);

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
  });
}

test('中文正文页链到英文同一年份', () => {
  assert.match(page(1990), /href="en\/1990\.html"/);
});

test('英文正文页链回中文同一年份', () => {
  assert.match(page(1990, 'en'), /href="\.\.\/1990\.html"/);
});

test('相邻年份链接与首尾边界', () => {
  const html = page(1990);
  assert.match(html, /href="1989\.html"/);
  assert.match(html, /href="1991\.html"/);

  const first = page(1977);
  assert.doesNotMatch(first, /rel="prev"/);
  assert.match(first, /rel="next"/);
});

test('年份编号在侧栏高亮当前页', () => {
  const html = page(1990);
  assert.match(html, /<a aria-current="page" href="1990\.html">1990<\/a>/);
});

test('所有站内链接和资源都是相对路径', () => {
  for (const html of [page(1990), page(2014, 'en'), homePage({ site, lang: 'cn' }), sectionPage({ site, lang: 'en', section })]) {
    assert.doesNotMatch(html, /(?:href|src)="\//);
  }
});

test('英文页文案为英文，且 html lang 正确', () => {
  const html = page(2014, 'en');
  assert.match(html, /<html lang="en"/);
  assert.match(html, />Contents</);
  assert.match(html, /Previous letter/);
});

test('首页列出栏目与年份范围', () => {
  const html = homePage({ site, lang: 'cn' });
  assert.match(html, /href="letters\/index\.html"/);
  assert.match(html, /致股东信/);
  assert.match(html, /1977–2024 年/);
});

test('栏目页列出全部 48 个年份', () => {
  const html = sectionPage({ site, lang: 'cn', section });
  const years = new Set(html.match(/href="\d{4}\.html"/g) ?? []);
  assert.equal(years.size, 48);
});

test('长文出现目录，短文不出现', () => {
  assert.match(page(1990), /class="toc"/);

  const short = {
    ...section,
    langs: { cn: [{ ...section.langs.cn[0], year: 1977, body: '简短内容\n' }], en: [] },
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
    stats: { chars: 4, words: 2 },
  });
  assert.doesNotMatch(html, /class="toc"/);
});
