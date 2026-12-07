import { buildWrapped, type CommitIn, type RepoIn, type Wrapped } from './stats';

export class WrappedError extends Error {
  constructor(public kind: 'notfound' | 'ratelimit' | 'network', message: string, public resetAt?: Date) { super(message); }
}
const H = { Accept: 'application/vnd.github+json' };

async function get(f: typeof fetch, url: string) {
  let res: Response;
  try { res = await f(url, { headers: H }); } catch { throw new WrappedError('network', 'Could not reach GitHub.'); }
  if (res.status === 404) throw new WrappedError('notfound', 'No such GitHub user.');
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    throw new WrappedError('ratelimit', 'GitHub’s free API limit is used up for now.', reset ? new Date(reset * 1000) : undefined);
  }
  if (!res.ok) throw new WrappedError('network', `GitHub said ${res.status}.`);
  return res.json();
}

export const validUser = (u: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(u);

/** Unauthenticated public API only: user, repos, and the commit search (default-branch commits, up to 500). */
export async function fetchWrapped(user: string, year: number, f: typeof fetch = fetch.bind(globalThis)): Promise<Wrapped> {
  if (!validUser(user)) throw new WrappedError('notfound', 'That does not look like a GitHub username.');
  const u = encodeURIComponent(user);
  const profile = await get(f, `https://api.github.com/users/${u}`);
  const rawRepos: any[] = await get(f, `https://api.github.com/users/${u}/repos?per_page=100&sort=pushed`);
  const repos: RepoIn[] = rawRepos.map(r => ({
    name: r.name, language: r.language, fork: r.fork, archived: r.archived, stars: r.stargazers_count ?? 0,
    openIssues: r.open_issues_count ?? 0, pushedAt: r.pushed_at ?? r.created_at, createdAt: r.created_at, description: r.description,
  }));
  const commits: CommitIn[] = [];
  let sampled = false;
  const q = encodeURIComponent(`author:${profile.login} author-date:${year}-01-01..${year}-12-31`);
  for (let page = 1; page <= 5; page++) {
    let data: any;
    try { data = await get(f, `https://api.github.com/search/commits?q=${q}&sort=author-date&order=desc&per_page=100&page=${page}`); }
    catch (e) { if (page > 1 && e instanceof WrappedError && e.kind === 'ratelimit') { sampled = true; break; } throw e; }
    for (const it of data.items ?? []) commits.push({ date: it.commit.author.date, repo: it.repository?.name ?? 'unknown' });
    if ((data.items ?? []).length < 100) break;
    if (page === 5 && data.total_count > 500) sampled = true;
  }
  return buildWrapped(profile.login, year, commits, repos, { sampled });
}
