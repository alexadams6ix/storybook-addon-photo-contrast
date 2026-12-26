import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

/** A folder as a website. Other addresses may read its fonts and style sheets, as with Google Fonts, but only show its pictures. */
export function serve(folder, port) {
  const server = createServer(async ({ url }, answer) => {
    const path = normalize(new URL(url, 'http://localhost').pathname);
    try {
      const file = await readFile(join(folder, path.endsWith('/') ? `${path}index.html` : path));
      answer.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'text/html', ...(/\.(css|ttf)$/.test(path) && { 'Access-Control-Allow-Origin': '*' }) }).end(file);
    } catch {
      answer.writeHead(404).end();
    }
  });
  return new Promise((ready) => { server.listen(port, () => ready(server)); });
}
