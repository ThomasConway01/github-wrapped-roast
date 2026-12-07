import { describe, it, expect } from 'vitest';
import { buildWrapped, longestStreak, localParts, weekdayOf, pickGhost, topLanguages, persona } from '../src/stats';
import { demoWrapped } from '../src/demo';
import { fetchWrapped, WrappedError, validUser } from '../src/api';

const repo = (o: any = {}) => ({ name: 'r', language: 'Go', fork: false, archived: false, stars: 0, openIssues: 0, pushedAt: '2026-01-02T00:00:00Z', createdAt: '2025-01-01T00:00:00Z', description: null, ...o });

describe('stats', () => {
  it('reads local wall clock from the offset string, not UTC', () => {
    expect(localParts('2026-03-05T01:30:00-08:00')).toMatchObject({ day: '2026-03-05', hour: 1, minute: 30 });
  });
  it('weekday math', () => { expect(weekdayOf('2026-12-07')).toBe('Monday'); expect(weekdayOf('1970-01-01')).toBe('Thursday'); });
  it('longest streak handles gaps, duplicates and month boundaries', () => {
    const s = longestStreak(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-01', '2026-02-05', '2026-02-06']);
    expect(s).toEqual({ length: 3, start: '2026-01-30', end: '2026-02-01' });
    expect(longestStreak([]).length).toBe(0);
  });
  it('busiest day, night owl share, latest commit', () => {
    const c = [
      ...Array.from({ length: 4 }, (_, i) => ({ date: `2026-05-04T1${i}:00:00+00:00`, repo: 'a' })),
      { date: '2026-05-05T02:10:00+00:00', repo: 'b' }, { date: '2026-05-06T04:45:00+00:00', repo: 'b' },
    ];
    const w = buildWrapped('x', 2026, c, [repo()], { now: new Date('2026-12-01') });
    expect(w.busiest).toMatchObject({ day: '2026-05-04', count: 4, weekday: 'Monday', topRepo: 'a' });
    expect(w.night).toMatchObject({ count: 2, pct: 33, latest: '04:45', latestRepo: 'b' });
    expect(w.totalCommits).toBe(6);
  });
  it('ghost: ignores forks, archived and recent; prefers starred', () => {
    const now = new Date('2026-12-01');
    const g = pickGhost([repo({ name: 'fork', fork: true, stars: 99 }), repo({ name: 'recent', pushedAt: '2026-11-25T00:00:00Z', stars: 50 }), repo({ name: 'old', stars: 1 }), repo({ name: 'older', stars: 0 })], now);
    expect(g?.name).toBe('old');
    expect(pickGhost([repo({ fork: true })], now)).toBeNull();
  });
  it('languages ranked by repo count with percentages', () => {
    const l = topLanguages([repo({ language: 'Go' }), repo({ language: 'Go' }), repo({ language: 'Rust' }), repo({ language: null }), repo({ language: 'C', fork: true })], 2026);
    expect(l).toEqual([{ name: 'Go', repos: 2, pct: 67 }, { name: 'Rust', repos: 1, pct: 33 }]);
  });
  it('persona: zero commits is the lurker', () => {
    const w = buildWrapped('x', 2026, [], []);
    expect(w.persona.title).toMatch(/Lurker/); expect(w.busiest).toBeNull();
    expect(persona({ ...w, totalCommits: 100, night: { count: 40, pct: 40, latest: null, latestRepo: null } }).title).toMatch(/Nocturnal/);
  });
  it('demo data is deterministic and plausible', () => {
    const a = demoWrapped(2026), b = demoWrapped(2026);
    expect(a).toEqual(b); expect(a.demo).toBe(true);
    expect(a.streak.length).toBeGreaterThanOrEqual(19); expect(a.busiest!.count).toBeGreaterThanOrEqual(31); expect(a.ghost).not.toBeNull();
  });
});

describe('api', () => {
  const json = (body: any, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
  it('validates usernames', () => { expect(validUser('ThomasConway01')).toBe(true); expect(validUser('-bad')).toBe(false); expect(validUser('a b')).toBe(false); });
  it('maps 404 and rate limit to friendly errors', async () => {
    await expect(fetchWrapped('nobody', 2026, (async () => json({}, 404)) as any)).rejects.toMatchObject({ kind: 'notfound' });
    const rl = (async () => json({}, 403, { 'x-ratelimit-reset': '1800000000' })) as any;
    await expect(fetchWrapped('someone', 2026, rl)).rejects.toMatchObject({ kind: 'ratelimit' });
    await expect(fetchWrapped('someone', 2026, (async () => { throw new Error('offline'); }) as any)).rejects.toBeInstanceOf(WrappedError);
  });
  it('builds a story from mocked responses and degrades if search is limited on page 2', async () => {
    let searchCalls = 0;
    const f = (async (url: string) => {
      if (url.includes('/search/commits')) {
        searchCalls++;
        if (searchCalls > 1) return json({}, 403);
        return json({ total_count: 900, items: Array.from({ length: 100 }, (_, i) => ({ commit: { author: { date: `2026-02-${String(1 + (i % 20)).padStart(2, '0')}T23:30:00+00:00` } }, repository: { name: 'app' } })) });
      }
      if (url.includes('/repos')) return json([{ name: 'app', language: 'TypeScript', fork: false, archived: false, stargazers_count: 2, open_issues_count: 0, pushed_at: '2026-03-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', description: 'hi' }]);
      return json({ login: 'Someone' });
    }) as any;
    const w = await fetchWrapped('someone', 2026, f);
    expect(w.user).toBe('Someone'); expect(w.totalCommits).toBe(100); expect(w.sampled).toBe(true);
    expect(w.languages[0].name).toBe('TypeScript');
  });
});
