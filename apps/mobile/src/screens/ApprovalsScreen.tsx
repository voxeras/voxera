import React, { useCallback, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { Button, Card, Empty, ErrorText, Field, ListBody, Loading, Screen, color, t } from '../ui';

export function ApprovalsScreen({ onBack, requestId }: { onBack?: () => void; requestId?: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (requestId) {
        // The single-request endpoint returns { request, steps, actions } without the post text,
        // so the list entry (which includes the content item) fills in the title and text.
        const [single, list] = await Promise.all([
          desk.get<any>(`/api/v1/approvals/requests/${requestId}`).catch(() => null),
          desk.get('/api/v1/approvals/requests').then(rows).catch(() => [] as any[]),
        ]);
        const fromList = list.find((item) => idOf(item) === requestId);
        const request = single?.request || single;
        setDetail(request || fromList ? { ...(fromList || {}), ...(request || {}), contentItem: fromList?.contentItem } : null);
        setItems([]);
      } else {
        const data = rows(await desk.get('/api/v1/approvals/requests', { status: 'pending' }));
        setItems(data.filter((item) => !item.status || item.status === 'pending'));
        setDetail(null);
      }
    } catch (err: any) {
      setError(err?.message || t('approvals.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const decide = async (item: any, action: 'approve' | 'reject' | 'changes_requested') => {
    setError(null);
    try {
      await desk.post(`/api/v1/approvals/requests/${idOf(item)}/action`, {
        action,
        ...(comment.trim() ? { comment } : {}),
      });
      setComment('');
      await load();
    } catch (err: any) {
      setError(err?.message || t('approvals.notSaved'));
    }
  };

  if (detail) {
    const snapshot = detail.contentSnapshot || detail.snapshot || detail.contentItem || {};
    return (
      <Screen title={snapshot.title || t('home.approval')} onBack={requestId ? onBack : () => setDetail(null)}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        <ListBody>
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink }}>{snapshot.title || textOf(snapshot) || 'Request'}</Text>
            <Text style={{ color: color.ink, marginTop: 8 }}>{snapshot.text || snapshot.content?.text || textOf(snapshot) || textOf(detail)}</Text>
            {detail.status ? <Text style={{ color: color.muted, marginTop: 8 }}>{detail.status}</Text> : null}
          </Card>
          <Field label={t('approvals.comment')} value={comment} onChangeText={setComment} placeholder={t('common.optional')} />
          <Button label={t('approvals.approve')} onPress={() => decide(detail, 'approve')} />
          <Button label={t('approvals.requestChanges')} tone="ghost" onPress={() => decide(detail, 'changes_requested')} />
          <Button label={t('approvals.reject')} tone="danger" onPress={() => decide(detail, 'reject')} />
        </ListBody>
      </Screen>
    );
  }

  return (
    <Screen title={t('more.approvals')} subtitle={t('approvals.subtitle')} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label={t('approvals.empty')} /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} testID="approval-item" onPress={() => setDetail(item)}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.contentItem?.title || item.contentSnapshot?.title || t('home.approval')}</Text>
              <Text style={{ color: color.ink, marginTop: 6 }}>{textOf(item.contentSnapshot) || textOf(item.contentItem) || textOf(item)}</Text>
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}
