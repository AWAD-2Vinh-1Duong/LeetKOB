import { createBrowserRouter } from 'react-router';
import { LoginPage } from '@/features/auth/pages/LoginPage.jsx';
import { RequireAuth } from '@/features/auth/components/RequireAuth.jsx';
import { LabPage } from '@/features/labs/pages/LabPage.jsx';
import { SubmissionStatusPage } from '@/features/submissions/pages/SubmissionStatusPage.jsx';
import { AppShell } from './layout/AppShell.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

// Staff-only screens load on demand, so students never download them.
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'labs/:labId', element: <LabPage /> },
          {
            path: 'submissions/:submissionId',
            element: <SubmissionStatusPage />,
          },
          {
            element: <RequireAuth roles={['ta', 'admin']} />,
            children: [
              {
                path: 'labs/new',
                lazy: async () => ({
                  Component: (
                    await import('@/features/labs/pages/CreateLabPage.jsx')
                  ).CreateLabPage,
                }),
              },
              {
                path: 'labs/:labId/results',
                lazy: async () => ({
                  Component: (
                    await import('@/features/appeals/pages/LabResultsPage.jsx')
                  ).LabResultsPage,
                }),
              },
              {
                path: 'labs/:labId/review',
                lazy: async () => ({
                  Component: (
                    await import('@/features/review-queue/pages/ReviewQueuePage.jsx')
                  ).ReviewQueuePage,
                }),
              },
            ],
          },
          {
            element: <RequireAuth roles={['observer', 'admin']} />,
            children: [
              {
                path: 'observability',
                lazy: async () => ({
                  Component: (
                    await import('@/features/observability/pages/ObservabilityPage.jsx')
                  ).ObservabilityPage,
                }),
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
