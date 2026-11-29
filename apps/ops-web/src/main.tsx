import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ConsoleApiError, ConsoleLayout, LoginPage, RequireAuth, Toaster, type NavItem } from '@voxera/console-ui';
import { OverviewPage } from './pages/overview';
import { CustomersPage } from './pages/customers';
import { CustomerDetailPage } from './pages/customer-detail';
import { TicketsPage } from './pages/tickets';
import { SlaReportPage } from './pages/sla-report';
import { LeadsPage } from './pages/leads';
import { PlansPage } from './pages/plans';
import { FlagsPage } from './pages/flags';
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
  { to: '/', label: 'Overview' },
  { to: '/customers', label: 'Customers' },
  { to: '/tickets', label: 'Support tickets' },
  { to: '/sla-report', label: 'SLA report' },
  { to: '/leads', label: 'Leads', roles: ['sales'] },
  { to: '/plans', label: 'Plans and pricing' },
  { to: '/flags', label: 'Feature flags' },
];

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Toaster />
          <Routes>
            <Route path="/login" element={<LoginPage consoleName="ops console" />} />
            <Route
              element={
                <RequireAuth>
                  <ConsoleLayout consoleName="Ops" accent="text-emerald-600" nav={nav} />
                </RequireAuth>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="customers/:id" element={<CustomerDetailPage />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="sla-report" element={<SlaReportPage />} />
              <Route path="leads" element={<LeadsPage />} />
              <Route path="plans" element={<PlansPage />} />
              <Route path="flags" element={<FlagsPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
