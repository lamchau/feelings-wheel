import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/instructions.html', ['instructions.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/wheel.mjs', ['wheel.mjs', 'text/javascript']],
  ['/full-wheel.mjs', ['full-wheel.mjs', 'text/javascript']],
  ['/palette.mjs', ['palette.mjs', 'text/javascript']],
  ['/history.mjs', ['history.mjs', 'text/javascript']],
  ['/locales/en.mjs', ['locales/en.mjs', 'text/javascript']],
]);
const port = Number(process.env.PORT ?? 4173);
const source = new URL('../src/', import.meta.url);

createServer(async (request, response) => {
  const pathname = request.url?.split('?')[0];
  if (!files.has(pathname)) {
    response.writeHead(404).end();
    return;
  }
  const [file, type] = files.get(pathname);
  try {
    const body = await readFile(new URL(file, source));
    response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }).end(body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Feelings Wheel: http://127.0.0.1:${port}`);
});
