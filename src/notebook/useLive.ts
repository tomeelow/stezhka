import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

/**
 * The current result of a notebook query, kept up to date as the notebook changes.
 * `undefined` while the first read is in flight. Pass a stable (module-level) query.
 */
export function useLive<T>(query: () => Promise<T>): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({ next: setValue });
    return () => {
      subscription.unsubscribe();
    };
  }, [query]);
  return value;
}
