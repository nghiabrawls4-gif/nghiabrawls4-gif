// Draws every card (light + dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFace } from './lib/face.mjs';
import { loadData, flatDays, computeStreaks } from './lib/data.mjs';
import { esc } from './lib/core.mjs';
import * as K from './lib/cards.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const data = loadData();
const outDir = path.join(here, 'cards');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const profileRepos = `https://github.com/${cfg.username}?tab=repositories`;

// projects (+ a "more repositories" card when the count is odd, so cards sit in pairs)
const projects = cfg.projects.map((p) => ({ ...p, slug: slugify(p.name), url: p.url || profileRepos }));
if (projects.length % 2 && cfg.moreProjects) {
  projects.push({ ...cfg.moreProjects, slug: slugify(cfg.moreProjects.name), url: profileRepos });
}
const links = cfg.links.map((l) => ({ ...l, slug: slugify(l.label) }));

const face = await buildFace({ file: path.join(root, cfg.photo), crop: cfg.photoCrop });
const themes = ['light', 'dark'].map((name) => ({ name, ...cfg.colors[name] }));
const ctx = { cfg, data, face };

// [id, width class, builder, link]
const cards = [
  { id: 'header', fn: K.header, kind: 'full', alt: `${cfg.name} - ${cfg.role}, ${cfg.location}` },
  { id: 'about', fn: K.about, kind: 'full', alt: 'About me as a git log: ' + cfg.about.map((a) => a.message).join('; ') },
  { id: 'stack', fn: K.stack, kind: 'full', alt: 'Stack: ' + cfg.stack.map((s) => s.name).join(', ') },
  { id: 'stats', fn: K.stats, kind: 'half', alt: `GitHub stats: ${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repositories${data.sample ? ' (sample data)' : ''}` },
  { id: 'languages', fn: K.languages, kind: 'half', alt: 'Top languages by code size, 10 by 10 grid where each square is 1 percent' + (data.sample ? ' (sample data)' : '') },
  { id: 'streak', fn: K.streak, kind: 'full', alt: (() => { const s = computeStreaks(flatDays(data.calendar)); return `Contribution graph for the last year. ${data.calendar.totalContributions} contributions, current streak ${s.current.len} days, longest streak ${s.longest.len} days${data.sample ? ' (sample data)' : ''}`; })() },
  { id: 'projects-head', fn: K.projectsHead, kind: 'full', alt: 'Projects' },
  ...projects.map((p, i) => ({ id: `project-${p.slug}`, fn: K.projectCard(p, i), kind: 'half', href: p.url, alt: `Project ${p.name}: ${p.description}` })),
  ...links.map((l, i) => ({ id: `link-${l.slug}`, fn: K.linkCard(l, i), kind: 'btn', href: l.url, alt: `${l.label}: ${l.handle}` })),
  { id: 'footer', fn: K.footer, kind: 'full', alt: 'git push origin main - Everything up-to-date' },
];

for (const card of cards) {
  for (const t of themes) {
    const svg = await (await card.fn(t, ctx)).svg();
    fs.writeFileSync(path.join(outDir, `${card.id}-${t.name}.svg`), svg);
  }
}

// README
const pic = (card) => {
  const w = { full: '100%', half: '49%', btn: '23%' }[card.kind];
  const base = `profile/cards/${card.id}`;
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}-dark.svg"><img src="${base}-light.svg" alt="${esc(card.alt)}" width="${w}"></picture>`;
  return card.href ? `<a href="${esc(card.href)}">${img}</a>` : img;
};
const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
const lines = [];
const full = (id) => lines.push(`<div align="center">\n${pic(byId[id])}\n</div>`);
const row = (ids) => lines.push(`<div align="center">\n${ids.map((i) => pic(byId[i])).join('\n')}\n</div>`);
full('header'); full('about'); full('stack');
row(['stats', 'languages']);
full('streak'); full('projects-head');
for (let i = 0; i < projects.length; i += 2) row(projects.slice(i, i + 2).map((p) => `project-${p.slug}`));
row(links.map((l) => `link-${l.slug}`));
full('footer');
fs.writeFileSync(path.join(root, 'README.md'), lines.join('\n') + '\n');

const size = fs.readdirSync(outDir).reduce((s, f) => s + fs.statSync(path.join(outDir, f)).size, 0);
console.log(`Rendered ${cards.length * 2} SVGs (${(size / 1024).toFixed(0)} KB)${data.sample ? ' using SAMPLE data' : ' using fetched data'} + README.md`);
