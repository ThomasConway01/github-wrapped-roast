import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const mockGitHub = async (page: any, mode: 'ok' | 'limited') => {
  await page.route('https://api.github.com/**', (route: any) => {
    const url = route.request().url();
    if (mode === 'limited') return route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*', 'x-ratelimit-reset': '1900000000', 'access-control-expose-headers': '*' }, body: '{}' });
    const h = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
    if (url.includes('/search/commits')) return route.fulfill({ headers: h, body: JSON.stringify({ total_count: 3, items: [
      { commit: { author: { date: '2026-04-10T01:15:00+01:00' } }, repository: { name: 'ghosty' } },
      { commit: { author: { date: '2026-04-10T14:00:00+01:00' } }, repository: { name: 'ghosty' } },
      { commit: { author: { date: '2026-04-11T10:00:00+01:00' } }, repository: { name: 'ghosty' } } ] }) });
    if (url.includes('/repos')) return route.fulfill({ headers: h, body: JSON.stringify([{ name: 'ghosty', language: 'Rust', fork: false, archived: false, stargazers_count: 4, open_issues_count: 1, pushed_at: '2026-04-11T00:00:00Z', created_at: '2026-04-01T00:00:00Z', description: 'x' }]) });
    return route.fulfill({ headers: h, body: JSON.stringify({ login: 'Testy' }) });
  });
};

test('full story with mocked GitHub ends in a downloadable PNG card', async ({ page }) => {
  await mockGitHub(page, 'ok');
  await page.goto('/');
  await page.fill('#user', 'testy');
  await page.click('#go');
  await expect(page.locator('#slide')).toContainText('3');
  for (let i = 0; i < 6; i++) await page.click('#next');
  await expect(page.locator('#next')).toHaveText('Make my card');
  await page.click('#next');
  await expect(page.locator('#card')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  const path = await dl.path();
  const buf = readFileSync(path!);
  expect(buf.subarray(1, 4).toString()).toBe('PNG');
  expect(buf.length).toBeGreaterThan(20000);
});

test('rate limited: friendly message and demo-data fallback works', async ({ page }) => {
  await mockGitHub(page, 'limited');
  await page.goto('/');
  await page.fill('#user', 'whoever');
  await page.click('#go');
  await expect(page.locator('#status')).toContainText('limit');
  await page.click('#demo-btn');
  await expect(page.locator('#slide')).toContainText('commits');
  await page.screenshot({ path: 'docs/screens/story-demo.png' });
});

test('mobile layout has no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
