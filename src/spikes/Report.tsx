import { useState } from 'react';

/** A spike's results as JSON, ready to paste into docs/ADR.md. */
export function Report({ data }: { data: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(data, null, 2);
  return (
    <section className="report" aria-label="Results">
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
          });
        }}
      >
        {copied ? 'Copied' : 'Copy results'}
      </button>
      <pre data-testid="report">{text}</pre>
    </section>
  );
}
