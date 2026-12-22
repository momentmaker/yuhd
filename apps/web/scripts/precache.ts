const PAGES: Readonly<Record<string, string>> = {
  'index.html': '/',
  'profiles.html': '/profiles',
  'chart.html': '/chart',
  'reading.html': '/reading',
  '404.html': '/404',
};

/** What the service worker stores at install: the pages a visitor may open offline and the small files they need. */
export function precacheList(files: readonly string[]): string[] {
  const list: string[] = [];
  for (const file of files) {
    const page = PAGES[file];
    if (page) list.push(page);
    else if (/^_astro\/.*\.(css|js)$/.test(file)) list.push(`/${file}`);
    else if (/^icons\/.*\.png$/.test(file) || file === 'manifest.webmanifest' || file === 'favicon.svg') {
      list.push(`/${file}`);
    }
  }
  return list;
}

/** Every file the build serves under the hashed folders; anything else in the runtime cache is from an older build. */
export function keepList(files: readonly string[]): string[] {
  return files.filter((file) => /^(_astro|engine|icons)\//.test(file)).map((file) => `/${file}`);
}
