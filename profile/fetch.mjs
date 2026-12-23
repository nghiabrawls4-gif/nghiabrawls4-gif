// Reads public GitHub data via the GraphQL API and saves profile/data/github.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set - skipping fetch. Cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

const USER_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false) { totalCount }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
  }
}`;

const REPOS_QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    repositories(ownerAffiliations: OWNER, isFork: false, first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

try {
  const login = config.username;
  const { user } = await gql(USER_QUERY, { login });
  if (!user) throw new Error(`User ${login} not found`);

  let stars = 0;
  const langs = new Map();
  let after = null;
  for (;;) {
    const data = await gql(REPOS_QUERY, { login, after });
    const repos = data.user.repositories;
    for (const r of repos.nodes) {
      stars += r.stargazerCount;
      for (const e of r.languages.edges) {
        const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
        cur.size += e.size;
        langs.set(e.node.name, cur);
      }
    }
    if (!repos.pageInfo.hasNextPage) break;
    after = repos.pageInfo.endCursor;
  }

  const out = {
    login: user.login,
    name: user.name,
    fetchedAt: new Date().toISOString(),
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
    calendar: user.contributionsCollection.contributionCalendar,
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
  };

  const dir = path.join(here, 'data');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json (${out.calendar.totalContributions} contributions, ${out.repos} repos).`);
} catch (err) {
  console.error('Fetch failed:', err.message);
  process.exit(1);
}
