import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ConsoleApiError, ConsoleLayout, LoginPage, RequireAuth, Toaster, type NavItem } from '@voxera/console-ui';
import { OverviewPage } from './pages/overview';
import { QueuesPage } from './pages/queues';
import { FailedJobsPage } from './pages/failed-jobs';
import { StaffPage } from './pages/staff';
import { AuditPage } from './pages/audit';
import { IncidentsPage } from './pages/incidents';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (count, error) => !(error instanceof ConsoleApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});

const nav: NavItem[] = [
  { to: '/', label: 'Platform health' },
  { to: '/queues', label: 'Queues' },
  { to: '/failed-jobs', label: 'Failed jobs' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/staff', label: 'Staff', roles: ['superadmin'] },
  { to: '/audit', label: 'Staff audit log', roles: ['superadmin'] },
];

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Toaster />
          <Routes>
            <Route path="/login" element={<LoginPage consoleName="engineering console" />} />
            <Route
              element={
                <RequireAuth>
                  <ConsoleLayout consoleName="Admin" accent="text-indigo-600" nav={nav} />
                </RequireAuth>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="queues" element={<QueuesPage />} />
              <Route path="failed-jobs" element={<FailedJobsPage />} />
              <Route path="incidents" element={<IncidentsPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="audit" element={<AuditPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
