import { describe, expect, it } from 'vitest';
import { keepList, precacheList } from './precache.ts';

describe('precacheList', () => {
  it('takes the pages, the bundled code and styles and the icons, never the engine, fonts or place data', () => {
    const files = [
      'index.html',
      'profiles.html',
      'chart.html',
      'reading.html',
      '404.html',
      'gone.html',
      'engine-check.html',
      '_astro/index.AbC.css',
      '_astro/home.DeF.js',
      '_astro/places.GhI.json',
      '_astro/ysabeau-latin.JkL.woff2',
      'engine/worker-abc.js',
      'engine/sepl_18-x.se1',
      'icons/icon-192.png',
      'manifest.webmanifest',
      'favicon.svg',
      'og.png',
      '_headers',
      'sitemap.xml',
    ];
    expect(precacheList(files)).toEqual([
      '/',
      '/profiles',
      '/chart',
      '/reading',
      '/404',
      '/_astro/index.AbC.css',
      '/_astro/home.DeF.js',
      '/icons/icon-192.png',
      '/manifest.webmanifest',
      '/favicon.svg',
    ]);
  });
});

describe('keepList', () => {
  it('keeps every file under the hashed folders and no page', () => {
    const files = [
      'index.html',
      'engine/sepl_18-x.se1',
      '_astro/ysabeau-latin.JkL.woff2',
      '_astro/places.GhI.json',
      'icons/icon-192.png',
      'favicon.svg',
    ];
    expect(keepList(files)).toEqual([
      '/engine/sepl_18-x.se1',
      '/_astro/ysabeau-latin.JkL.woff2',
      '/_astro/places.GhI.json',
      '/icons/icon-192.png',
    ]);
  });
});
