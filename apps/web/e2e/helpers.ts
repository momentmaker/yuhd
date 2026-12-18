import type { Page } from '@playwright/test';

export type BirthEntry = { date: string; time: string; place: string; pick: RegExp; sex?: 'female' | 'male' };
export type SavedOnDevice = { profileIds: string[]; activeProfile: string | null };

export async function enterBirth(page: Page, options: BirthEntry): Promise<void> {
  await page.goto('/');
  await page.locator('#born-date').fill(options.date);
  await page.locator('#born-time').fill(options.time);
  await page.locator('#born-place').fill(options.place);
  await page.getByRole('option', { name: options.pick }).first().click();
  if (options.sex) await page.getByRole('radio', { name: options.sex, exact: true }).check();
  await page.getByRole('button', { name: 'Read my sky' }).click();
}

/** What the page's IndexedDB holds: profile ids and the active profile setting. */
export async function savedOnDevice(page: Page): Promise<SavedOnDevice> {
  return page.evaluate(
    () =>
      new Promise<SavedOnDevice>((resolve, reject) => {
        const open = indexedDB.open('yuhd');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const transaction = open.result.transaction(['profiles', 'settings']);
          const ids = transaction.objectStore('profiles').getAllKeys();
          const active = transaction.objectStore('settings').get('activeProfile');
          transaction.oncomplete = () => {
            open.result.close();
            resolve({
              profileIds: ids.result.map(String),
              activeProfile: (active.result as string | undefined) ?? null,
            });
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
  );
}
