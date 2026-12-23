// Validates every generated SVG and renders PNG snapshots (static, finished state).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'cards');
const snapDir = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (snapDir) fs.mkdirSync(snapDir, { recursive: true });

const BAD = [/<script/i, /\son[a-z]+\s*=/i, /<foreignObject/i, /<image/i, /@import/, /url\(\s*['"]?https?:/i, /href\s*=\s*["']https?:/i, /:hover/];

// Well-formedness: tags balanced, attributes quoted.
function wellFormed(xml) {
  const stack = [];
  const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<[^>]*>/g;
  let m, pos = 0;
  while ((m = re.exec(xml))) {
    const between = xml.slice(pos, m.index);
    if (/[<]/.test(between)) return 'stray <';
    pos = re.lastIndex;
    if (!m[2]) { if (m[0].startsWith('<!--') || m[0].startsWith('<?')) continue; return `bad tag ${m[0].slice(0, 40)}`; }
    if (m[1]) { if (stack.pop() !== m[2]) return `mismatched </${m[2]}>`; }
    else if (!m[4]) stack.push(m[2]);
  }
  return stack.length ? `unclosed <${stack.pop()}>` : null;
}

let fail = 0;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
for (const f of files) {
  const xml = fs.readFileSync(path.join(dir, f), 'utf8');
  const errs = [];
  const wf = wellFormed(xml);
  if (wf) errs.push('XML: ' + wf);
  for (const b of BAD) if (b.test(xml)) errs.push('forbidden: ' + b);
  if (!xml.includes('prefers-reduced-motion')) errs.push('no reduced-motion rule');
  if (!/@font-face/.test(xml)) errs.push('no embedded font');
  try {
    const img = sharp(Buffer.from(xml));
    const meta = await img.metadata();
    if (snapDir) await sharp(Buffer.from(xml)).png().toFile(path.join(snapDir, f.replace('.svg', '.png')));
    else await img.png().toBuffer();
    console.log(`${errs.length ? 'FAIL' : 'ok  '} ${f.padEnd(40)} ${meta.width}x${meta.height}  ${(xml.length / 1024).toFixed(0)} KB`);
  } catch (e) { errs.push('render: ' + e.message); }
  if (errs.length) { fail++; console.log('   ' + errs.join('\n   ')); }
}
console.log(fail ? `${fail} file(s) failed` : `All ${files.length} SVGs valid`);
process.exit(fail ? 1 : 0);
