// Local preview: README in light and dark at GitHub's README width. Run: npm run preview
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4173;
const WIDTH = 830; // approximate content width of a GitHub profile README

function page() {
  const md = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const themed = (theme) => md.replace(/<picture>[\s\S]*?<img src="([^"]+)-light\.svg"([^>]*)><\/picture>/g, (_, base, rest) => `<img src="${base}-${theme}.svg"${rest}>`);
  const panel = (theme, bg, fg) => `<section style="background:${bg};color:${fg}"><h2>${theme}</h2><div class="md" style="width:${WIDTH}px">${themed(theme)}</div></section>`;
  return `<!doctype html><meta charset="utf-8"><title>Profile preview</title>
<style>body{margin:0;font:14px system-ui;display:flex;gap:0;flex-wrap:nowrap}
section{padding:16px 24px;flex:none}h2{margin:0 0 12px;font-weight:600}
.md img{vertical-align:middle}.md div[align=center]{margin:0 0 8px}.md a{text-decoration:none}</style>
${panel('light', '#ffffff', '#1f2328')}${panel('dark', '#0d1117', '#e6edf3')}`;
}

const types = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(page()); }
  const file = path.normalize(path.join(root, url));
  if (!file.startsWith(path.join(root, 'profile', 'cards')) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
