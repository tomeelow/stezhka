/**
 * The levelled log. Model and pack versions, timings and queue sizes go here; audio, images
 * and coordinates never do.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';
type Fields = Record<string, string | number | boolean | null>;

const ORDER: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN: Level = import.meta.env.DEV ? 'debug' : 'info';

function write(level: Level, message: string, fields?: Fields): void {
  if (ORDER[level] < ORDER[MIN]) return;
  console[level](`[stezhka] ${message}`, fields ?? '');
}

export const log = {
  debug: (message: string, fields?: Fields) => {
    write('debug', message, fields);
  },
  info: (message: string, fields?: Fields) => {
    write('info', message, fields);
  },
  warn: (message: string, fields?: Fields) => {
    write('warn', message, fields);
  },
  error: (message: string, fields?: Fields) => {
    write('error', message, fields);
  },
};
