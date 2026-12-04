import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import defaultConfig from '../../site.config.mjs';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

const YEAR_FILE = /^(\d{4})\.md$/;

/**
 * 读取配置里的所有栏目，返回带内容的站点对象。
 * 目录不存在时该语言视为空，不抛错。
 */
export function loadSite(config = defaultConfig, root = ROOT) {
  return {
    ...config,
    sections: config.sections.map((section) => ({
      ...section,
      langs: loadLangs(section, root),
    })),
  };
}

function loadLangs(section, root) {
  const langs = {};
  for (const lang of ['cn', 'en']) {
    langs[lang] = loadLang(section, lang, root);
  }
  return langs;
}

function loadLang(section, lang, root) {
  const dir = section.dirs?.[lang];
  if (!dir) return [];

  const absolute = join(root, dir);
  let entries;
  try {
    if (!statSync(absolute).isDirectory()) return [];
    entries = readdirSync(absolute);
  } catch {
    return [];
  }

  return entries
    .map((name) => YEAR_FILE.exec(name))
    .filter(Boolean)
    // 同名目录（如 1998.md/）不算文档，避免 readFileSync 抛 EISDIR 打断全站构建
    .filter((match) => statSync(join(absolute, match[0]), { throwIfNoEntry: false })?.isFile())
    .map((match) => buildDoc(section.id, lang, dir, match[1], root))
    .sort((a, b) => a.year - b.year);
}

function buildDoc(sectionId, lang, dir, year, root) {
  const sourcePath = join(dir, `${year}.md`);
  const raw = readFileSync(join(root, sourcePath), 'utf8').replace(/\r\n/g, '\n');
  const { title, body } = splitTitle(raw);

  return {
    year: Number(year),
    lang,
    sectionId,
    sourcePath,
    // 首行不是一级标题时退回年份，避免整页标题为空
    title: title || String(year),
    body,
  };
}

/** 取出首个一级标题作为标题，其余作为正文。 */
export function splitTitle(raw) {
  const lines = raw.split('\n');
  const index = lines.findIndex((line) => line.trim() !== '');
  if (index === -1) return { title: '', body: '' };

  const match = /^#\s+(.+?)\s*#*\s*$/.exec(lines[index]);
  if (!match) return { title: '', body: raw };

  return {
    title: match[1],
    body: lines.slice(index + 1).join('\n').replace(/^\n+/, ''),
  };
}

/** 按年份取同一语言下的上一篇 / 下一篇。 */
export function neighbors(docs, year) {
  const index = docs.findIndex((doc) => doc.year === Number(year));
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? docs[index - 1] : null,
    next: index < docs.length - 1 ? docs[index + 1] : null,
  };
}
