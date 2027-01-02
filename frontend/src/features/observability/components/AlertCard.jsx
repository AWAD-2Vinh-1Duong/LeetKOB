import { cn } from 'cn';
import { formatDateTime } from '@/shared/lib/time.js';
import { formatPercent, formatSeconds } from '../lib/observability.js';

/**
 * @param {{ overview: import('../api/observability.api.js').Overview }} props
 */
export function AlertCard({ overview }) {
  const { slo, alert, modelAlert } = overview;
  const attainmentPercent =
    slo.attainment === null ? 0 : Math.min(100, slo.attainment * 100);

  return (
    <section
      aria-labelledby="slo-heading"
      className="mb-6 grid gap-4 lg:grid-cols-2"
    >
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="slo-heading" className="font-display text-xl font-bold">
              Service level objective
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{slo.description}</p>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold',
              slo.met === true && 'bg-mint/30 text-mint-ink',
              slo.met === false && 'bg-coral/20 text-coral-ink',
              slo.met === null && 'bg-wash text-ink-soft',
            )}
          >
            {slo.met === null ? 'No data' : slo.met ? 'Met' : 'At risk'}
          </span>
        </div>
        <p className="font-display text-4xl font-extrabold tabular-nums">
          {formatPercent(slo.attainment)}
        </p>
        <div
          role="progressbar"
          aria-label="SLO attainment"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(attainmentPercent)}
          className="h-2 overflow-hidden rounded-full bg-wash"
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width]',
              slo.met === false ? 'bg-coral' : 'bg-mint',
            )}
            style={{ width: `${attainmentPercent}%` }}
          />
        </div>
        <p className="text-sm text-ink-soft">
          Target {formatPercent(slo.target)} within {slo.thresholdSeconds}s ·{' '}
          {slo.withinThreshold} of {slo.samples} judged submissions met it (last{' '}
          {overview.windows.historyHours}h).
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">Alert</h2>
            <p className="mt-1 text-sm text-ink-soft">{alert.description}</p>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 py-1 font-mono text-xs font-bold',
              alert.breached
                ? 'bg-coral/20 text-coral-ink'
                : 'bg-mint/30 text-mint-ink',
            )}
          >
            {alert.breached ? 'Breached' : 'OK'}
          </span>
        </div>
        <p className="font-mono text-sm text-ink-soft">
          {alert.rule} · threshold {alert.comparison} {alert.thresholdSeconds}s
        </p>
        <p className="text-sm text-ink-soft">
          Last fired:{' '}
          <span className="font-semibold text-ink">
            {alert.lastFiredAt ? formatDateTime(alert.lastFiredAt) : 'never'}
          </span>
          {alert.history.length > 0 &&
            ` · ${alert.history.length} firing(s) in history`}
        </p>
        {alert.history.length > 0 ? (
          <ol className="flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
            {alert.history.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-line bg-paper px-3 py-2 text-sm"
              >
                <p className="font-mono text-xs text-ink-soft">
                  {formatDateTime(item.firedAt)} · value {item.value}s /{' '}
                  {item.threshold}s
                </p>
                <p className="mt-1 font-medium">{item.message}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-ink-soft">
            No firing recorded yet. Each firing writes an{' '}
            <code className="font-mono text-xs">alert.fired</code> error log row
            at the same timestamp.
          </p>
        )}
        <p className="mt-auto text-xs text-ink-soft">
          SLO judge time p95: {formatSeconds(overview.judge.p95Seconds)} ·
          oldest queued job: {formatSeconds(overview.queue.oldestAgeSeconds)}
        </p>
      </div>
      {modelAlert && (
        <section
          aria-labelledby="model-alert-heading"
          className="rounded-2xl border border-line bg-card p-5 lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="model-alert-heading"
              className="font-display text-xl font-bold"
            >
              Model failure rate
            </h2>
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-bold',
                modelAlert.rate === null
                  ? 'bg-wash text-ink-soft'
                  : modelAlert.breached
                    ? 'bg-coral/20 text-coral-ink'
                    : 'bg-mint/30 text-mint-ink',
              )}
            >
              {modelAlert.rate === null
                ? 'No data'
                : modelAlert.breached
                  ? 'Breached'
                  : 'OK'}
            </span>
          </div>
          <p className="mt-2 text-sm">
            <strong>{formatPercent(modelAlert.rate)}</strong> ·{' '}
            {modelAlert.failures} of {modelAlert.calls} calls failed in the last{' '}
            {modelAlert.windowMinutes} min · alert above{' '}
            {formatPercent(modelAlert.threshold)}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            Counts timeouts, invalid responses and model errors. Last fired{' '}
            {modelAlert.lastFiredAt
              ? formatDateTime(modelAlert.lastFiredAt)
              : 'never'}
            .
          </p>
          {modelAlert.history.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold">
                Recent alerts ({modelAlert.history.length})
              </summary>
              <ol className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                {modelAlert.history.map((item) => (
                  <li key={item.id}>
                    {formatDateTime(item.firedAt)} · {formatPercent(item.value)}{' '}
                    · {item.message}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </section>
      )}
    </section>
  );
}
