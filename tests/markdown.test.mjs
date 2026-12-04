import { test } from 'node:test';
import assert from 'node:assert/strict';

import { render, slugify } from '../scripts/lib/markdown.mjs';

test('GFM 表格渲染为 table，并保留对齐', () => {
  const { html } = render('| a | b |\n| ---: | :--- |\n| 1 | 2 |\n');

  assert.match(html, /<table>/);
  assert.match(html, /style="text-align:right"/);
  assert.match(html, /<td style="text-align:right">1<\/td>/);
});

test('围栏块原样保留，中文与空格不被改写', () => {
  const { html } = render('```text\n净资产  10.0\n```');

  assert.match(html, /<pre><code class="language-text">净资产 {2}10\.0/);
});

test('标题生成中文锚点，重复时追加序号', () => {
  const { headings } = render('## 保险\n\n## 保险\n\n### 保险-1\n');

  assert.deepEqual(
    headings.map((h) => h.id),
    ['保险', '保险-1', '保险-1-1'],
  );
  assert.deepEqual(
    headings.map((h) => h.level),
    [2, 2, 3],
  );
});

test('标题内强调标记不进入锚点文本', () => {
  const { headings } = render('## **重要** 事项\n');

  assert.equal(headings[0].text, '重要 事项');
  assert.equal(headings[0].id, '重要-事项');
});

test('原始 HTML 被转义，不会执行', () => {
  const { html } = render('<script>alert(1)</script>\n');

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('强调、分隔线按 Markdown 渲染', () => {
  const { html } = render('**粗体** 与 *斜体*\n\n---\n');

  assert.match(html, /<strong>粗体<\/strong>/);
  assert.match(html, /<em>斜体<\/em>/);
  assert.match(html, /<hr>/);
});

test('slugify 去掉标点，保留中英文', () => {
  assert.equal(slugify('错误——是的，我们在伯克希尔也会犯错'), '错误-是的-我们在伯克希尔也会犯错');
  assert.equal(slugify('Buffett’s Letter #1'), 'buffetts-letter-1');
  assert.equal(slugify('   '), 'section');
});
