import { useEffect, useState } from 'react';

/**
 * Hash routes: they work under any base path and from the home-screen app without
 * server rewrites, which GitHub Pages can't do.
 */
export const ROUTES = [
  'home',
  'listen',
  'snap',
  'tracks',
  'backup',
  'credits',
  'specimen',
] as const;
export type Route = (typeof ROUTES)[number];

function isRoute(name: string): name is Route {
  return (ROUTES as readonly string[]).includes(name);
}

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return isRoute(name) ? name : 'home';
}

export function href(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const update = () => {
      setRoute(parseRoute(location.hash));
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', update);
    return () => {
      removeEventListener('hashchange', update);
    };
  }, []);
  return route;
}
