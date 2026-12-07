// Pure functions: turn raw commits + repos into a "Wrapped" story. No network, no DOM.
export interface CommitIn { date: string; repo: string } // date = ISO string WITH author's own offset
export interface RepoIn {
  name: string; language: string | null; fork: boolean; archived: boolean;
  stars: number; openIssues: number; pushedAt: string; createdAt: string; description: string | null;
}
export interface Wrapped {
  user: string; year: number; totalCommits: number; sampled: boolean; activeDays: number;
  busiest: { day: string; count: number; weekday: string; topRepo: string } | null;
  streak: { length: number; start: string; end: string };
  languages: { name: string; pct: number; repos: number }[];
  night: { count: number; pct: number; latest: string | null; latestRepo: string | null };
  weekendPct: number;
  ghost: { name: string; daysSince: number; stars: number; description: string | null } | null;
  persona: { title: string; blurb: string };
  demo?: boolean;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Local wall-clock parts straight from the ISO string (the committer's own timezone). */
export function localParts(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!m) return null;
  return { day: `${m[1]}-${m[2]}-${m[3]}`, hour: +m[4], minute: +m[5], y: +m[1], mo: +m[2], d: +m[3] };
}
const dayNum = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export const weekdayOf = (day: string) => DAYS[(dayNum(day) + 4) % 7]; // 1970-01-01 was a Thursday

export function longestStreak(days: string[]) {
  const nums = [...new Set(days)].map(dayNum).sort((a, b) => a - b);
  if (!nums.length) return { length: 0, start: '', end: '' };
  let best = { length: 1, s: nums[0], e: nums[0] }, cur = { length: 1, s: nums[0], e: nums[0] };
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) { cur.length++; cur.e = nums[i]; }
    else cur = { length: 1, s: nums[i], e: nums[i] };
    if (cur.length > best.length) best = { ...cur };
  }
  const f = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
  return { length: best.length, start: f(best.s), end: f(best.e) };
}

export function pickGhost(repos: RepoIn[], now: Date) {
  const cands = repos.filter(r => !r.fork && !r.archived && (now.getTime() - Date.parse(r.pushedAt)) / 86400000 >= 45);
  if (!cands.length) return null;
  const score = (r: RepoIn) => r.stars * 3 + r.openIssues * 2 + (r.description ? 2 : 0) + (r.createdAt.slice(0, 4) === String(now.getFullYear()) ? 3 : 0);
  cands.sort((a, b) => score(b) - score(a) || Date.parse(b.pushedAt) - Date.parse(a.pushedAt));
  const r = cands[0];
  return { name: r.name, daysSince: Math.floor((now.getTime() - Date.parse(r.pushedAt)) / 86400000), stars: r.stars, description: r.description };
}

export function topLanguages(repos: RepoIn[], year: number) {
  const active = repos.filter(r => !r.fork && r.language && Date.parse(r.pushedAt) >= Date.UTC(year, 0, 1));
  const pool = active.length ? active : repos.filter(r => !r.fork && r.language);
  const counts = new Map<string, number>();
  for (const r of pool) counts.set(r.language!, (counts.get(r.language!) ?? 0) + 1);
  const total = pool.length || 1;
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5)
    .map(([name, n]) => ({ name, repos: n, pct: Math.round((n / total) * 100) }));
}

export function persona(w: Pick<Wrapped, 'totalCommits' | 'night' | 'streak' | 'weekendPct' | 'ghost' | 'activeDays'>) {
  if (w.totalCommits === 0) return { title: 'The Mysterious Lurker', blurb: 'Zero public commits. Either a ghost, a spy, or someone who commits to private repos and tells no one.' };
  if (w.night.pct >= 25) return { title: 'The Nocturnal Committer', blurb: 'Your best code is written when sensible people are asleep. Your best bugs too.' };
  if (w.streak.length >= 14) return { title: 'The Streak Goblin', blurb: `${w.streak.length} days in a row. Touch grass. (Then come back and commit again.)` };
  if (w.weekendPct >= 45) return { title: 'The Weekend Warrior', blurb: 'Weekdays are for meetings. Saturdays are for shipping.' };
  if (w.ghost && w.ghost.daysSince > 150) return { title: 'The Serial Starter', blurb: 'Great at beginnings. Endings are someone else’s department.' };
  if (w.totalCommits < 30) return { title: 'The Quality Over Quantity Enjoyer', blurb: 'Few commits, each one a carefully crafted “fix stuff”.' };
  return { title: 'The Steady Shipper', blurb: 'Boringly reliable. Your future team loves you; your bio is not impressed.' };
}

export function buildWrapped(user: string, year: number, commits: CommitIn[], repos: RepoIn[], opts: { sampled?: boolean; now?: Date } = {}): Wrapped {
  const now = opts.now ?? new Date();
  const parts = commits.map(c => ({ c, p: localParts(c.date) })).filter(x => x.p) as { c: CommitIn; p: NonNullable<ReturnType<typeof localParts>> }[];
  const perDay = new Map<string, Map<string, number>>();
  for (const { c, p } of parts) {
    const m = perDay.get(p.day) ?? new Map(); m.set(c.repo, (m.get(c.repo) ?? 0) + 1); perDay.set(p.day, m);
  }
  let busiest: Wrapped['busiest'] = null;
  for (const [day, m] of [...perDay].sort((a, b) => a[0].localeCompare(b[0]))) {
    const count = [...m.values()].reduce((a, b) => a + b, 0);
    if (!busiest || count > busiest.count) busiest = { day, count, weekday: weekdayOf(day), topRepo: [...m].sort((a, b) => b[1] - a[1])[0][0] };
  }
  const nightParts = parts.filter(x => x.p.hour < 5);
  // "latest" = the commit deepest into the night (closest to 05:00)
  const latest = [...nightParts].sort((a, b) => (b.p.hour * 60 + b.p.minute) - (a.p.hour * 60 + a.p.minute))[0];
  const weekend = parts.filter(x => { const wd = weekdayOf(x.p.day); return wd === 'Saturday' || wd === 'Sunday'; }).length;
  const n = parts.length;
  const base = {
    totalCommits: n,
    night: { count: nightParts.length, pct: n ? Math.round((nightParts.length / n) * 100) : 0,
      latest: latest ? `${String(latest.p.hour).padStart(2, '0')}:${String(latest.p.minute).padStart(2, '0')}` : null, latestRepo: latest?.c.repo ?? null },
    streak: longestStreak([...perDay.keys()]),
    weekendPct: n ? Math.round((weekend / n) * 100) : 0,
    ghost: pickGhost(repos, now), activeDays: perDay.size,
  };
  return { user, year, sampled: !!opts.sampled, busiest, languages: topLanguages(repos, year), ...base, persona: persona(base) };
}

export function dayLabel(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export function busiestJoke(n: number) {
  if (n >= 40) return 'That is not a workday. That is a hostage situation.';
  if (n >= 15) return 'Somebody had a deadline. Or a very good playlist.';
  if (n >= 5) return 'A solid day of tiny commits. “fix typo”, “fix typo again”.';
  return 'Your busiest day was… gentle. Respect for the work-life balance.';
}
export function nightJoke(pct: number, n: number) {
  if (n === 0) return 'Not one commit after midnight. You sleep like a responsible adult. Suspicious.';
  if (pct >= 25) return 'Sleep is a social construct and you have rejected it.';
  if (pct >= 10) return 'A healthy dose of “just one more fix” at 2am.';
  return 'A few late ones. Everyone has a bad night.';
}
export function ghostJoke(days: number) {
  if (days > 300) return 'It has been so long it has started a new life without you.';
  if (days > 120) return 'You said “I’ll come back to this”. You did not come back to this.';
  return 'Not dead, just on read.';
}
