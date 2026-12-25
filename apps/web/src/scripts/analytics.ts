import { ANALYTICS_ORIGIN, UMAMI_WEBSITE_ID } from '../lib/analytics';

/**
 * Counts the page view, once the page has loaded. A script tag in the page, even an async one, holds back the load event
 * the engine, the meanings and the offline cache wait for, so an analytics server that hung would take the site with it.
 */
function countView(): void {
  const script = document.createElement('script');
  script.src = `${ANALYTICS_ORIGIN}/script.js`;
  Object.assign(script.dataset, {
    websiteId: UMAMI_WEBSITE_ID,
    domains: 'yuhd.com',
    excludeSearch: 'true',
    excludeHash: 'true',
    doNotTrack: 'true',
  });
  document.head.append(script);
}

if (document.readyState === 'complete') countView();
else addEventListener('load', countView, { once: true });
