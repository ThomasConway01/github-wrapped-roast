# GitHub Wrapped, Roasted

[![test](https://github.com/ThomasConway01/github-wrapped-roast/actions/workflows/test.yml/badge.svg)](https://github.com/ThomasConway01/github-wrapped-roast/actions)

**Live: https://github-wrapped.thethomas.tech**

Hackyard Yard #8 entry (theme: *Wrapped. Turn a year of something into a story worth sharing*) by Thomas Conway.

Type any public GitHub username. No login. You get a short, tappable story of their year, then one shareable card (downloadable PNG, or the native share sheet on phones):

1. Total commits and active days
2. Busiest day (and a joke about it)
3. Longest streak
4. Top languages
5. Late-night commits (the share after midnight, local to the committer, plus the latest offender)
6. **The repo you ghosted** (old, starred, abandoned)
7. Your personality of the year, then the card

The one twist: it is a Wrapped that is honest about you, so it roasts instead of flatters.

![card](docs/screens/card.png)
![story](docs/screens/story-languages.png)

## How it works

- Pure client-side TypeScript + Vite. No backend, no keys, nothing stored.
- Uses only the unauthenticated public GitHub API: `/users/:u`, `/users/:u/repos`, and `/search/commits` (author + date range, up to 500 commits, newest first). Search only sees default-branch commits, and the story says so when it is a sample.
- **Rate limits** (60 requests/hour, 10 searches/min without login) are handled: you get a friendly message with the reset time and a one-tap **demo data** fallback ("demo-dave") that works offline. If the rate limit hits after the first page of commits, it uses what it has and flags it as a sample.
- Card is drawn on a canvas (1080×1350). Mobile first, keyboard friendly (← → space), respects reduced motion.

## Develop

```
npm install
npm run dev
npm test          # vitest: stats, streaks, timezone handling, ghost picking, API error handling
npm run test:e2e  # Playwright, GitHub mocked: full story -> PNG download, rate limit -> demo, no horizontal scroll on mobile
```

CI runs build, unit and e2e tests on every push.

## Deploy (free)

Cloudflare Workers static assets: `npm run build && npx wrangler deploy` (see `wrangler.jsonc`).

## Known limits

Private contributions are invisible to the public API. Commits made in the last few minutes may not be indexed by GitHub search yet. Language stats count repos, not lines of code, to stay within the rate limit.

MIT licensed. All code written during the Yard #8 window (from 7 Dec 2026 18:00 UTC).
