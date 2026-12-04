import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadSite, neighbors } from '../scripts/lib/content.mjs';

test('按栏目和语言读取，年份升序', () => {
  const site = loadSite();
  const section = site.sections[0];

  assert.equal(section.id, 'letters');
  assert.equal(section.langs.cn.length, 48);
  assert.equal(section.langs.en.length, 48);
  assert.equal(section.langs.cn[0].year, 1977);
  assert.equal(section.langs.cn.at(-1).year, 2024);
  assert.equal(section.langs.en.at(-1).year, 2024);
});

test('每篇文档有标题和正文，正文不含一级标题', () => {
  const doc = loadSite().sections[0].langs.cn.find((d) => d.year === 1990);

  assert.equal(doc.title, '伯克希尔·哈撒韦致股东信 - 1990');
  assert.doesNotMatch(doc.body, /^#\s/m);
  assert.match(doc.body, /^## 报告盈余的来源/m);
  assert.equal(doc.lang, 'cn');
  assert.equal(doc.sectionId, 'letters');
});

test('上一篇下一篇按年份相邻，首尾为 null', () => {
  const docs = loadSite().sections[0].langs.en;

  assert.equal(neighbors(docs, 1990).prev.year, 1989);
  assert.equal(neighbors(docs, 1990).next.year, 1991);
  assert.equal(neighbors(docs, 1977).prev, null);
  assert.equal(neighbors(docs, 2024).next, null);
});

test('缺失的语言目录返回空数组而不报错', () => {
  const site = loadSite({
    title: { cn: 'x', en: 'x' },
    langs: ['cn', 'en'],
    sections: [
      {
        id: 'empty',
        title: { cn: '空', en: 'Empty' },
        dirs: { cn: 'does-not-exist', en: 'does-not-exist-either' },
      },
    ],
  });

  assert.deepEqual(site.sections[0].langs.cn, []);
  assert.deepEqual(site.sections[0].langs.en, []);
});
