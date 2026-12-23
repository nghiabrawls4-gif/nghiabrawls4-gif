import fs from 'node:fs';
import subsetFont from 'subset-font';

const fontPath = (w) =>
  new URL(`../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, import.meta.url);
let fontBufs = null;
const getFonts = () => (fontBufs ||= { 400: fs.readFileSync(fontPath(400)), 700: fs.readFileSync(fontPath(700)) });

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function lerpColor(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/** n shades interpolated across ramp[1..4] (the non-empty colours). */
export function shades(ramp, n = 7) {
  const stops = ramp.slice(1);
  return Array.from({ length: n }, (_, i) => {
    const p = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(p));
    return lerpColor(stops[k], stops[k + 1], p - k);
  });
}

export function wrap(str, max) {
  const lines = [];
  let cur = '';
  for (const word of str.split(/\s+/)) {
    if (cur && (cur + ' ' + word).length > max) { lines.push(cur); cur = word; }
    else cur = cur ? cur + ' ' + word : word;
  }
  if (cur) lines.push(cur);
  return lines;
}

export const fmtNum = (n) => (n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + 'k' : String(n));

const KEYFRAMES = `
@keyframes pop{0%{opacity:0;transform:scale(.1)}3%{opacity:1;transform:scale(1.2)}5%{opacity:1;transform:scale(1)}90%{opacity:1;transform:scale(1)}96%,100%{opacity:0;transform:scale(.1)}}
@keyframes drop{0%{opacity:0;transform:translateY(-80px)}4%{opacity:1;transform:translateY(5px)}6%{opacity:1;transform:translateY(0)}90%{opacity:1;transform:translateY(0)}96%,100%{opacity:0;transform:translateY(24px)}}
@keyframes flip{0%{opacity:0;transform:scaleY(0)}4%{opacity:1;transform:scaleY(1.08)}6%{opacity:1;transform:scaleY(1)}90%{opacity:1;transform:scaleY(1)}96%,100%{opacity:0;transform:scaleY(0)}}
@keyframes fade{0%{opacity:0;transform:translateX(-14px)}4%{opacity:1;transform:translateX(0)}90%{opacity:1;transform:translateX(0)}96%,100%{opacity:0;transform:translateX(0)}}
@keyframes grow{0%{opacity:1;transform:scaleY(0)}6%{opacity:1;transform:scaleY(1)}90%{opacity:1;transform:scaleY(1)}96%,100%{opacity:0;transform:scaleY(1)}}
@keyframes glint{0%,17%{opacity:0}20%{opacity:.7}26%{opacity:0}55%{opacity:0}58%{opacity:.7}64%,100%{opacity:0}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}`;

export class Card {
  constructor({ id, w, h, t, T = 12, title, desc }) {
    Object.assign(this, { id, w, h, t, T, title, desc });
    this.chars = { 400: new Set(' '), 700: new Set(' ') };
    this.body = [];
    this.sampleUsed = false;
  }
  add(s) { this.body.push(s); return this; }
  /** class + delay attributes for an animated element. */
  an(kind, delay = 0, extra = '') {
    return `class="a ${kind}${extra ? ' ' + extra : ''}" style="animation-delay:${delay.toFixed(2)}s"`;
  }
  text(x, y, str, { size = 20, weight = 400, fill = this.t.text, anchor = 'start', anim = null, opacity = null } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    const a = anim ? ' ' + this.an(anim[0], anim[1]) : '';
    const o = opacity != null ? ` opacity="${opacity}"` : '';
    const an = anchor !== 'start' ? ` text-anchor="${anchor}"` : '';
    return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}"${an}${o}${a}>${esc(str)}</text>`;
  }
  sq(x, y, s, fill, { rx = 2, anim = null, stroke = null, extra = '' } = {}) {
    const a = anim ? ' ' + this.an(anim[0], anim[1], anim[2] || '') : '';
    const st = stroke ? ` stroke="${stroke.color}" stroke-width="${stroke.width}"` : '';
    return `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+s.toFixed(2)}" height="${+s.toFixed(2)}" rx="${rx}" fill="${fill}"${st}${extra}${a}/>`;
  }
  sampleLabel() {
    this.sampleUsed = true;
    const x = this.w - 24;
    this.add(`<rect x="${x - 118}" y="18" width="118" height="26" rx="5" fill="none" stroke="${this.t.border}" stroke-width="1.5"/>`);
    this.add(this.text(x - 59, 37, 'Sample data', { size: 15, fill: this.t.muted, anchor: 'middle' }));
  }
  async svg() {
    const { t, w, h, T } = this;
    const fonts = getFonts();
    const faces = [];
    for (const wt of [400, 700]) {
      const used = [...this.chars[wt]].join('');
      if (used.trim().length === 0) continue;
      const buf = await subsetFont(fonts[wt], used, { targetFormat: 'woff2' });
      faces.push(`@font-face{font-family:"JB";font-weight:${wt};src:url(data:font/woff2;base64,${buf.toString('base64')}) format("woff2")}`);
    }
    const css = `${faces.join('\n')}
text{font-family:"JB",ui-monospace,Menlo,Consolas,monospace}
.a{animation-duration:${T}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:cubic-bezier(.2,.8,.3,1);transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}.fade{animation-name:fade}
.grow{animation-name:grow;transform-origin:50% 0;animation-timing-function:linear}
.glint{opacity:0;animation-name:glint;animation-timing-function:linear}
.blink{animation-name:blink;animation-duration:1.1s;animation-timing-function:step-end}${KEYFRAMES}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(this.title)}</title>
<desc id="d">${esc(this.desc || this.title)}</desc>
<style>${css}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
${this.body.join('\n')}
</svg>
`;
  }
}
