/** @param {{ lines: import('../api/appeals.api.js').EvidenceLine[] }} props */
export function Evidence({ lines }) {
  if (lines.length === 0) return null;
  return (
    <ul
      translate="no"
      aria-label="Evidence lines"
      className="overflow-x-auto rounded-xl bg-wash px-3.5 py-2.5 font-mono text-[13px] leading-relaxed"
    >
      {lines.map(({ line, text }) => (
        <li key={line} className="flex gap-4 whitespace-pre">
          <span className="shrink-0 text-ink-soft tabular-nums">{line}</span>
          {text}
        </li>
      ))}
    </ul>
  );
}
