#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync, watch } from 'node:fs';
import { join, resolve, sep } from 'node:path';

import { loadSite, neighbors, ROOT } from './lib/content.mjs';
import { render } from './lib/markdown.mjs';
import { docPage, docPath, homePage, homePath, sectionPage, sectionPath } from './lib/pages.mjs';

/** 会被构建清空的目录，绝不能作为输出目录。 */
const PROTECTED_DIRS = ['.git', 'cn', 'en', 'content', 'site', 'scripts', 'tests', 'docs', 'node_modules'];

/**
 * 输出目录会被 rm -rf，先挡住「仓库根、上级目录、源码目录」这几种误操作。
 */
export function assertSafeOutDir(outDir) {
  const target = resolve(outDir);
  const root = resolve(ROOT);

  if (target === root) throw new Error(`拒绝清空仓库根目录作为输出：${target}`);
  if (root.startsWith(target + sep)) throw new Error(`拒绝输出到仓库的上级目录：${target}`);

  for (const name of PROTECTED_DIRS) {
    const dir = join(root, name);
    if (target === dir || target.startsWith(dir + sep)) {
      throw new Error(`拒绝清空受保护的目录：${target}`);
    }
  }

  return target;
}

/** 字符数：中文按字，用于「约 N 字」。去掉 Markdown 记号与代码块。 */
export function countChars(body) {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*`|_~[\]-]+/g, ' ');
  return text.replace(/\s/g, '').length;
}

/** 词数：英文按空白切分，用于「~N words」。 */
export function countWords(body) {
  const text = body.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`|_~[\]]+/g, ' ');
  return (text.match(/[A-Za-z0-9][A-Za-z0-9'’.-]*/g) ?? []).length;
}

function writePage(outDir, path, html) {
  const target = join(outDir, path);
  mkdirSync(join(target, '..'), { recursive: true });
  writeFileSync(target, html);
}

/**
 * 生成整个站点。先清空输出目录，保证重复构建幂等。
 * @returns {{ pages: number, outDir: string }}
 */
export function build({ outDir = join(ROOT, 'dist'), site = loadSite() } = {}) {
  const target = assertSafeOutDir(outDir);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });

  let pages = 0;
  const langs = site.langs ?? ['cn', 'en'];

  for (const lang of langs) {
    writePage(outDir, homePath(lang), homePage({ site, lang }));
    pages += 1;

    for (const section of site.sections) {
      const docs = section.langs[lang] ?? [];
      const altDocs = section.langs[lang === 'cn' ? 'en' : 'cn'] ?? [];

      writePage(outDir, sectionPath(lang, section), sectionPage({ site, lang, section }));
      pages += 1;

      for (const doc of docs) {
        const { prev, next } = neighbors(docs, doc.year);
        writePage(
          outDir,
          docPath(lang, section, doc.year),
          docPage({
            site,
            lang,
            section,
            doc,
            docs,
            prev,
            next,
            content: render(doc.body),
            stats: { chars: countChars(doc.body), words: countWords(doc.body) },
            altDoc: altDocs.find((candidate) => candidate.year === doc.year) ?? null,
          }),
        );
        pages += 1;
      }
    }
  }

  cpSync(join(ROOT, 'site/assets'), join(target, 'assets'), { recursive: true });

  return { pages, outDir: target };
}

function parseArgs(argv) {
  const options = { watch: false, outDir: join(ROOT, 'dist') };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--watch') options.watch = true;
    else if (argv[i] === '--out') options.outDir = resolve(argv[i + 1] ?? options.outDir);
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const started = Date.now();
  const { pages } = build({ outDir: options.outDir });
  console.log(`✓ ${pages} 个页面 → ${options.outDir}（${Date.now() - started}ms）`);

  if (!options.watch) return;

  const site = loadSite();
  const dirs = site.sections.flatMap((section) => Object.values(section.dirs ?? {}));
  let timer = null;

  console.log(`✎ 监听 ${dirs.join('、')} 的改动，Ctrl+C 退出`);
  for (const dir of new Set(dirs)) {
    const absolute = join(ROOT, dir);
    if (!existsSync(absolute)) {
      console.warn(`⚠ 跳过不存在的目录：${dir}`);
      continue;
    }

    watch(absolute, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          const next = build({ outDir: options.outDir });
          console.log(`✓ 已重建 ${next.pages} 个页面`);
        } catch (error) {
          console.error('构建失败：', error.message);
        }
      }, 120);
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
