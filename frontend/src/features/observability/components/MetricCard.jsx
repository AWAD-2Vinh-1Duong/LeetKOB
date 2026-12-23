import { cn } from 'cn';

/**
 * @param {{
 *   label: string,
 *   value: import('react').ReactNode,
 *   hint?: import('react').ReactNode,
 *   tone?: 'default' | 'good' | 'warn' | 'error',
 * }} props
 */
export function MetricCard({ label, value, hint, tone = 'default' }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-5">
      <span className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
        {label}
      </span>
      <span
        className={cn(
          'font-display text-3xl leading-none font-extrabold tabular-nums',
          tone === 'error' && 'text-coral-ink',
          tone === 'warn' && 'text-lemon-ink',
          tone === 'good' && 'text-mint-ink',
        )}
      >
        {value}
      </span>
      {hint && <span className="text-sm text-ink-soft">{hint}</span>}
    </div>
  );
}
