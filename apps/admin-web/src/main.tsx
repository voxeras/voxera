import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ConsoleApiError, ConsoleLayout, LoginPage, RequireAuth, Toaster, useAuth, type NavItem } from '@voxera/console-ui';
import { OverviewPage } from './pages/overview';
import { QueuesPage } from './pages/queues';
import { FailedJobsPage } from './pages/failed-jobs';
import { StaffPage } from './pages/staff';
import { AuditPage } from './pages/audit';
import { IncidentsPage } from './pages/incidents';
import { SlosPage } from './pages/slos';
import { VendorsPage } from './pages/vendors';
import { VendorDetailPage } from './pages/vendor-detail';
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
  { to: '/', label: 'Platform health', roles: ['engineer'] },
  { to: '/queues', label: 'Queues', roles: ['engineer'] },
  { to: '/failed-jobs', label: 'Failed jobs', roles: ['engineer'] },
  { to: '/incidents', label: 'Incidents', roles: ['engineer'] },
  { to: '/slos', label: 'SLOs', roles: ['engineer'] },
  { to: '/vendors', label: 'Vendors', roles: ['engineer', 'finance'] },
  { to: '/staff', label: 'Staff', roles: ['superadmin'] },
  { to: '/audit', label: 'Staff audit log', roles: ['superadmin'] },
];

/** Finance staff only have Vendors, so they start there. */
function Home() {
  const { can } = useAuth();
  return can('engineer') ? <OverviewPage /> : <Navigate to="/vendors" replace />;
}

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
              <Route index element={<Home />} />
              <Route path="vendors" element={<VendorsPage />} />
              <Route path="vendors/:vendorId" element={<VendorDetailPage />} />
              <Route path="queues" element={<QueuesPage />} />
              <Route path="failed-jobs" element={<FailedJobsPage />} />
              <Route path="incidents" element={<IncidentsPage />} />
              <Route path="slos" element={<SlosPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="audit" element={<AuditPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
