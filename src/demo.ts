import { buildWrapped, type CommitIn, type RepoIn } from './stats';

/** Deterministic fake year for "Demo Dave" so the app works when the GitHub API is rate limited. */
export function demoWrapped(year: number, now = new Date(Date.UTC(year, 11, 7))) {
  let s = 1337; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const commits: CommitIn[] = [];
  const repoNames = ['todo-app-final-v2', 'portfolio-site', 'definitely-not-a-bot', 'advent-of-code'];
  for (let d = 0; d < 330; d++) {
    const t = Date.UTC(year, 0, 1) + d * 86400000;
    const wd = new Date(t).getUTCDay();
    const streakWindow = d >= 200 && d < 219;
    if (!streakWindow && rnd() > (wd === 0 || wd === 6 ? 0.25 : 0.45)) continue;
    const n = d === 142 ? 31 : 1 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const hour = rnd() < 0.2 ? Math.floor(rnd() * 5) : 9 + Math.floor(rnd() * 12);
      const iso = new Date(t).toISOString().slice(0, 11) + `${String(hour).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00+00:00`;
      commits.push({ date: iso, repo: d === 142 ? repoNames[0] : repoNames[Math.floor(rnd() * repoNames.length)] });
    }
  }
  const mk = (name: string, language: string, pushed: string, stars: number, desc: string): RepoIn =>
    ({ name, language, fork: false, archived: false, stars, openIssues: 1, pushedAt: pushed, createdAt: `${year}-02-01T00:00:00Z`, description: desc });
  const repos = [
    mk('todo-app-final-v2', 'TypeScript', `${year}-11-20T00:00:00Z`, 3, 'The todo app. Version 2. Final.'),
    mk('portfolio-site', 'TypeScript', `${year}-10-02T00:00:00Z`, 1, 'Hire me'),
    mk('definitely-not-a-bot', 'Python', `${year}-09-02T00:00:00Z`, 0, ''),
    mk('advent-of-code', 'Rust', `${year}-03-02T00:00:00Z`, 9, 'Solved day 1. Day 2 is hard.'),
    mk('dotfiles', 'Shell', `${year}-08-01T00:00:00Z`, 0, ''),
  ];
  const w = buildWrapped('demo-dave', year, commits, repos, { now });
  return { ...w, demo: true };
}
