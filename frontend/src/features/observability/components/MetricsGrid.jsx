import { MetricCard } from './MetricCard.jsx';
import {
  formatPercent,
  formatSeconds,
  formatUsd,
} from '../lib/observability.js';

/**
 * @param {{ overview: import('../api/observability.api.js').Overview }} props
 */
export function MetricsGrid({ overview }) {
  const { requests, queue, judge, model, unsure, spend, windows } = overview;
  const requestErrors = requests.clientErrors + requests.serverErrors;
  const modelErrors = model.errors + model.timeouts;

  return (
    <section
      aria-label="Service metrics"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <MetricCard
        label="Requests"
        value={`${requests.perMinute}/min`}
        hint={`last ${windows.requestsMinutes}m · ${requests.total} total · 4xx ${requests.clientErrors} · 5xx ${requests.serverErrors}`}
        tone={requestErrors > 0 ? 'warn' : 'default'}
      />
      <MetricCard
        label="Queue"
        value={String(queue.depth)}
        hint={`waiting · oldest queued job ${formatSeconds(queue.oldestAgeSeconds)}`}
        tone={queue.oldestAgeSeconds > 60 ? 'warn' : 'default'}
      />
      <MetricCard
        label="Judge time"
        value={`p95 ${formatSeconds(judge.p95Seconds)}`}
        hint={`p50 ${formatSeconds(judge.p50Seconds)} · ${judge.count} judged (${windows.historyHours}h)`}
      />
      <MetricCard
        label="Model calls"
        value={String(model.count)}
        hint={`latency p50 ${formatSeconds(model.p50Seconds)} · p95 ${formatSeconds(model.p95Seconds)} · errors ${model.errors} · timeouts ${model.timeouts}`}
        tone={modelErrors > 0 ? 'warn' : 'default'}
      />
      <MetricCard
        label="Unsure share"
        value={formatPercent(unsure.share)}
        hint={`${unsure.unsure} of ${unsure.total} verdicts are unsure (${windows.historyHours}h)`}
      />
      <MetricCard
        label="Model spend"
        value={formatUsd(spend.totalUsd)}
        hint={`max lab ${formatUsd(spend.maxLabUsd)} vs cap ${spend.capPerLabUsd === null ? 'unset' : formatUsd(spend.capPerLabUsd)}${spend.overCap ? ' · over cap' : ''}`}
        tone={spend.overCap ? 'error' : 'default'}
      />
    </section>
  );
}
