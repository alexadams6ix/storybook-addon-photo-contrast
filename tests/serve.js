import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** A folder as a website. Without Access-Control-Allow-Origin, so other addresses may show its pictures but not read them. */
export function serve(folder, port) {
  const server = createServer(async ({ url }, answer) => {
    const path = normalize(new URL(url, 'http://localhost').pathname);
    try {
      const file = await readFile(join(folder, path.endsWith('/') ? `${path}index.html` : path));
      answer.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'text/html' }).end(file);
    } catch {
      answer.writeHead(404).end();
    }
  });
  return new Promise((ready) => { server.listen(port, () => ready(server)); });
}
