import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { loadSite, neighbors, splitTitle } from '../scripts/lib/content.mjs';

const site = loadSite();
const section = site.sections[0];

test('按栏目和语言读取，年份升序且不重复', () => {
  assert.equal(section.id, 'letters');
  assert.ok(section.langs.cn.length >= 40, '正文至少应有 40 年');
  assert.equal(section.langs.en.length, section.langs.cn.length);

  const years = section.langs.cn.map((doc) => doc.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  assert.equal(new Set(years).size, years.length);
});

test('每篇文档有非空标题，正文不含一级标题', () => {
  for (const lang of ['cn', 'en']) {
    for (const doc of section.langs[lang]) {
      assert.ok(doc.title.length > 0, `${lang}/${doc.year} 缺少标题`);
      assert.equal(doc.lang, lang);
      assert.equal(doc.sectionId, 'letters');
      assert.doesNotMatch(doc.body, /^#\s/m, `${lang}/${doc.year} 正文里有多余的一级标题`);
    }
  }
});

test('上一篇下一篇按年份相邻，首尾为 null', () => {
  const docs = section.langs.en;
  const middle = docs[Math.floor(docs.length / 2)];

  assert.equal(neighbors(docs, middle.year).prev.year, docs[docs.indexOf(middle) - 1].year);
  assert.equal(neighbors(docs, middle.year).next.year, docs[docs.indexOf(middle) + 1].year);
  assert.equal(neighbors(docs, docs[0].year).prev, null);
  assert.equal(neighbors(docs, docs.at(-1).year).next, null);
});

test('缺失的语言目录返回空数组而不报错', () => {
  const empty = loadSite({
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

  assert.deepEqual(empty.sections[0].langs.cn, []);
  assert.deepEqual(empty.sections[0].langs.en, []);
});

test('首行不是一级标题时用年份兜底，目录名不当作文件', () => {
  const root = mkdtempSync(join(tmpdir(), 'buffett-content-'));
  mkdirSync(join(root, 'cn'));
  mkdirSync(join(root, 'cn', '1999.md')); // 同名目录，应被忽略
  writeFileSync(join(root, 'cn', '1998.md'), '没有标题的正文\n');

  const loaded = loadSite(
    {
      title: { cn: '测试', en: 'Test' },
      langs: ['cn', 'en'],
      sections: [{ id: 'letters', title: { cn: '信', en: 'Letters' }, dirs: { cn: 'cn', en: 'en' } }],
    },
    root,
  );

  assert.equal(loaded.sections[0].langs.cn.length, 1);
  assert.equal(loaded.sections[0].langs.cn[0].title, '1998');
  assert.equal(splitTitle('# 标题\n\n正文\n').title, '标题');
  assert.equal(splitTitle('# 标题\n\n正文\n').body, '正文\n');
});
