import { cn } from 'cn';

const LEVEL_CLASS = {
  debug: 'bg-wash text-ink-soft',
  info: 'bg-grape-soft text-grape',
  warn: 'bg-lemon/40 text-lemon-ink',
  error: 'bg-coral/20 text-coral-ink',
};

/**
 * @param {{
 *   items: import('../api/observability.api.js').ObsLog[],
 *   onSelectSubmission: (submissionId: string) => void,
 * }} props
 */
export function LogsTable({ items, onSelectSubmission }) {
  if (items.length === 0) {
    return (
      <p className="p-5 text-sm text-ink-soft">
        No log rows match these filters yet.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs font-semibold tracking-wide text-ink-soft uppercase">
            <th className="px-4 py-2.5">Time (UTC)</th>
            <th className="px-4 py-2.5">Level</th>
            <th className="px-4 py-2.5">Service</th>
            <th className="px-4 py-2.5">Event / message</th>
            <th className="px-4 py-2.5">Ids</th>
            <th className="px-4 py-2.5">Fields</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-line/60 align-top last:border-0"
            >
              <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap text-ink-soft">
                {item.time.replace('T', ' ').slice(0, 23)}
              </td>
              <td className="px-4 py-2.5">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold',
                    LEVEL_CLASS[item.level] ?? 'bg-wash text-ink-soft',
                  )}
                >
                  {item.level}
                </span>
              </td>
              <td className="px-4 py-2.5 font-mono text-xs">{item.service}</td>
              <td className="max-w-[22rem] px-4 py-2.5">
                <p className="font-mono text-xs font-semibold text-ink">
                  {item.event}
                </p>
                <p className="mt-0.5 break-words text-ink-soft">
                  {item.message}
                </p>
              </td>
              <td className="max-w-[16rem] px-4 py-2.5 font-mono text-[11px] text-ink-soft">
                {item.submissionId && (
                  <button
                    type="button"
                    onClick={() => onSelectSubmission(item.submissionId ?? '')}
                    className="block cursor-pointer text-left break-all text-grape underline underline-offset-2 hover:text-ink"
                    title="Open this submission's logs and trace"
                  >
                    {item.submissionId}
                  </button>
                )}
                {item.requestId && (
                  <span className="block break-all">req {item.requestId}</span>
                )}
                {item.traceId && (
                  <span className="block break-all">trace {item.traceId}</span>
                )}
              </td>
              <td className="max-w-[20rem] px-4 py-2.5 font-mono text-[11px] break-all text-ink-soft">
                {Object.keys(item.fields).length === 0
                  ? '—'
                  : JSON.stringify(item.fields)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
