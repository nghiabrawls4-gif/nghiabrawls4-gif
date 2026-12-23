import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32 } from './core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, '..', 'data', 'github.json');

const iso = (d) => d.toISOString().slice(0, 10);

/** Deterministic sample data, used only when no fetched data exists. */
function sampleData() {
  const rnd = mulberry32(2025);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - end.getUTCDay());
  const weeks = [];
  let total = 0;
  for (let d = new Date(start); d <= end; ) {
    const days = [];
    for (let i = 0; i < 7 && d <= end; i++) {
      const wd = d.getUTCDay();
      let c = rnd() < (wd === 0 || wd === 6 ? 0.35 : 0.6) ? Math.floor(rnd() * rnd() * 14) + 1 : 0;
      days.push({ date: iso(d), contributionCount: c, weekday: wd });
      total += c;
      d.setUTCDate(d.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }
  return {
    sample: true,
    commits: 312, pullRequests: 24, issues: 9, stars: 41, repos: 14, followers: 18,
    calendar: { totalContributions: total, weeks },
    languages: [
      { name: 'JavaScript', color: '#f1e05a', size: 5200 },
      { name: 'HTML', color: '#e34c26', size: 3100 },
      { name: 'CSS', color: '#563d7c', size: 1900 },
      { name: 'C++', color: '#f34b7d', size: 900 },
      { name: 'SQL', color: '#e38c00', size: 400 },
    ],
  };
}

export function loadData() {
  if (fs.existsSync(dataFile)) {
    try {
      const d = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      if (d.calendar && d.languages) return { ...d, sample: false };
    } catch { /* fall through to sample */ }
  }
  return sampleData();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m) => MONTHS[m];
export const fmtDate = (s) => { const [y, m, d] = s.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

export function flatDays(calendar) {
  return calendar.weeks.flatMap((w, wi) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, week: wi, weekday: d.weekday })));
}

export function computeStreaks(days) {
  let longest = { len: 0, start: 0, end: -1 };
  let runStart = -1;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (runStart < 0) runStart = i;
      if (i - runStart + 1 > longest.len) longest = { len: i - runStart + 1, start: runStart, end: i };
    } else runStart = -1;
  });
  // current streak: today may still be empty, so start from yesterday in that case
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let len = 0;
  const end = i;
  while (i >= 0 && days[i].count > 0) { len++; i--; }
  const current = { len, start: len ? i + 1 : 0, end: len ? end : -1 };
  return { longest, current };
}

export function levelFn(days) {
  const nz = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return (c) => (c <= 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);
}

export function languagePercents(languages, n = 100) {
  const total = languages.reduce((s, l) => s + l.size, 0) || 1;
  const top = languages.slice(0, 4);
  const rest = languages.slice(4).reduce((s, l) => s + l.size, 0);
  const items = top.map((l) => ({ name: l.name, color: l.color, size: l.size }));
  if (rest > 0) items.push({ name: 'Other', color: null, size: rest });
  // largest remainder so squares add up to exactly n
  items.forEach((it) => { it.exact = (it.size / total) * n; it.sq = Math.floor(it.exact); it.pct = (it.size / total) * 100; });
  let left = n - items.reduce((s, it) => s + it.sq, 0);
  [...items].sort((a, b) => (b.exact - b.sq) - (a.exact - a.sq)).forEach((it) => { if (left > 0) { it.sq++; left--; } });
  return items;
}
