import { describe, expect, it } from 'vitest';
import { href, parseRoute, ROUTES } from './route';

describe('routes', () => {
  it.each(ROUTES)('%s round-trips through its href', (route) => {
    expect(parseRoute(href(route))).toBe(route);
  });

  it.each(['', '#', '#/', '#/nowhere', '#/../listen'])('%j falls back to home', (hash) => {
    expect(parseRoute(hash)).toBe('home');
  });
});
