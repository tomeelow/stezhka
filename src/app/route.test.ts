import { describe, expect, it } from 'vitest';
import { findHref, href, PAGES, parseRoute } from './route';

describe('routes', () => {
  it.each(PAGES)('%s round-trips through its href', (page) => {
    expect(parseRoute(href(page))).toEqual({ page });
  });

  it('opens one find by its id', () => {
    const id = crypto.randomUUID();
    expect(parseRoute(findHref(id))).toEqual({ page: 'find', id });
  });

  it.each(['', '#', '#/', '#/nowhere', '#/../listen', '#/find/', '#/find/a/b', '#/find/<x>'])(
    '%j falls back to home',
    (hash) => {
      expect(parseRoute(hash)).toEqual({ page: 'home' });
    },
  );
});
