import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { Button, Card, Empty, ErrorText, ListBody, Loading, Screen, color, t } from '../ui';

export function QueueScreen({ onBack }: { onBack?: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = rows(await desk.get('/api/v1/publications', { status: 'scheduled' }));
      setItems(data.filter((item) => item.status === 'scheduled' || !item.status));
    } catch (err: any) {
      setError(err?.message || t('queue.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const act = async (item: any, path: 'cancel' | 'retry' | 'publish') => {
    setError(null);
    try {
      await desk.post(`/api/v1/publications/${idOf(item)}/${path}`, {});
      await load();
    } catch (err: any) {
      setError(err?.message || t('queue.actionFailed'));
    }
  };

  return (
    <Screen title={t('more.queue')} subtitle={t('queue.subtitle')} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label={t('queue.empty')} /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.primaryText }}>{item.provider}</Text>
            <Text style={{ color: color.ink, marginTop: 6, fontWeight: '600' }}>{textOf(item) || 'Scheduled post'}</Text>
            <Text style={{ color: color.muted, marginTop: 4, fontSize: 12 }}>
              {item.scheduledAtUtc ? new Date(item.scheduledAtUtc).toLocaleString() : item.status}
            </Text>
            <Button label={t('compose.publishNow')} onPress={() => act(item, 'publish')} />
            <Button label={t('common.retry')} tone="ghost" onPress={() => act(item, 'retry')} />
            <Button label={t('common.cancel')} tone="danger" onPress={() => act(item, 'cancel')} />
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}
