#!/usr/bin/env node
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

import { ROOT } from './lib/content.mjs';

const ROOT_DIR = join(ROOT, 'dist');
const PORT = Number(process.env.PORT ?? 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('400 Bad Request');
    return;
  }

  let path = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let file = join(ROOT_DIR, path);

  if (!file.startsWith(ROOT_DIR)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    response.writeHead(404, { 'content-type': TYPES['.html'] });
    response.end('<h1>404</h1><p>页面不存在。先运行 <code>npm run build</code>。</p>');
    return;
  }

  response.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
});

server.listen(PORT, '127.0.0.1', () => {
  if (!existsSync(join(ROOT_DIR, 'index.html'))) {
    console.warn('⚠ dist/ 为空，先运行 npm run build');
  }
  console.log(`▸ 本地预览 http://127.0.0.1:${PORT}/`);
});
