// Static server for the "in this world" library. Roots: / -> this library, /lib/ -> the series asset library, /three/ + /fonts/ -> LIB_DEPS.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const ITW = path.resolve(here, '..');
export const LIB = path.resolve(ITW, '../../assets/library');
export function startServer(deps = process.env.LIB_DEPS, port = 0) {
  const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    let f;
    if (u.startsWith('/three/')) f = path.join(deps, 'node_modules/three', u.slice(7));
    else if (u.startsWith('/fonts/')) f = path.join(deps, 'node_modules/@fontsource/anton/files', u.slice(7));
    else if (u.startsWith('/lib/')) f = path.join(LIB, u.slice(5));
    else f = path.join(ITW, u === '/' ? 'viewer.html' : u);
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end('nf ' + u); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); } });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
