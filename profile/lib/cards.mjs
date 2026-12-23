import { Card, shades, wrap, fmtNum, mulberry32, hashStr } from './core.mjs';
import { pixelText } from './pixelfont.mjs';
import { icon } from './icons.mjs';
import { flatDays, computeStreaks, levelFn, languagePercents, fmtDate, monthName } from './data.mjs';
import { createHash } from 'node:crypto';

const FULL = 1280, HALF = 630;
const LANG_COLORS = { JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#563d7c', SQL: '#e38c00', 'C++': '#f34b7d', TypeScript: '#3178c6', Python: '#3572A5' };

/** small title row used at the top of most cards */
function title(c, label, sub) {
  c.add(c.sq(30, 28, 12, c.t.ramp[3], { rx: 2.5 }));
  c.add(c.sq(46, 28, 12, c.t.ramp[2], { rx: 2.5 }));
  c.add(c.sq(62, 28, 12, c.t.ramp[1], { rx: 2.5 }));
  c.add(c.text(88, 40, label, { size: 20, weight: 700 }));
  if (sub) c.add(c.text(88, 64, sub, { size: 15, fill: c.t.muted }));
}

/* ------------------------------------------------------------------ 1 header */
export function header(t, ctx) {
  const { cfg } = ctx;
  const c = new Card({
    id: 'header', w: FULL, h: 420, t, T: 12,
    title: `${cfg.name} - GitHub profile`,
    desc: `${cfg.name}, ${cfg.role}, ${cfg.location}. A portrait and name drawn as a grid of squares like the contribution graph.`,
  });
  const face = ctx.face[t.name];
  const sh = shades(t.ramp, 7);
  const P = 9, S = 7.4, X0 = 30, Y0 = 30, N = ctx.face.N;
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), col = i % N, l = face[i];
    const x = X0 + col * P + (P - S) / 2, y = Y0 + r * P + (P - S) / 2;
    if (l === 0) c.add(c.sq(x, y, S, t.ramp[0], { rx: 1.6 }));
    else c.add(c.sq(x, y, S, sh[l - 1], { rx: 1.6, anim: ['pop', (r + col) * 0.028] }));
  }

  // name grid
  const name = pixelText(cfg.name);
  const AREA_W = 820, GX = 430, GY = 40;
  const pitch = Math.min(20, Math.floor(AREA_W / (name.cols + 4)));
  const sz = pitch * 0.8;
  const cols = Math.floor(AREA_W / pitch);
  const rows = Math.floor(200 / pitch);
  const nameTop = Math.floor((rows - 7) / 2), nameLeft = Math.floor((cols - name.cols) / 2);
  const lit = new Map(name.cells.map((p) => [`${p.col + nameLeft},${p.row + nameTop}`, p]));
  const rnd = mulberry32(hashStr(cfg.username));
  const gx = (col) => GX + col * pitch + (pitch - sz) / 2;
  const gy = (row) => GY + row * pitch + (pitch - sz) / 2;
  const lvl = () => { const r = rnd(); return r < 0.45 ? 0 : r < 0.72 ? 1 : r < 0.88 ? 2 : r < 0.97 ? 3 : 4; };
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const l = lvl();
    c.add(c.sq(gx(col), gy(row), sz, t.ramp[l], { rx: 3, anim: ['pop', col * 0.045 + rnd() * 0.4] }));
  }
  for (const [key] of lit) {
    const [col, row] = key.split(',').map(Number);
    const k = col - nameLeft;
    c.add(c.sq(gx(col), gy(row), sz, t.ramp[3], { rx: 3, anim: ['pop', 1.3 + k * 0.06 + row * 0.01] }));
  }
  for (const [key] of lit) {
    const [col, row] = key.split(',').map(Number);
    const k = col - nameLeft;
    c.add(c.sq(gx(col), gy(row), sz, '#ffffff', { rx: 3, anim: ['glint', k * 0.075] }));
  }

  // role + location
  const roleLines = wrap(cfg.role, 54);
  roleLines.forEach((ln, i) => c.add(c.text(GX, 294 + i * 34, ln, { size: 24, weight: 700, anim: ['fade', 2.4 + i * 0.25] })));
  const ly = 294 + roleLines.length * 34 + 24;
  c.add(c.sq(GX, ly - 14, 7, t.ramp[3], { rx: 1.5, anim: ['pop', 3.1] }));
  c.add(c.sq(GX + 9, ly - 14, 7, t.ramp[2], { rx: 1.5, anim: ['pop', 3.2] }));
  c.add(c.sq(GX + 4.5, ly - 5, 7, t.ramp[3], { rx: 1.5, anim: ['pop', 3.3] }));
  c.add(c.text(GX + 28, ly, `${cfg.location}  ·  @${cfg.username}`, { size: 20, fill: t.muted, anim: ['fade', 3.2] }));
  return c;
}

/* ------------------------------------------------------------------ 2 about */
export function about(t, ctx) {
  const { cfg } = ctx;
  const n = cfg.about.length, ROW = 58, Y0 = 108;
  const c = new Card({
    id: 'about', w: FULL, h: Y0 + (n - 1) * ROW + 52, t, T: 11,
    title: 'About - git log --graph',
    desc: cfg.about.map((a) => `${a.date}: ${a.message}`).join('. '),
  });
  c.add(c.sq(30, 28, 12, t.ramp[3], { rx: 2.5 }));
  c.add(c.sq(46, 28, 12, t.ramp[2], { rx: 2.5 }));
  c.add(c.sq(62, 28, 12, t.ramp[1], { rx: 2.5 }));
  c.add(c.text(88, 40, '$ git log --graph --oneline', { size: 20, fill: t.muted }));
  const CH = 12; // char width at 20px
  cfg.about.forEach((a, i) => {
    const y = Y0 + i * ROW, d = 0.5 + i * 0.9;
    const hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    if (i < n - 1) c.add(`<rect x="55.5" y="${y + 9}" width="3" height="${ROW - 18}" fill="${t.ramp[2]}" ${c.an('grow', d + 0.35)}/>`);
    c.add(c.sq(49, y - 9, 18, i === 0 ? t.ramp[3] : t.ramp[2], { rx: 3.5, anim: ['pop', d] }));
    c.add(c.text(92, y + 6, hash, { size: 20, fill: i === 0 ? t.accent : t.muted, anim: ['fade', d + 0.1] }));
    let mx = 92 + 7 * CH + 20;
    if (i === 0) {
      const label = '(HEAD -> main)';
      const bw = label.length * CH + 20;
      c.add(`<rect x="${mx}" y="${y - 15}" width="${bw}" height="32" rx="6" fill="${t.ramp[0]}" stroke="${t.ramp[3]}" stroke-width="1.5" ${c.an('fade', d + 0.15)}/>`);
      c.add(c.text(mx + 10, y + 6, label, { size: 20, weight: 700, fill: t.accent, anim: ['fade', d + 0.2] }));
      mx += bw + 14;
    }
    c.add(c.text(mx, y + 6, a.message, { size: 20, anim: ['fade', d + 0.25] }));
    c.add(c.text(FULL - 30, y + 6, a.date, { size: 18, fill: t.muted, anchor: 'end', anim: ['fade', d + 0.3] }));
  });
  return c;
}

/* ------------------------------------------------------------------ 3 stack */
export function stack(t, ctx) {
  const items = ctx.cfg.stack;
  const PER = 8, TW = 130, TH = 136, GAP = 22;
  const rows = Math.ceil(items.length / PER);
  const c = new Card({
    id: 'stack', w: FULL, h: 80 + rows * TH + (rows - 1) * GAP + 34, t, T: 13,
    title: 'Stack', desc: 'Tools and languages: ' + items.map((s) => s.name).join(', '),
  });
  title(c, 'stack', 'languages, tools and platforms');
  const x0 = (FULL - (PER * TW + (PER - 1) * GAP)) / 2;
  items.forEach((it, i) => {
    const r = Math.floor(i / PER), col = i % PER;
    const x = x0 + col * (TW + GAP), y = 84 + r * (TH + GAP), d = 0.3 + i * 0.22;
    const lines = it.name.length > 11 ? it.name.split(' ') : [it.name];
    let g = `<g ${c.an('flip', d)}>`;
    g += `<rect x="${x}" y="${y}" width="${TW}" height="${TH}" rx="14" fill="${t.ramp[0]}" stroke="${t.border}" stroke-width="1.5"/>`;
    g += icon({ slug: it.icon, fallback: it.fallback }, x + TW / 2 - 24, y + 22, 48, t.text);
    lines.forEach((ln, k) => { g += c.text(x + TW / 2, y + 92 + k * 20, ln, { size: 17, weight: 700, anchor: 'middle' }); });
    g += '</g>';
    c.add(g);
  });
  return c;
}

/* ------------------------------------------------------------------ 4 stats */
export function stats(t, ctx) {
  const { data } = ctx;
  const c = new Card({
    id: 'stats', w: HALF, h: 400, t, T: 11, title: 'GitHub stats',
    desc: `Commits ${data.commits}, pull requests ${data.pullRequests}, issues ${data.issues}, stars ${data.stars}, repositories ${data.repos}.${data.sample ? ' Sample data.' : ''}`,
  });
  title(c, 'stats', 'log scale - commits from the last year');
  if (data.sample) c.sampleLabel();
  const vals = [['commits', data.commits], ['PRs', data.pullRequests], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const maxV = Math.max(...vals.map((v) => v[1]), 1);
  const MAXB = 9, BH = 20, BG = 4, BASE = 336, BW = 66, PITCH = (HALF - 40) / 5;
  vals.forEach(([label, v], i) => {
    const cx = 20 + PITCH * i + PITCH / 2;
    const n = v <= 0 ? 0 : Math.max(1, Math.round((Math.log1p(v) / Math.log1p(maxV)) * MAXB));
    for (let b = 0; b < Math.max(n, 1); b++) {
      const y = BASE - (b + 1) * (BH + BG) + BG;
      const lvl = n === 0 ? 0 : 1 + Math.min(3, Math.floor((b / MAXB) * 4));
      c.add(`<rect x="${cx - BW / 2}" y="${y}" width="${BW}" height="${BH}" rx="4" fill="${t.ramp[lvl]}" ${c.an('drop', 0.3 + i * 0.18 + b * 0.1)}/>`);
    }
    const topY = BASE - Math.max(n, 1) * (BH + BG) + BG;
    c.add(c.text(cx, topY - 10, fmtNum(v), { size: 24, weight: 700, anchor: 'middle', anim: ['pop', 0.5 + i * 0.18 + n * 0.1] }));
    c.add(c.text(cx, BASE + 30, label, { size: 17, fill: t.muted, anchor: 'middle' }));
  });
  return c;
}

/* ------------------------------------------------------------------ 5 languages */
export function languages(t, ctx) {
  const { data } = ctx;
  const items = languagePercents(data.languages);
  const c = new Card({
    id: 'languages', w: HALF, h: 400, t, T: 13, title: 'Top languages',
    desc: 'Language share by code size: ' + items.map((i) => `${i.name} ${i.pct.toFixed(1)}%`).join(', ') + (data.sample ? '. Sample data.' : ''),
  });
  title(c, 'languages', 'each square = 1% of code');
  if (data.sample) c.sampleLabel();
  const colors = [t.ramp[4], t.ramp[3], t.ramp[2], t.ramp[1], t.ramp[0]];
  const colorOf = (i) => (items[i].name === 'Other' ? t.border : colors[i]);
  const P = 30, S = 26, X0 = 34, Y0 = 84;
  let idx = 0;
  items.forEach((it, k) => {
    for (let j = 0; j < it.sq; j++, idx++) {
      const r = Math.floor(idx / 10), col = idx % 10;
      c.add(c.sq(X0 + col * P, Y0 + r * P, S, colorOf(k), { rx: 4, anim: ['pop', 0.3 + idx * 0.03] }));
    }
  });
  for (; idx < 100; idx++) c.add(c.sq(X0 + (idx % 10) * P, Y0 + Math.floor(idx / 10) * P, S, t.ramp[0], { rx: 4 }));
  items.forEach((it, k) => {
    const y = 120 + k * 50, d = 0.6 + k * 0.5;
    c.add(c.sq(372, y - 16, 20, colorOf(k), { rx: 4, anim: ['pop', d] }));
    c.add(c.text(402, y, it.name.length > 11 ? it.name.slice(0, 10) + '.' : it.name, { size: 20, weight: 700, anim: ['fade', d] }));
    c.add(c.text(600, y, it.pct.toFixed(1) + '%', { size: 18, fill: t.muted, anchor: 'end', anim: ['fade', d + 0.1] }));
  });
  return c;
}

/* ------------------------------------------------------------------ 6 streak */
export function streak(t, ctx) {
  const { data } = ctx;
  const days = flatDays(data.calendar);
  const { longest, current } = computeStreaks(days);
  const level = levelFn(days);
  const total = data.calendar.totalContributions;
  const c = new Card({
    id: 'streak', w: FULL, h: 320, t, T: 14, title: 'Contribution streak',
    desc: `${total} contributions in the last year. Current streak ${current.len} days, longest streak ${longest.len} days.${data.sample ? ' Sample data.' : ''}`,
  });
  title(c, 'streak', 'contributions in the last year');
  if (data.sample) c.sampleLabel();
  const P = 17, S = 14, X0 = 30, Y0 = 92;
  const weeksN = data.calendar.weeks.length;
  let lastMonth = -1;
  data.calendar.weeks.forEach((wk, wi) => {
    const m = Number(wk.contributionDays[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      if (wi < weeksN - 2 && !(wi === 0 && wk.contributionDays[0].date.slice(8, 10) > '20')) c.add(c.text(X0 + wi * P, 82, monthName(m), { size: 14, fill: t.muted }));
      lastMonth = m;
    }
  });
  days.forEach((d) => {
    c.add(c.sq(X0 + d.week * P, Y0 + d.weekday * P, S, t.ramp[level(d.count)], { rx: 3, anim: ['pop', d.week * 0.02 + d.weekday * 0.01] }));
  });
  // longest streak lights up day by day
  const step = Math.min(0.12, 4 / Math.max(1, longest.len));
  for (let i = longest.start; longest.len && i <= longest.end; i++) {
    const d = days[i];
    c.add(c.sq(X0 + d.week * P - 1.5, Y0 + d.weekday * P - 1.5, S + 3, 'none', { rx: 4, stroke: { color: t.text, width: 2 }, anim: ['pop', 1.8 + (i - longest.start) * step] }));
  }
  const gw = weeksN * P;
  c.add(c.text(X0, Y0 + 7 * P + 28, longest.len ? `outlined: longest streak, ${fmtDate(days[longest.start].date)} - ${fmtDate(days[longest.end].date)}` : 'no streak yet', { size: 15, fill: t.muted }));
  // legend
  const lx = X0 + gw - 5 * 20 - 90;
  c.add(c.text(lx, Y0 + 7 * P + 28, 'less', { size: 15, fill: t.muted, anchor: 'end' }));
  t.ramp.forEach((col, i) => c.add(c.sq(lx + 12 + i * 20, Y0 + 7 * P + 16, 14, col, { rx: 3 })));
  c.add(c.text(lx + 12 + 5 * 20 + 6, Y0 + 7 * P + 28, 'more', { size: 15, fill: t.muted }));

  // numbers
  const sx = X0 + gw + 44;
  const range = (a, b) => `${fmtDate(days[a].date)} - ${fmtDate(days[b].date)}`;
  const blocks = [
    ['total contributions', String(total), range(0, days.length - 1)],
    ['current streak', `${current.len} days`, current.len ? range(current.start, current.end) : 'no active streak'],
    ['longest streak', `${longest.len} days`, longest.len ? range(longest.start, longest.end) : '-'],
  ];
  blocks.forEach(([label, val, dates], i) => {
    const y = 100 + i * 76, d = 0.8 + i * 0.4;
    c.add(c.text(sx, y, label, { size: 15, fill: t.muted, anim: ['fade', d] }));
    c.add(c.text(sx, y + 28, val, { size: 30, weight: 700, fill: i === 0 ? t.text : t.accent, anim: ['fade', d + 0.1] }));
    c.add(c.text(sx, y + 52, dates, { size: 15, fill: t.muted, anim: ['fade', d + 0.2] }));
  });
  return c;
}

/* ------------------------------------------------------------------ 7 projects */
export function projectsHead(t, ctx) {
  const c = new Card({ id: 'projects-head', w: FULL, h: 110, t, T: 10, title: 'Projects', desc: 'Projects section heading' });
  c.add(c.text(40, 50, '$ ls projects/', { size: 20, fill: t.muted }));
  c.add(c.text(40, 90, 'Projects', { size: 36, weight: 700 }));
  const rnd = mulberry32(77);
  for (let col = 0; col < 28; col++) for (let r = 0; r < 4; r++) {
    const v = rnd(); const l = v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.78 ? 2 : v < 0.93 ? 3 : 4;
    c.add(c.sq(FULL - 40 - (28 - col) * 20, 26 + r * 20, 16, t.ramp[l], { rx: 3.5, anim: ['pop', col * 0.07 + r * 0.05] }));
  }
  return c;
}

export function projectCard(p, k) {
  return (t, ctx) => {
    const c = new Card({
      id: `project-${p.slug}`, w: HALF, h: 236, t, T: 11 + (k % 3) * 0.5, title: `Project: ${p.name}`,
      desc: `${p.name}: ${p.description}. ${p.tags.join(', ')}.`,
    });
    // top strip of squares
    const rnd = mulberry32(hashStr(p.name));
    for (let i = 0; i < 12; i++) {
      const v = rnd(); const l = v < 0.2 ? 0 : v < 0.45 ? 1 : v < 0.7 ? 2 : v < 0.9 ? 3 : 4;
      c.add(c.sq(HALF - 30 - (12 - i) * 17, 26, 13, t.ramp[l], { rx: 3, anim: ['pop', 0.2 + i * 0.07] }));
    }
    c.add(icon({ fallback: 'repo' }, 30, 30, 26, t.ramp[3]));
    c.add(c.text(66, 52, p.name, { size: 24, weight: 700, fill: t.accent, anim: ['fade', 0.2] }));
    wrap(p.description, 50).slice(0, 3).forEach((ln, i) => c.add(c.text(30, 100 + i * 28, ln, { size: 18, anim: ['fade', 0.5 + i * 0.2] })));
    // tags row
    const y = 196;
    const lang = p.tags[0];
    c.add(`<circle cx="38" cy="${y}" r="7" fill="${LANG_COLORS[lang] || t.ramp[3]}" ${c.an('pop', 1.2)}/>`);
    c.add(c.text(52, y + 6, lang, { size: 17, weight: 700, anim: ['fade', 1.25] }));
    let x = 52 + lang.length * 10.2 + 22;
    p.tags.slice(1).forEach((tag, i) => {
      const w = tag.length * 9.6 + 22;
      if (x + w > HALF - 20) return;
      c.add(`<rect x="${x}" y="${y - 16}" width="${w}" height="32" rx="6" fill="${t.ramp[0]}" stroke="${t.border}" stroke-width="1.5" ${c.an('pop', 1.4 + i * 0.2)}/>`);
      c.add(c.text(x + w / 2, y + 5, tag, { size: 16, fill: t.muted, anchor: 'middle', anim: ['pop', 1.45 + i * 0.2] }));
      x += w + 10;
    });
    return c;
  };
}

/* ------------------------------------------------------------------ 8 links */
export function linkCard(l, k) {
  return (t) => {
    const c = new Card({ id: `link-${l.slug}`, w: 290, h: 92, t, T: 10 + (k % 3) * 1.2, title: `${l.label} link`, desc: `${l.label}: ${l.handle}` });
    c.add(`<g ${c.an('flip', 0.2 + k * 0.2)}>${icon({ slug: l.icon, fallback: l.icon }, 24, 24, 40, t.ramp[3])}</g>`);
    c.add(c.text(78, 44, l.label, { size: 24, weight: 700, anim: ['fade', 0.3 + k * 0.2] }));
    c.add(c.text(78, 68, l.handle.length > 22 ? l.handle.slice(0, 21) + '.' : l.handle, { size: 14, fill: t.muted, anim: ['fade', 0.45 + k * 0.2] }));
    for (let i = 0; i < 5; i++) c.add(c.sq(290 - 24 - (5 - i) * 11, 14, 8, t.ramp[Math.min(4, i)], { rx: 2, anim: ['pop', 0.4 + k * 0.2 + i * 0.1] }));
    return c;
  };
}

/* ------------------------------------------------------------------ 9 footer */
export function footer(t) {
  const c = new Card({ id: 'footer', w: FULL, h: 170, t, T: 10, title: 'Footer', desc: 'git push origin main - Everything up-to-date' });
  const cmd = 'git push origin main';
  c.add(c.text(40, 60, '$', { size: 28, fill: t.accent, weight: 700 }));
  [...cmd].forEach((ch, i) => { if (ch !== ' ') c.add(c.text(40 + 36 + i * 16.8, 60, ch, { size: 28, anim: ['fade', 0.3 + i * 0.06] })); });
  const N = 48, P = 1200 / N;
  for (let i = 0; i < N; i++) c.add(c.sq(40 + i * P, 86, P - 5, t.ramp[0], { rx: 3 }));
  for (let i = 0; i < N; i++) c.add(c.sq(40 + i * P, 86, P - 5, t.ramp[1 + Math.min(3, Math.floor((i / N) * 4))], { rx: 3, anim: ['pop', 1.6 + i * 0.04] }));
  c.add(c.text(40, 146, 'Everything up-to-date', { size: 26, weight: 700, fill: t.accent, anim: ['fade', 3.8] }));
  return c;
}
