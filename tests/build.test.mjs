import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { loadSite, ROOT } from '../scripts/lib/content.mjs';
import { assertSafeOutDir, build, countChars, countWords } from '../scripts/build.mjs';

const site = loadSite();
const section = site.sections[0];
const docsPerLang = section.langs.cn.length;
const out = mkdtempSync(join(tmpdir(), 'buffett-site-'));

function listFiles(dir, prefix = '') {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    return statSync(path).isDirectory() ? listFiles(path, relative) : [relative];
  });
}

test('构建产出与正文数量一致的页面和 4 个索引页', () => {
  build({ outDir: out });
  const files = listFiles(out);

  assert.equal(files.filter((file) => /^letters\/(en\/)?\d{4}\.html$/.test(file)).length, docsPerLang * 2);
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('en/index.html'));
  assert.ok(files.includes('letters/index.html'));
  assert.ok(files.includes('letters/en/index.html'));
  assert.equal(files.filter((file) => file.endsWith('.html')).length, docsPerLang * 2 + 4);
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

  const fenced = readFileSync(join(out, 'letters/2006.html'), 'utf8');
  assert.match(fenced, /<pre><code class="language-text">/);
});

test('拒绝把仓库根目录或源码目录当作输出', () => {
  assert.throws(() => assertSafeOutDir(ROOT), /拒绝/);
  assert.throws(() => assertSafeOutDir(join(ROOT, 'cn')), /拒绝/);
  assert.throws(() => assertSafeOutDir(join(ROOT, '..')), /拒绝/);
  assert.doesNotThrow(() => assertSafeOutDir(join(ROOT, 'dist')));
});

test('单语言内容也能构建，语言切换指向已存在的栏目页', () => {
  const root = mkdtempSync(join(tmpdir(), 'buffett-one-lang-'));
  mkdirSync(join(root, 'cn'));
  writeFileSync(join(root, 'cn/1990.md'), '# 测试信 - 1990\n\n正文内容。\n');

  const oneLang = loadSite(
    {
      title: { cn: '测试站', en: 'Test Site' },
      description: { cn: '测试', en: 'Test' },
      langs: ['cn', 'en'],
      sections: [
        {
          id: 'letters',
          title: { cn: '信', en: 'Letters' },
          intro: { cn: '测试', en: 'Test' },
          dirs: { cn: 'cn', en: 'en' },
        },
      ],
    },
    root,
  );

  const target = mkdtempSync(join(tmpdir(), 'buffett-one-lang-out-'));
  build({ outDir: target, site: oneLang });

  const html = readFileSync(join(target, 'letters/1990.html'), 'utf8');
  assert.match(html, /href="en\/index\.html"/);
  assert.ok(existsSync(join(target, 'letters/en/index.html')));
});

test('中英文字数统计可用', () => {
  assert.equal(countChars('**粗体** 与 `代码`'), 5);
  assert.equal(countWords('Berkshire’s annual letter, 1977.'), 4);
});
