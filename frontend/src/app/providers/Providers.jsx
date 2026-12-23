import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { SessionProvider } from '@/features/auth/context/SessionProvider.jsx';
import { ProblemError } from '@/shared/api/client.js';

/** Do not retry a request the server refused on purpose (4xx). */
/** @param {number} failureCount @param {unknown} error */
function retry(failureCount, error) {
  if (
    error instanceof ProblemError &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return failureCount < 2;
}

/** @param {{ children: import('react').ReactNode }} props */
export function Providers({ children }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  );
}
