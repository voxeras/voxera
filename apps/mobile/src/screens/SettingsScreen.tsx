import React, { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { getApiBase, setApiBase } from '../services/api';
import { ALLOW_API_OVERRIDE, SHOW_BILLING_LINKS } from '../config';
import { desk, rows } from '../services/desk';
import { useSession } from '../session';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, Screen, color, t } from '../ui';
import { LANGUAGES, LANGUAGE_NAMES, type MessageKey } from '../i18n';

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
      setError(err?.message || t('settings.saveFailed'));
    }
  };

  const openBilling = async () => {
    setError(null);
    try {
      const result = await desk.post<{ url: string }>('/api/v1/billing/portal', {});
      if (result.url) await Linking.openURL(result.url);
    } catch (err: any) {
      setError(err?.message || t('settings.billingFailed'));
    }
  };

  return (
    <Screen title={t('more.settings')} subtitle={workspace?.workspaceName} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Card>
          <Text style={{ fontWeight: '700', color: color.ink }}>{me?.firstName} {me?.lastName}</Text>
          <Text style={{ color: color.muted, marginTop: 4 }}>{me?.email}</Text>
        </Card>
        {ALLOW_API_OVERRIDE ? (
          <Field label={t('settings.apiOrigin')} value={apiOrigin} onChangeText={setApiOrigin} placeholder="https://api.example.com" />
        ) : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>{t('settings.language')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {LANGUAGES.map((code) => (
            <Chip key={code} label={LANGUAGE_NAMES[code] || code} active={locale.split('-')[0] === code} onPress={() => setLocale(code)} />
          ))}
        </View>
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>{t('settings.theme')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          {['light', 'dark', 'system'].map((item) => (
            <Chip key={item} label={t(`settings.theme.${item}` as MessageKey)} active={theme === item} onPress={() => setTheme(item)} />
          ))}
        </View>
        <Button label={t('settings.save')} onPress={save} />
        <Card>
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('settings.plan')}</Text>
          <Text style={{ color: color.ink, marginTop: 6 }}>{billing?.planName || billing?.plan || t('settings.unavailable')}</Text>
          <Text style={{ color: color.muted, marginTop: 4 }}>{t('settings.planHint')}</Text>
        </Card>
        {SHOW_BILLING_LINKS ? <Button label={t('settings.openBilling')} tone="ghost" onPress={openBilling} /> : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>{t('settings.sessions')}</Text>
        {sessions.length === 0 ? <Empty label={t('settings.noSessions')} /> : null}
        {sessions.map((session) => (
          <Card key={session._id || session.id}>
            <Text style={{ color: color.ink }}>{session.userAgent || session.ipAddress || t('settings.session')}</Text>
          </Card>
        ))}
        <Button label={t('settings.signOut')} tone="danger" onPress={signOut} />
      </ListBody>
    </Screen>
  );
}
