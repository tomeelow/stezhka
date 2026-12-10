import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * Hash routes: they work under any base path and from the home-screen app without
 * server rewrites, which GitHub Pages can't do.
 */
export const PAGES = [
  'home',
  'listen',
  'snap',
  'tracks',
  'journal',
  'backup',
  'credits',
  'specimen',
] as const;
export type Page = (typeof PAGES)[number];

/** A page, or one find's page in the journal */
export type Route = { page: Page } | { page: 'find'; id: string };

function isPage(name: string): name is Page {
  return (PAGES as readonly string[]).includes(name);
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  const find = /^find\/([\w-]+)$/.exec(path);
  if (find?.[1]) return { page: 'find', id: find[1] };
  return { page: isPage(path) ? path : 'home' };
}

export function href(page: Page): string {
  return page === 'home' ? '#/' : `#/${page}`;
}

export function findHref(id: string): string {
  return `#/find/${encodeURIComponent(id)}`;
}

/** Turns to another page, as a link to it would */
export function go(hash: string): void {
  location.hash = hash;
}

/**
 * The current route. Moving between pages turns the page with a View Transition where the
 * browser has one; elsewhere the page fades in (app.css), and neither moves under reduced
 * motion.
 */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const show = () => {
      flushSync(() => {
        setRoute(parseRoute(location.hash));
      });
      window.scrollTo(0, 0);
    };
    const update = () => {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if ('startViewTransition' in document && !still) document.startViewTransition(show);
      else show();
    };
    addEventListener('hashchange', update);
    return () => {
      removeEventListener('hashchange', update);
    };
  }, []);
  return route;
}
