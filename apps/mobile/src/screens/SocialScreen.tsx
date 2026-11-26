import React, { useEffect, useState } from 'react';
import { Linking, Text } from 'react-native';
import { subscribeConnection, takeConnection } from '../services/connect';
import { desk, idOf, rows } from '../services/desk';
import { useSession } from '../session';
import { Button, Card, Empty, ErrorText, Field, ListBody, Loading, Screen, color } from '../ui';

const LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  threads: 'Threads',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  tiktok: 'TikTok',
  pinterest: 'Pinterest',
  bluesky: 'Bluesky',
  reddit: 'Reddit',
  google_business: 'Google Business',
  mastodon: 'Mastodon',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
};

export function SocialScreen({ onBack, accountId }: { onBack: () => void; accountId?: string }) {
  const { workspace } = useSession();
  const [providers, setProviders] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [host, setHost] = useState('');
  const [botToken, setBotToken] = useState('');
  const [channel, setChannel] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [providerData, accountData] = await Promise.all([
        desk.get('/api/v1/social/providers'),
        desk.get('/api/v1/social/accounts'),
      ]);
      setProviders(rows(providerData));
      setAccounts(rows(accountData));
    } catch (err: any) {
      setError(err?.message || 'Your channels couldn\'t load.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    return subscribeConnection((connection) => setSessionId(connection.sessionId));
  }, []);

  const confirm = async (id: string) => {
    setError(null);
    try {
      const session = await desk.get<any>(`/api/v1/social/connection-sessions/${id}`);
      const discovered = session.discoveredAccounts || rows(session);
      const accountIds = discovered.map((account: any) => account.providerAccountId || idOf(account)).filter(Boolean);
      if (!accountIds.length) throw new Error('That session did not include an account.');
      await desk.post(`/api/v1/social/connection-sessions/${id}/confirm`, {
        accountIds,
        workspaceAssignments: workspace
          ? accountIds.map((accountId: string) => ({ providerAccountId: accountId, workspaceIds: [workspace.workspaceId] }))
          : undefined,
      });
      setSessionId('');
      takeConnection();
      await load();
    } catch (err: any) {
      setError(err?.message || 'We couldn\'t finish connecting that account. Please try again.');
    }
  };

  const connect = async (provider: string) => {
    setError(null);
    try {
      if (provider === 'telegram') {
        const session = await desk.post<any>('/api/v1/social/telegram/connect', { botToken, channel });
        setSessionId(session.sessionId);
        await confirm(session.sessionId);
        return;
      }
      const params: Record<string, string> = { appReturn: '1' };
      if (workspace) params.workspaceIds = workspace.workspaceId;
      if (provider === 'mastodon') {
        if (!host.trim()) {
          setError('Enter the Mastodon server host.');
          return;
        }
        params.instance = host.trim();
      }
      const result = await desk.get<{ authorizationUrl: string }>(`/api/v1/social/${provider}/connect`, params);
      if (!result.authorizationUrl) {
        setError('This network did not return a connect link.');
        return;
      }
      await Linking.openURL(result.authorizationUrl);
    } catch (err: any) {
      setError(err?.message || 'Connect could not start.');
    }
  };

  return (
    <Screen title="Social Channels" subtitle={workspace?.workspaceName} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {providers.length === 0 && !loading && !error ? <Empty label="No networks are available yet." /> : null}
        {providers.map((provider) => {
          const id = provider.provider || provider.id;
          return (
            <Card key={id}>
              <Text style={{ fontWeight: '700', color: color.ink }}>{LABELS[id] || provider.displayName || id}</Text>
              <Text style={{ color: provider.isConfigured ? color.success : color.warning, marginTop: 4 }}>
                {provider.isConfigured ? 'Ready' : 'Unconfigured'}
              </Text>
              <Text style={{ color: color.muted, marginTop: 4 }}>
                {accounts.filter((account) => account.provider === id).length} connected
              </Text>
              {accounts.some((account) => account.provider === id && idOf(account) === accountId) ? (
                <Text style={{ color: color.primary, marginTop: 4, fontWeight: '700' }}>Opened from Home</Text>
              ) : null}
              {id === 'mastodon' ? <Field label="Server" value={host} onChangeText={setHost} placeholder="mastodon.social" /> : null}
              {id === 'telegram' ? (
                <>
                  <Field label="Bot token" value={botToken} onChangeText={setBotToken} />
                  <Field label="Channel" value={channel} onChangeText={setChannel} placeholder="@channel" />
                </>
              ) : null}
              {accounts.filter((account) => account.provider === id).map((account) => (
                <Button
                  key={idOf(account)}
                  label={`Disconnect ${account.displayName || account.username || id}`}
                  tone="danger"
                  onPress={async () => {
                    setError(null);
                    try {
                      await desk.post(`/api/v1/social/accounts/${idOf(account)}/disconnect`, {});
                      await load();
                    } catch (err: any) {
                      setError(err?.message || 'Disconnect failed.');
                    }
                  }}
                />
              ))}
              <Button
                label={provider.isConfigured ? 'Connect' : 'Unconfigured'}
                tone="ghost"
                disabled={!provider.isConfigured}
                onPress={() => connect(id)}
              />
            </Card>
          );
        })}
        <Field label="Connection session" value={sessionId} onChangeText={setSessionId} placeholder="Returned after the browser finishes" />
        <Button label="Finish connection" onPress={() => confirm(sessionId)} disabled={!sessionId} />
      </ListBody>
    </Screen>
  );
}
