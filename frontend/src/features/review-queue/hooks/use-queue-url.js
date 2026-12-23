import { useSearchParams } from 'react-router';

/** @typedef {import('../lib/review-state.js').QueueFilter} QueueFilter */

/**
 * The filter and the open verdict live in the URL, so a TA can reload or share a link
 * to one verdict (`?show=all&verdict=v-012`).
 */
export function useQueueUrl() {
  const [params, setParams] = useSearchParams();
  const shown = params.get('show');
  /** @type {QueueFilter} */
  const filter = shown === 'done' || shown === 'all' ? shown : 'todo';
  const chosenId = params.get('verdict');

  /** @param {{ show?: QueueFilter, verdict?: string | null }} next */
  const update = (next) =>
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (next.show) out.set('show', next.show);
        if (next.verdict !== undefined) {
          if (next.verdict) out.set('verdict', next.verdict);
          else out.delete('verdict');
        }
        return out;
      },
      { replace: true },
    );

  return {
    filter,
    chosenId,
    /** @param {QueueFilter} value */
    setFilter: (value) => update({ show: value }),
    /** @param {string | null} id */
    setChosenId: (id) => update({ verdict: id }),
  };
}
