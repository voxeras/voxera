import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { useSession } from '../session';
import { Button, Card, Empty, ErrorText, ListBody, Loading, Screen, color } from '../ui';

export function ResourceScreen({
  title,
  path,
  onBack,
  empty,
}: {
  title: string;
  path: string;
  onBack: () => void;
  empty: string;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get(path)
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [path]);

  return (
    <Screen title={title} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label={empty} /> : null}
        {items.map((item) => (
          <Card key={idOf(item) || textOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{textOf(item) || item.email || item.url || 'Item'}</Text>
            {item.status ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.status}</Text> : null}
            {item.role ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.role}</Text> : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function WorkspacesScreen({ onBack }: { onBack: () => void }) {
  const { choices, refreshChoices, chooseWorkspace, workspace } = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshChoices().catch((err: Error) => setError(err.message));
  }, [refreshChoices]);

  return (
    <Screen title="Workspaces" subtitle={workspace?.workspaceName} onBack={onBack}>
      <ErrorText message={error} />
      <ListBody>
        {choices.length === 0 ? <Empty label="You don't belong to any other workspaces." /> : null}
        {choices.map((choice) => (
          <Card key={choice.workspaceId}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{choice.workspaceName}</Text>
            <Text style={{ color: color.muted, marginTop: 4 }}>{choice.orgName}</Text>
            <Button label={workspace?.workspaceId === choice.workspaceId ? 'Current workspace' : 'Switch'} tone="ghost" onPress={() => chooseWorkspace(choice)} />
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function AnalyticsScreen({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get('/api/v1/analytics/overview')
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const entries = data && typeof data === 'object'
    ? Object.entries(data).filter(([, value]) => typeof value === 'number' || typeof value === 'string')
    : [];

  return (
    <Screen title="Analytics" subtitle="Performance across your connected channels." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {entries.length === 0 && !loading && !error ? <Empty label="No figures yet. They appear once your channels have activity." /> : null}
        {entries.map(([key, value]) => (
          <Card key={key}>
            <Text style={{ color: color.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }}>{key}</Text>
            <Text style={{ fontSize: 22, fontWeight: '600', color: color.ink, marginTop: 4 }}>{String(value)}</Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}
