#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { ROOT } from './lib/content.mjs';

const DIST = join(ROOT, 'dist');
const VOID = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'source', 'wbr', 'area', 'base', 'col', 'embed', 'param', 'track']);

function walk(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(path, name) : [name];
  });
}

function checkTags(html) {
  const problems = [];
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g;
  let match;

  while ((match = tag.exec(text))) {
    const [, closing, name, , selfClosing] = match;
    const lower = name.toLowerCase();
    if (VOID.has(lower) || selfClosing) continue;

    if (!closing) {
      stack.push(lower);
    } else if (stack.pop() !== lower) {
      problems.push(`意外闭合 </${lower}>`);
      if (problems.length > 3) break;
    }
  }

  if (stack.length) problems.push(`未闭合 <${stack.slice(-3).join('>, <')}>`);
  return problems;
}

function checkFragment(html, id) {
  const pattern = new RegExp(`\\sid="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`);
  return pattern.test(html);
}

const files = walk(DIST).filter((file) => file.endsWith('.html'));
const problems = [];

for (const file of files) {
  const html = readFileSync(join(DIST, file), 'utf8');

  for (const issue of checkTags(html)) problems.push(`${file}: ${issue}`);

  for (const [, href] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (!href || href.startsWith('data:') || href.startsWith('mailto:') || href.startsWith('http')) continue;

    if (href.startsWith('#')) {
      const id = decodeURIComponent(href.slice(1));
      if (id && !checkFragment(html, id)) problems.push(`${file}: 锚点不存在 ${href}`);
      continue;
    }

    const [pathPart] = href.split('#');
    const target = resolve(DIST, dirname(file), pathPart);
    if (!existsSync(target)) problems.push(`${file}: 链接目标不存在 ${href}`);
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} 处问题`);
  for (const problem of problems.slice(0, 40)) console.error('  ·', problem);
  process.exit(1);
}

console.log(`✓ ${files.length} 个页面：链接、锚点、标签配对全部通过`);
