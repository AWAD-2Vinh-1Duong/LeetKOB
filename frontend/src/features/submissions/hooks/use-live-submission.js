import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useApi } from '@/features/auth/context/session-context.js';
import { ProblemError } from '@/shared/api/client.js';
import { wait } from '@/shared/lib/wait.js';
import {
  getSubmission,
  streamSubmission,
  submissionQueryKey,
} from '../api/submissions.api.js';
import {
  pollInterval,
  readUnlessPushed,
  reconnectDelay,
} from '../lib/submission-status.js';

/**
 * A submission that updates by itself: judging, publishing, appeals and corrections come
 * through the event stream. While the stream is down it is opened again with a growing
 * delay and the page polls instead.
 * @param {string} submissionId
 */
export function useLiveSubmission(submissionId) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);
  const lastPush = useRef(
    /** @type {import('../api/submissions.api.js').Submission | undefined} */ (
      undefined
    ),
  );

  const submission = useQuery({
    queryKey: submissionQueryKey(submissionId),
    queryFn: ({ signal }) =>
      readUnlessPushed(
        () => getSubmission(api, submissionId, signal),
        () =>
          lastPush.current?.id === submissionId ? lastPush.current : undefined,
      ),
    refetchInterval: (query) =>
      query.state.status === 'error'
        ? false
        : pollInterval(query.state.data?.status, live),
  });

  useEffect(() => {
    const abort = new AbortController();
    const { signal } = abort;
    let failures = 0;

    async function follow() {
      while (!signal.aborted) {
        try {
          await streamSubmission(api, submissionId, {
            signal,
            onSubmission: (next) => {
              failures = 0;
              setLive(true);
              lastPush.current = next;
              queryClient.setQueryData(submissionQueryKey(submissionId), next);
            },
          });
        } catch (err) {
          // A 4xx will not change by asking again; the query shows the error.
          if (
            err instanceof ProblemError &&
            err.status >= 400 &&
            err.status < 500
          )
            break;
        }
        if (signal.aborted) return;
        setLive(false);
        await wait(reconnectDelay(failures++), signal);
      }
    }
    void follow();
    return () => abort.abort();
  }, [api, queryClient, submissionId]);

  return { submission, live };
}
