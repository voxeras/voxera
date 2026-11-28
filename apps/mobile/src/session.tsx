import React, { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { apiClient, getApiClient, loadApiBase, setUnauthorizedHandler } from './services/api';
import { desk, rows } from './services/desk';
import { tokenStorage, WorkspaceChoice } from './services/keychain';
import { unregisterPush } from './services/push';
import { applyLocale, applyTheme } from './ui';

interface SessionValue {
  ready: boolean;
  user: any | null;
  workspace: WorkspaceChoice | null;
  choices: WorkspaceChoice[];
  error: string | null;
  theme: string;
  locale: string;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; firstName: string; lastName: string }) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  completeWithTokens: (access: string, refresh?: string) => Promise<void>;
  applyPreferences: (theme: string, locale: string) => void;
  chooseWorkspace: (choice: WorkspaceChoice) => Promise<void>;
  refreshChoices: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

async function loadChoices(): Promise<WorkspaceChoice[]> {
  const organizations = rows(await desk.get('/api/v1/organizations'));
  const choices: WorkspaceChoice[] = [];
  for (const organization of organizations) {
    const orgId = String(organization._id || organization.id || '');
    if (!orgId) continue;
    await tokenStorage.setTenantContext({ orgId });
    const spaces = rows(await desk.get('/api/v1/workspaces'));
    for (const space of spaces) {
      const workspaceId = String(space._id || space.id || '');
      if (!workspaceId) continue;
      choices.push({
        orgId,
        orgName: organization.name || 'Organization',
        workspaceId,
        workspaceName: space.name || 'Workspace',
      });
    }
  }
  return choices;
}

function paint(person: any, fallbackTheme = 'system', fallbackLocale = 'en') {
  const theme = person?.theme || fallbackTheme;
  const locale = person?.locale || fallbackLocale;
  applyTheme(theme, Appearance.getColorScheme());
  applyLocale(locale);
  return { theme, locale };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<any | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceChoice | null>(null);
  const [choices, setChoices] = useState<WorkspaceChoice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState('system');
  const [locale, setLocale] = useState('en');

  const applyPreferences = (nextTheme: string, nextLocale: string) => {
    setTheme(nextTheme);
    setLocale(nextLocale);
    paint({ theme: nextTheme, locale: nextLocale });
  };

  const signOut = React.useCallback(async () => {
    await unregisterPush();
    try {
      await apiClient.logout();
    } catch {
      await tokenStorage.clear();
    }
    setUser(null);
    setWorkspace(null);
    setChoices([]);
  }, []);

  const afterAuth = async () => {
    const me = await desk.get<any>('/api/v1/auth/me');
    const person = me.user || me;
    setUser(person);
    const prefs = paint(person);
    setTheme(prefs.theme);
    setLocale(prefs.locale);
    const next = await loadChoices();
    if (next.length === 1) {
      await tokenStorage.setWorkspace(next[0]);
      setWorkspace(next[0]);
      setChoices([]);
    } else {
      setChoices(next);
      setWorkspace(null);
      if (next.length === 0) setError('This account has no workspace yet.');
    }
  };

  useEffect(() => {
    let closed = false;
    setUnauthorizedHandler(() => {
      if (!closed) {
        tokenStorage.clear().finally(() => {
          setUser(null);
          setWorkspace(null);
          setChoices([]);
        });
      }
    });
    (async () => {
      try {
        await loadApiBase();
        await tokenStorage.load();
        const token = await tokenStorage.getAccessToken();
        if (!token) return;
        const me = await desk.get<any>('/api/v1/auth/me');
        if (closed) return;
        const person = me.user || me;
        setUser(person);
        const prefs = paint(person);
        setTheme(prefs.theme);
        setLocale(prefs.locale);
        const saved = await tokenStorage.getWorkspace();
        if (saved?.workspaceId && saved.orgId) {
          await tokenStorage.setWorkspace(saved);
          setWorkspace(saved);
        } else {
          const next = await loadChoices();
          if (closed) return;
          if (next.length === 1) {
            await tokenStorage.setWorkspace(next[0]);
            setWorkspace(next[0]);
          } else {
            setChoices(next);
          }
        }
      } catch (err) {
        if (__DEV__) console.warn('Session restore failed; signing out.', err);
        await tokenStorage.clear();
      } finally {
        if (!closed) setReady(true);
      }
    })();
    return () => {
      closed = true;
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    setError(null);
    await apiClient.login(email.trim(), password);
    await afterAuth();
  };

  const register = async (input: { email: string; password: string; firstName: string; lastName: string }) => {
    setError(null);
    const data = await getApiClient().request<{ accessToken: string; refreshToken?: string; user: any }>(
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    if (!data.accessToken) throw new Error('Registration did not return a session.');
    await tokenStorage.setAccessToken(data.accessToken);
    if (data.refreshToken) await tokenStorage.setRefreshToken(data.refreshToken);
    await afterAuth();
  };

  const forgotPassword = async (email: string) => {
    setError(null);
    await getApiClient().request('/api/v1/auth/password/forgot', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
  };

  const completeWithTokens = async (access: string, refresh?: string) => {
    if (!access) throw new Error('SSO did not return a session.');
    setError(null);
    await tokenStorage.setAccessToken(access);
    if (refresh) await tokenStorage.setRefreshToken(refresh);
    await afterAuth();
  };

  const chooseWorkspace = async (choice: WorkspaceChoice) => {
    await tokenStorage.setWorkspace(choice);
    setWorkspace(choice);
    setChoices([]);
    setError(null);
  };

  const refreshChoices = React.useCallback(async () => {
    const next = await loadChoices();
    setChoices(next);
  }, []);

  return (
    <SessionContext.Provider
      value={{
        ready,
        user,
        workspace,
        choices,
        error,
        theme,
        locale,
        signIn,
        register,
        forgotPassword,
        completeWithTokens,
        applyPreferences,
        chooseWorkspace,
        refreshChoices,
        signOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Session is unavailable');
  return value;
}
