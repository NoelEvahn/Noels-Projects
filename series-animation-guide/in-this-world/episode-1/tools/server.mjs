// Static server for Episode 1. Roots: /ep/ -> this episode, /itw/ -> in-this-world/library, /lib/ -> the doubling series library (read-only),
// /three/ + /fonts/ -> DEPS (a folder holding node_modules with three@0.170.0 and @fontsource/anton).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const EP = path.resolve(here, '..'), ITW = path.resolve(EP, '../library'), LIB = path.resolve(EP, '../../assets/library');
const T = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
export function startServer(deps = process.env.LIB_DEPS, port = 0) {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]); let f;
    if (u.startsWith('/three/')) f = path.join(deps, 'node_modules/three', u.slice(7));
    else if (u.startsWith('/fonts/')) f = path.join(deps, 'node_modules/@fontsource/anton/files', u.slice(7));
    else if (u.startsWith('/lib/')) f = path.join(LIB, u.slice(5));
    else if (u.startsWith('/itw/')) f = path.join(ITW, u.slice(5));
    else if (u.startsWith('/ep/')) f = path.join(EP, u.slice(4));
    else { res.writeHead(404); return res.end('nf ' + u); }
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end('nf ' + u); } else { res.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); } });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
