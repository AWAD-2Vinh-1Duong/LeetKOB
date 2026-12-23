import { useInfiniteQuery } from '@tanstack/react-query';
import { useApi } from '@/features/auth/context/session-context.js';
import { getResults, resultsQueryKey } from '../api/appeals.api.js';

/**
 * The published marks of a lab. Before publishing it fails with `lab-not-published`.
 * @param {string} labId
 */
export function useResults(labId) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: resultsQueryKey(labId),
    queryFn: ({ pageParam }) => getResults(api, labId, pageParam),
    initialPageParam: /** @type {string | undefined} */ (undefined),
    getNextPageParam: (page) => page.nextCursor,
  });
}
