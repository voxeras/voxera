import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { HISTORY_PROVIDERS, desk, idOf, rows, textOf } from '../services/desk';
import { Button, Card, Chip, Empty, ErrorText, ListBody, Loading, Screen, color } from '../ui';

export function HistoryScreen({ onBack, highlightId }: { onBack?: () => void; highlightId?: string }) {
  const [provider, setProvider] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = rows(await desk.get('/api/v1/publications', provider ? { provider } : undefined));
      const next = data.filter((item) => item.status === 'published' || item.status === 'failed');
      setItems(
        highlightId
          ? [...next.filter((item) => idOf(item) === highlightId), ...next.filter((item) => idOf(item) !== highlightId)]
          : next
      );
    } catch (err: any) {
      setError(err?.message || 'History could not load.');
    } finally {
      setLoading(false);
    }
  }, [provider, highlightId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const retry = async (item: any) => {
    setError(null);
    try {
      await desk.post(`/api/v1/publications/${idOf(item)}/retry`, {});
      await load();
    } catch (err: any) {
      setError(err?.message || 'Retry failed.');
    }
  };

  return (
    <Screen title="History" subtitle="Published and failed posts." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <Chip label="All" active={provider === ''} onPress={() => setProvider('')} />
          {HISTORY_PROVIDERS.map((item) => (
            <Chip key={item} label={item} active={provider === item} onPress={() => setProvider(item)} />
          ))}
        </View>
        {items.length === 0 && !loading && !error ? <Empty label="No published or failed posts for this filter." /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            {highlightId && idOf(item) === highlightId ? (
              <Text style={{ color: color.primary, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>Opened from Home</Text>
            ) : null}
            <Text style={{ fontWeight: '700', color: item.status === 'failed' ? color.error : color.success }}>{item.provider} · {item.status}</Text>
            <Text style={{ color: color.ink, marginTop: 6 }}>{textOf(item) || 'Post'}</Text>
            {item.status === 'failed' ? <Button label="Retry" onPress={() => retry(item)} /> : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}
