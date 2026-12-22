import { useMutation, useQueryClient } from '@tanstack/react-query';
import { appealsQueryKey, resultsQueryKey } from '../api/appeals.api.js';

/**
 * A change to an appeal or a mark. Both lists show the mark, so both are read again, also
 * after a refusal: it usually means someone else was faster.
 * @template I, O
 * @param {string} labId
 * @param {(input: I) => Promise<O>} mutationFn
 */
export function useLabMutation(labId, mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: appealsQueryKey(labId) });
      queryClient.invalidateQueries({ queryKey: resultsQueryKey(labId) });
    },
  });
}
