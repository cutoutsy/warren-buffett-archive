import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { build, countChars, countWords } from '../scripts/build.mjs';

const out = mkdtempSync(join(tmpdir(), 'buffett-site-'));

function listFiles(dir, prefix = '') {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    return statSync(path).isDirectory() ? listFiles(path, relative) : [relative];
  });
}

test('构建产出 96 篇正文与 4 个索引页', () => {
  build({ outDir: out });
  const files = listFiles(out);

  assert.equal(files.filter((file) => /^letters\/(en\/)?\d{4}\.html$/.test(file)).length, 96);
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('en/index.html'));
  assert.ok(files.includes('letters/index.html'));
  assert.ok(files.includes('letters/en/index.html'));
});

test('重复构建不残留旧文件', () => {
  writeFileSync(join(out, 'letters/9999.html'), 'stale');
  build({ outDir: out });

  assert.equal(existsSync(join(out, 'letters/9999.html')), false);
});

test('正文页含真实的 Markdown 渲染结果', () => {
  build({ outDir: out });
  const html = readFileSync(join(out, 'letters/1990.html'), 'utf8');
  assert.match(html, /<table>/);
  assert.match(html, /报告盈余的来源/);

  const fenced = readFileSync(join(out, 'letters/2006.html'), 'utf8');
  assert.match(fenced, /<pre><code class="language-text">/);
});

test('中英文字数统计可用', () => {
  assert.equal(countChars('**粗体** 与 `代码`'), 5);
  assert.equal(countWords('Berkshire’s annual letter, 1977.'), 4);
});
