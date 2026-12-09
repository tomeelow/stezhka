import { useIntl } from 'react-intl';
import type { MessageKey } from './messages/en';

type Values = Record<string, string | number | Date>;

/** Messages by key only: an unknown key is a compile error, not a blank on screen. */
export function useT(): (key: MessageKey, values?: Values) => string {
  const intl = useIntl();
  return (key, values) => intl.formatMessage({ id: key }, values);
}
