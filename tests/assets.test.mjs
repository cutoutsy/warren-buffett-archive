import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { build } from '../scripts/build.mjs';

const out = mkdtempSync(join(tmpdir(), 'buffett-assets-'));

test('构建时复制样式、脚本与图标', () => {
  build({ outDir: out });

  assert.ok(existsSync(join(out, 'assets/style.css')));
  assert.ok(existsSync(join(out, 'assets/site.js')));
  assert.ok(existsSync(join(out, 'assets/favicon.svg')));
});

test('页面引用了样式和脚本，且不带版本号之类的绝对地址', () => {
  build({ outDir: out });
  const html = readFileSync(join(out, 'letters/1990.html'), 'utf8');

  assert.match(html, /href="\.\.\/assets\/style\.css"/);
  assert.match(html, /src="\.\.\/assets\/site\.js" defer/);
});

test('样式包含明暗主题与等宽表格的兜底', () => {
  build({ outDir: out });
  const css = readFileSync(join(out, 'assets/style.css'), 'utf8');

  assert.match(css, /prefers-color-scheme: dark/);
  assert.match(css, /--measure: 68ch/);
  assert.match(css, /\.prose pre[\s\S]*overflow-x: auto/);
});
