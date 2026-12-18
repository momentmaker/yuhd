import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { BirthDetails, Resolved } from '../../lib/birth/resolve';
import { memoryProfileStore, newProfile, type ProfileStore } from '../../lib/storage/profiles';
import ProfilesPage from './ProfilesPage.svelte';

const DETAILS: BirthDetails = {
  place: {
    name: 'Tokyo',
    label: 'Tokyo, Japan',
    lat: 35.6895,
    lon: 139.6917,
    timeZone: 'Asia/Tokyo',
    lmtUntil: Date.UTC(1887, 11, 31, 15),
  },
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
const RESOLVED: Extract<Resolved, { status: 'ok' }> = {
  status: 'ok',
  time: { known: true, utc: '1990-12-30T13:49:00Z' },
  start: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
  end: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
};

async function storeWith(labels: string[]): Promise<ProfileStore> {
  const store = { ...memoryProfileStore(), persistent: true };
  for (const [i, label] of labels.entries()) {
    await store.put(
      newProfile({ details: DETAILS, resolved: RESOLVED, sex: null, label, now: new Date(Date.UTC(2026, 11, 18, i)) }),
    );
  }
  return store;
}

function yuhdFile(label: string): File {
  const text = JSON.stringify({
    format: 'yuhd',
    version: 1,
    exportedAt: '2026-12-18T00:00:00Z',
    profiles: [
      {
        label,
        createdAt: '2026-12-18T00:00:00Z',
        updatedAt: '2026-12-18T00:00:00Z',
        details: DETAILS,
        sex: null,
        conventions: {},
      },
    ],
  });
  return new File([text], `${label}.yuhd`);
}

function pick(input: HTMLInputElement, file: File): void {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const refused = async (): Promise<never> => {
  throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', 'UnknownError');
};

const base = (store: ProfileStore) => ({
  openStore: async () => store,
  now: () => new Date('2026-12-18T12:00:00Z'),
  persistence: async () => 'persisted' as const,
});

describe('the profiles page', () => {
  it('lists profiles with how each birth time was read', async () => {
    render(ProfilesPage, base(await storeWith(['Me', ''])));
    await expect.element(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();
    await expect.element(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).').first()).toBeVisible();
    await expect.element(page.getByLabelText('Name of Tokyo, 1990')).toBeVisible();
    await expect.element(page.getByText('This browser has agreed to keep your profiles.')).toBeVisible();
  });

  it('renames a profile', async () => {
    const store = await storeWith(['Me']);
    render(ProfilesPage, base(store));
    const name = page.getByLabelText('Name of Me');
    await name.fill('Mei');
    name.element().dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(async () => expect((await store.list())[0]?.label).toBe('Mei'));
  });

  it('renames a profile in a store that clones what it keeps, as IndexedDB does', async () => {
    const memory = await storeWith(['Me']);
    const cloning: ProfileStore = { ...memory, put: (profile) => memory.put(structuredClone(profile)) };
    render(ProfilesPage, base(cloning));
    const name = page.getByLabelText('Name of Me');
    await name.fill('Mei');
    name.element().dispatchEvent(new Event('change', { bubbles: true }));
    await expect.element(page.getByRole('button', { name: 'Delete Mei' })).toBeVisible();
  });

  it('deletes a profile after a second click', async () => {
    const store = await storeWith(['Me']);
    render(ProfilesPage, base(store));
    await page.getByRole('button', { name: 'Delete Me' }).click();
    await page.getByRole('button', { name: 'Yes, delete Me' }).click();
    await vi.waitFor(async () => expect(await store.list()).toEqual([]));
    await expect.element(page.getByText('No profiles on this device yet.')).toBeVisible();
  });

  it('exports all profiles as one file', async () => {
    const download = vi.fn();
    render(ProfilesPage, { ...base(await storeWith(['A', 'B'])), download });
    await page.getByRole('button', { name: 'Export all' }).click();
    expect(download).toHaveBeenCalledTimes(1);
    const [name, text] = download.mock.calls[0] as [string, string];
    expect(name).toBe('yuhd-2026-12-18.yuhd');
    expect(JSON.parse(text).profiles).toHaveLength(2);
  });

  it('imports a file and reports a damaged one plainly', async () => {
    const store = await storeWith([]);
    render(ProfilesPage, base(store));
    const input = page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement;
    const good = JSON.stringify({
      format: 'yuhd',
      version: 1,
      exportedAt: '2026-12-18T00:00:00Z',
      profiles: [
        {
          label: 'In',
          createdAt: '2026-12-18T00:00:00Z',
          updatedAt: '2026-12-18T00:00:00Z',
          details: DETAILS,
          sex: null,
          conventions: {},
        },
      ],
    });
    const transfer = new DataTransfer();
    transfer.items.add(new File([good], 'a.yuhd'));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(async () => expect((await store.list()).map((p) => p.label)).toEqual(['In']));
    await expect.element(page.getByText('Imported 1 profile.')).toBeVisible();
    const bad = new DataTransfer();
    bad.items.add(new File(['nope'], 'b.yuhd'));
    input.files = bad.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.element(page.getByText("This isn't a yuhd file.")).toBeVisible();
  });

  it('forgets everything after a second click, then goes home', async () => {
    const forget = vi.fn(async () => {});
    const navigate = vi.fn();
    render(ProfilesPage, { ...base(await storeWith(['Me'])), forget, navigate });
    await page.getByRole('button', { name: 'Forget everything' }).click();
    await page.getByRole('button', { name: 'Yes, forget everything on this device' }).click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/#forgotten'));
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('says why forgetting failed and stays on the page', async () => {
    const forget = vi.fn(async () => {
      throw new Error('Close your other yuhd tabs, then try again.');
    });
    const navigate = vi.fn();
    render(ProfilesPage, { ...base(await storeWith(['Me'])), forget, navigate });
    await page.getByRole('button', { name: 'Forget everything' }).click();
    await page.getByRole('button', { name: 'Yes, forget everything on this device' }).click();
    await expect.element(page.getByText('Close your other yuhd tabs, then try again.')).toBeVisible();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says this window keeps nothing, without offering to export', async () => {
    render(ProfilesPage, { ...base(memoryProfileStore()), persistence: async () => 'not-granted' as const });
    await expect
      .element(page.getByText("This window can't keep anything. Profiles here last only while this page is open."))
      .toBeVisible();
    await expect.element(page.getByText(/Export/)).not.toBeInTheDocument();
  });

  it('does not offer to read a sky into a window that keeps nothing', async () => {
    render(ProfilesPage, { ...base(memoryProfileStore()), persistence: async () => 'not-granted' as const });
    await expect.element(page.getByText('No profiles in this window.')).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Read your sky' })).not.toBeInTheDocument();
  });
});

describe('the profiles page when storage fails', () => {
  const failing = async (labels: string[]): Promise<ProfileStore> => ({
    ...(await storeWith(labels)),
    list: refused,
    putMany: refused,
  });

  it('says the profiles could not be read', async () => {
    render(ProfilesPage, base(await failing(['Me'])));
    await expect
      .element(page.getByText("This browser didn't let the page read your profiles. Reload and try again."))
      .toBeVisible();
  });

  it('does not show a failed read as an empty list', async () => {
    render(ProfilesPage, base(await failing(['Me'])));
    await expect.element(page.getByText(/read your profiles/)).toBeVisible();
    await expect.element(page.getByText('No profiles on this device yet.')).not.toBeInTheDocument();
  });

  it('does not offer to export what it could not read', async () => {
    render(ProfilesPage, { ...base(await failing(['Me'])), persistence: async () => 'not-granted' as const });
    await expect.element(page.getByText(/read your profiles/)).toBeVisible();
    await expect.element(page.getByText(/Export/)).not.toBeInTheDocument();
  });

  it('says plainly when an import fails', async () => {
    render(ProfilesPage, base(await failing([])));
    pick(page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement, yuhdFile('In'));
    await expect
      .element(page.getByText("This browser didn't let the page import that file. Nothing was imported."))
      .toBeVisible();
  });

  it('says plainly when an import cannot be written', async () => {
    const store: ProfileStore = { ...(await storeWith([])), putMany: refused };
    render(ProfilesPage, base(store));
    pick(page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement, yuhdFile('In'));
    await expect
      .element(page.getByText("This browser didn't let the page import that file. Nothing was imported."))
      .toBeVisible();
  });

  it('says plainly when a rename fails', async () => {
    const store: ProfileStore = { ...(await storeWith(['Me'])), put: refused };
    render(ProfilesPage, base(store));
    const name = page.getByLabelText('Name of Me');
    await name.fill('Mei');
    name.element().dispatchEvent(new Event('change', { bubbles: true }));
    await expect
      .element(page.getByText("This browser didn't let the page rename that profile. Reload and try again."))
      .toBeVisible();
  });

  it('says plainly when a delete fails', async () => {
    const store: ProfileStore = { ...(await storeWith(['Me'])), remove: refused };
    render(ProfilesPage, base(store));
    await page.getByRole('button', { name: 'Delete Me' }).click();
    await page.getByRole('button', { name: 'Yes, delete Me' }).click();
    await expect
      .element(page.getByText("This browser didn't let the page delete that profile. Reload and try again."))
      .toBeVisible();
  });
});

describe('importing a file with profiles already here', () => {
  it('takes no second file while asking about duplicates', async () => {
    const store = await storeWith(['In']);
    render(ProfilesPage, base(store));
    const input = page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement;
    pick(input, yuhdFile('In'));
    await expect.element(page.getByRole('button', { name: 'Keep both' })).toBeVisible();
    expect(input.disabled).toBe(true);
  });

  it('takes files again once the duplicate question is answered', async () => {
    const store = await storeWith(['In']);
    render(ProfilesPage, base(store));
    const input = page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement;
    pick(input, yuhdFile('In'));
    await page.getByRole('button', { name: 'Keep both' }).click();
    await expect.element(page.getByText('Imported 1 profile.')).toBeVisible();
    expect(input.disabled).toBe(false);
  });
});
