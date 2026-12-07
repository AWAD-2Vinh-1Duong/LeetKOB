import { cn } from 'cn';
import { useMemo } from 'react';
import { highlightCpp } from '@/shared/lib/cpp-highlight.js';

/** @typedef {'pass' | 'violation' | 'unsure' | 'pick'} MarkTone */

/**
 * Read-only C++ with line numbers. Marked lines get a highlighter stroke in the verdict's
 * colour. With `onToggleLine`, each line number is a toggle button, so a TA can pick
 * evidence lines with the mouse or the keyboard.
 * @param {{
 *   source: string,
 *   marks?: Map<number, MarkTone>,
 *   onToggleLine?: (line: number) => void,
 *   label: string,
 *   className?: string,
 * }} props
 */
export function CodeView({ source, marks, onToggleLine, label, className }) {
  const lines = useMemo(() => highlightCpp(source), [source]);
  const width = String(lines.length).length;
  let markIndex = 0;

  return (
    <figure
      aria-label={label}
      translate="no"
      className={cn(
        'overflow-auto rounded-2xl border border-line bg-card font-mono text-[13px] leading-[1.7]',
        className,
      )}
    >
      <ol className="min-w-max py-3">
        {lines.map((tokens, index) => {
          const line = index + 1;
          const tone = marks?.get(line);
          const order = tone ? markIndex++ : 0;
          return (
            <li key={line} className="flex pr-6">
              {onToggleLine ? (
                <button
                  type="button"
                  aria-pressed={tone === 'pick' || tone === 'violation'}
                  aria-label={`Line ${line}`}
                  onClick={() => onToggleLine(line)}
                  className={cn(
                    'sticky left-0 shrink-0 scroll-mt-24 scroll-mb-40 cursor-pointer bg-card pr-4 pl-4 text-right text-ink-soft/60 tabular-nums transition-colors select-none hover:text-grape',
                    tone && 'font-semibold text-ink',
                  )}
                  style={{ width: `${width + 3}ch` }}
                >
                  {line}
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  className={cn(
                    'sticky left-0 shrink-0 bg-card pr-4 pl-4 text-right text-ink-soft/60 tabular-nums select-none',
                    tone && 'font-semibold text-ink',
                  )}
                  style={{ width: `${width + 3}ch` }}
                >
                  {line}
                </span>
              )}
              <span
                className={cn(
                  'pl-1 whitespace-pre',
                  tone && `marker marker-${tone}`,
                )}
                style={
                  tone
                    ? /** @type {any} */ ({ '--marker-index': order })
                    : undefined
                }
              >
                {tokens.length === 0
                  ? ' '
                  : tokens.map((token, i) =>
                      token.kind === 'plain' ? (
                        token.text
                      ) : (
                        <span key={i} className={`tok-${token.kind}`}>
                          {token.text}
                        </span>
                      ),
                    )}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
