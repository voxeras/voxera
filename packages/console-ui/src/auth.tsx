import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, onSessionExpired, refreshSession, setAccessToken } from './api';
import { Loading } from './ui';

export type StaffRole = 'superadmin' | 'engineer' | 'support' | 'sales' | 'finance';

export interface Staff {
  id: string;
  email: string;
  name: string;
  roles: StaffRole[];
  totpEnabled: boolean;
}

export type LoginStep = { step: 'done'; accessToken: string; staff: Staff } | { step: 'totp' } | { step: 'enroll'; secret: string; otpauthUrl: string };

interface AuthState {
  staff: Staff | null;
  ready: boolean;
  login: (email: string, password: string, totpCode?: string) => Promise<LoginStep>;
  logout: () => Promise<void>;
  can: (...roles: StaffRole[]) => boolean;
}

const AuthContext = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = React.useState<Staff | null>(null);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    onSessionExpired(() => setStaff(null));
    // Restore the session from the refresh cookie on page load.
    refreshSession()
      .then(async (ok) => (ok ? setStaff(await api.get<Staff>('/api/auth/me')) : null))
      .catch(() => setStaff(null))
      .finally(() => setReady(true));
  }, []);

  const login = React.useCallback(async (email: string, password: string, totpCode?: string) => {
    const result = await api.post<LoginStep>('/api/auth/login', { email, password, ...(totpCode ? { totpCode } : {}) });
    if (result.step === 'done') {
      setAccessToken(result.accessToken);
      setStaff(result.staff);
    }
    return result;
  }, []);

  const logout = React.useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => undefined);
    setAccessToken(null);
    setStaff(null);
  }, []);

  const can = React.useCallback(
    (...roles: StaffRole[]) => !!staff && (staff.roles.includes('superadmin') || roles.some((r) => staff.roles.includes(r))),
    [staff]
  );

  return <AuthContext.Provider value={{ staff, ready, login, logout, can }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { staff, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading label="Checking your session…" />;
  if (!staff) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
