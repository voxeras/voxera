import React, { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { getApiBase, setApiBase } from '../services/api';
import { ALLOW_API_OVERRIDE, SHOW_BILLING_LINKS } from '../config';
import { desk, rows } from '../services/desk';
import { useSession } from '../session';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, Screen, color } from '../ui';

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { user, signOut, workspace, applyPreferences } = useSession();
  const [me, setMe] = useState<any>(user);
  const [locale, setLocale] = useState('');
  const [theme, setTheme] = useState('system');
  const [apiOrigin, setApiOrigin] = useState(getApiBase());
  const [billing, setBilling] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      desk.get('/api/v1/auth/me').catch((err: Error) => { throw err; }),
      desk.get('/api/v1/billing/subscription').catch(() => null),
      desk.get('/api/v1/auth/sessions').catch(() => []),
    ])
      .then(([profile, subscription, sessionRows]) => {
        const person = profile.user || profile;
        setMe(person);
        setLocale(person.locale || '');
        setTheme(person.theme || 'system');
        setBilling(subscription);
        setSessions(rows(sessionRows));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setError(null);
    try {
      if (ALLOW_API_OVERRIDE) await setApiBase(apiOrigin);
      const result = await desk.patch<any>('/api/v1/auth/me', { locale, theme });
      const person = result.user || result;
      setMe(person);
      applyPreferences(person.theme || theme, person.locale || locale);
    } catch (err: any) {
      setError(err?.message || 'Preferences were not saved.');
    }
  };

  const openBilling = async () => {
    setError(null);
    try {
      const result = await desk.post<{ url: string }>('/api/v1/billing/portal', {});
      if (result.url) await Linking.openURL(result.url);
    } catch (err: any) {
      setError(err?.message || 'Billing stays in the browser and could not be opened.');
    }
  };

  return (
    <Screen title="Settings" subtitle={workspace?.workspaceName} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Card>
          <Text style={{ fontWeight: '700', color: color.ink }}>{me?.firstName} {me?.lastName}</Text>
          <Text style={{ color: color.muted, marginTop: 4 }}>{me?.email}</Text>
        </Card>
        {ALLOW_API_OVERRIDE ? (
          <Field label="API origin (debug builds only)" value={apiOrigin} onChangeText={setApiOrigin} placeholder="https://api.example.com" />
        ) : null}
        <Field label="Locale" value={locale} onChangeText={setLocale} placeholder="en" />
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Theme</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          {['light', 'dark', 'system'].map((item) => (
            <Chip key={item} label={item} active={theme === item} onPress={() => setTheme(item)} />
          ))}
        </View>
        <Button label="Save preferences" onPress={save} />
        <Card>
          <Text style={{ fontWeight: '700', color: color.ink }}>Plan</Text>
          <Text style={{ color: color.ink, marginTop: 6 }}>{billing?.planName || billing?.plan || 'Unavailable'}</Text>
          <Text style={{ color: color.muted, marginTop: 4 }}>Plans are managed by your workspace admin.</Text>
        </Card>
        {SHOW_BILLING_LINKS ? <Button label="Open billing" tone="ghost" onPress={openBilling} /> : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Sessions</Text>
        {sessions.length === 0 ? <Empty label="No other sessions were returned." /> : null}
        {sessions.map((session) => (
          <Card key={session._id || session.id}>
            <Text style={{ color: color.ink }}>{session.userAgent || session.ipAddress || 'Session'}</Text>
          </Card>
        ))}
        <Button label="Sign out" tone="danger" onPress={signOut} />
      </ListBody>
    </Screen>
  );
}
