import { useRef } from 'react';
import { FIELD } from '@/shared/ui/input.jsx';
import { cn } from 'cn';

/**
 * A plain textarea with line numbers. Tab moves focus as usual, so the editor never
 * traps keyboard users; the line numbers follow the textarea's scroll.
 * @param {{ id: string, value: string, onChange: (value: string) => void, disabled?: boolean, invalid?: boolean }} props
 */
export function CodeEditor({ id, value, onChange, disabled, invalid }) {
  const gutter = useRef(/** @type {HTMLDivElement | null} */ (null));
  const lineCount = Math.max(1, value.split('\n').length);

  return (
    <div
      className={cn(
        FIELD,
        'flex h-[26rem] overflow-hidden p-0 font-mono text-[13px] leading-[1.7] focus-within:border-grape focus-within:ring-4 focus-within:ring-grape/15',
        invalid && 'border-coral-ink',
      )}
    >
      <div
        ref={gutter}
        aria-hidden="true"
        className="shrink-0 overflow-hidden border-r border-line bg-wash/60 py-3 pr-3 pl-4 text-right text-ink-soft/60 tabular-nums select-none"
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (gutter.current)
            gutter.current.scrollTop = event.currentTarget.scrollTop;
        }}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        wrap="off"
        placeholder={'#include <iostream>\n\nint main() {\n    \n}'}
        className="flex-1 resize-none bg-transparent px-4 py-3 whitespace-pre outline-none placeholder:text-ink-soft/50 disabled:cursor-not-allowed"
      />
    </div>
  );
}
