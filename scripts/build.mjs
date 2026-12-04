#!/usr/bin/env node
import { cpSync, mkdirSync, rmSync, writeFileSync, watch } from 'node:fs';
import { join, resolve } from 'node:path';

import { loadSite, neighbors, ROOT } from './lib/content.mjs';
import { render } from './lib/markdown.mjs';
import { docPage, docPath, homePage, homePath, sectionPage, sectionPath } from './lib/pages.mjs';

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
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  let pages = 0;
  const langs = site.langs ?? ['cn', 'en'];

  for (const lang of langs) {
    writePage(outDir, homePath(lang), homePage({ site, lang }));
    pages += 1;

    for (const section of site.sections) {
      const docs = section.langs[lang] ?? [];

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
          }),
        );
        pages += 1;
      }
    }
  }

  cpSync(join(ROOT, 'site/assets'), join(outDir, 'assets'), { recursive: true });

  return { pages, outDir };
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
    watch(join(ROOT, dir), { recursive: true }, () => {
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
