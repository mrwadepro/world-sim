import { expect, test, type Page } from '@playwright/test';

import type {} from '../src/App';

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => (window.__sim?.tick ?? 0) > 30, null, { timeout: 30_000 });
  return errors;
}

test('the island loads, creatures live, and the time controls work', async ({ page }) => {
  const errors = await open(page);

  const creatures = await page.evaluate(() => window.__sim!.snapshot().creatures.length);
  expect(creatures).toBeGreaterThanOrEqual(3);

  await page.getByTestId('pause').click();
  const pausedAt = await page.evaluate(() => window.__sim!.tick);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__sim!.tick)).toBe(pausedAt);

  await page.getByTestId('pause').click();
  await page.getByTestId('speed-4').click();
  await expect(page.getByTestId('speed-4')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction((t) => window.__sim!.tick > t, pausedAt);

  expect(errors).toEqual([]);
});

test('flinging a creature sends it flying and counts a smite', async ({ page }) => {
  const errors = await open(page);

  await page.evaluate(() => {
    const sim = window.__sim!;
    sim.grab(0);
    sim.release(0, [0, 12, 6]);
  });
  await expect(page.getByTestId('smites')).toHaveText('Smites: 1');
  expect(errors).toEqual([]);
});

test('the weather button brings rain, then a storm whose lightning throws islanders', async ({
  page,
}) => {
  const errors = await open(page);
  const weather = page.getByTestId('weather');
  await expect(weather).toHaveAttribute('data-weather', 'clear');

  await weather.click();
  await expect(weather).toHaveAttribute('data-weather', 'rain');
  await page.waitForFunction(() => window.__sim!.snapshot().weather.rain > 0.1);

  await weather.click();
  await expect(weather).toHaveAttribute('data-weather', 'storm');

  const fear = await page.evaluate(() => {
    const sim = window.__sim!;
    const c = sim.snapshot().creatures[0]!;
    sim.strikeAt(c.position[0], c.position[2] + 0.5);
    return c.fear;
  });
  await page.waitForFunction(
    (before) => window.__sim!.snapshot().creatures[0]!.fear > before + 0.9,
    fear,
  );
  await expect(page.getByTestId('smites')).toHaveText('Smites: 0');

  await weather.click();
  await expect(weather).toHaveAttribute('data-weather', 'clear');
  expect(errors).toEqual([]);
});
