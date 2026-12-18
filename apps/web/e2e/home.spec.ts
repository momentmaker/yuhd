import { expect, test } from '@playwright/test';
import { enterBirth, savedOnDevice } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ };

test('the landing page never loads the engine', async ({ page }) => {
  const engine: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/engine/')) engine.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.waitForLoadState('networkidle');
  expect(engine).toEqual([]);
});

test('a confirmed birth is kept and comes back after a reload', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  await page.reload();
  const saved = await savedOnDevice(page);
  expect(saved.profileIds).toHaveLength(1);
});

test('the keyboard alone fills and confirms the form', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'keyboard run on desktop');
  await page.goto('/');
  await page.locator('#born-date').focus();
  await page.keyboard.type('12301990');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1049P');
  await page.keyboard.press('Tab');
  await page.keyboard.type('kyoto');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('read as UTC+9 (Japan Standard Time).')).toBeVisible();
});

test("the footer's license and source sentences are apart", async ({ page }) => {
  await page.goto('/gone');
  await expect(page.getByRole('contentinfo')).toContainText(/AGPL-3\.0\. (This site runs commit|Read the source)/);
});

test('time moved by hand stays where it was left until Back to now', async ({ page }, info) => {
  test.skip(info.project.name === 'phone-webkit', 'WebKit touch emulation does not drag a range input with the mouse');
  await page.goto('/?place=Chicago&at=2026-12-18T04:30:00Z&still');
  const scrub = page.locator('#scrub');
  const box = await scrub.boundingBox();
  if (!box) throw new Error('the time slider has no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  await expect(page.locator('#scrub-out')).not.toHaveText('now');
  await page.getByRole('button', { name: 'Back to now' }).click();
  await expect(page.locator('#scrub-out')).toHaveText('now');
});

test('the time slider stays put when the daylight control comes and goes', async ({ page }) => {
  await page.goto('/?place=Chicago&at=2026-12-18T22:10:00Z&still');
  const lift = page.locator('[data-lift-control]');
  await expect(lift).toBeVisible();
  const scrub = page.locator('#scrub');
  const onPage = (): Promise<{ x: number; y: number }> =>
    scrub.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY };
    });
  const before = await onPage();
  await scrub.fill('102');
  await expect(lift).toBeHidden();
  expect(await onPage()).toEqual(before);
});

test('two words lift the daylight away and let it back', async ({ page }) => {
  await page.goto('/?place=Chicago&at=2026-12-18T18:00:00Z&still');
  const hero = page.locator('#hero');
  await expect(hero).toHaveClass(/is-day/);
  await page.getByRole('button', { name: 'Lift it' }).click();
  await expect(hero).not.toHaveClass(/is-day/);
  await page.getByRole('button', { name: 'Let the day back' }).click();
  await expect(hero).toHaveClass(/is-day/);
});
