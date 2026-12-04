import MarkdownIt from 'markdown-it';

const md = new MarkdownIt({
  html: false,
  linkify: false,
  typographer: false,
  breaks: false,
});

const defaultHeadingOpen =
  md.renderer.rules.heading_open ??
  ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const inline = tokens[idx + 1];
  const text = inlineText(inline);
  const id = uniqueSlug(text, env);

  token.attrSet('id', id);
  env.headings.push({ level: Number(token.tag.slice(1)), id, text });

  return defaultHeadingOpen(tokens, idx, options, env, self);
};

/**
 * 渲染 Markdown 正文，返回 HTML 与其中的标题列表。
 * 标题锚点保证同页唯一。
 */
export function render(source) {
  const env = { headings: [], slugs: new Set() };
  const html = md.render(source, env);
  return { html, headings: env.headings };
}

/** 渲染行内 Markdown（用于标题、摘要等单行文本）。 */
export function renderInline(source) {
  return md.renderInline(source);
}

/** 生成锚点：保留中英文与数字，其余字符作为分隔。 */
export function slugify(text) {
  const cleaned = String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleaned || 'section';
}

function uniqueSlug(text, env) {
  const base = slugify(text);
  let candidate = base;
  let counter = 1;

  while (env.slugs.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }

  env.slugs.add(candidate);
  return candidate;
}

function inlineText(inline) {
  if (!inline?.children) return inline?.content ?? '';

  return inline.children
    .filter((child) => child.type === 'text' || child.type === 'code_inline')
    .map((child) => child.content)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
