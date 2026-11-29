import React, { useCallback, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { REPLY_BLOCKED, desk, idOf, rows, textOf } from '../services/desk';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, Screen, color, t } from '../ui';

export function InboxScreen({
  onBack,
  conversationId,
  onOpenThread,
}: {
  onBack?: () => void;
  conversationId?: string;
  onOpenThread?: (id: string) => void;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [replies, setReplies] = useState<any[]>([]);
  const [conversation, setConversation] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(rows(await desk.get('/api/v1/inbox/conversations')));
    } catch (err: any) {
      setError(err?.message || t('inbox.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const [thread, saved, convos] = await Promise.all([
        desk.get(`/api/v1/inbox/conversations/${conversationId}/messages`),
        desk.get('/api/v1/inbox/saved-replies').catch(() => []),
        desk.get('/api/v1/inbox/conversations').catch(() => []),
      ]);
      setMessages(rows(thread));
      setReplies(rows(saved));
      setConversation(rows(convos).find((item) => idOf(item) === conversationId) || { _id: conversationId });
    } catch (err: any) {
      setError(err?.message || t('inbox.threadFailed'));
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  React.useEffect(() => {
    if (conversationId) loadThread();
    else loadList();
  }, [conversationId, loadList, loadThread]);

  const send = async () => {
    if (!reply.trim() || !conversationId) return;
    setError(null);
    try {
      await desk.post(`/api/v1/inbox/conversations/${conversationId}/messages`, { content: reply });
      setReply('');
      await loadThread();
    } catch (err: any) {
      setError(err?.message || t('inbox.replyFailed'));
    }
  };

  if (conversationId) {
    const blocked = REPLY_BLOCKED.has(String(conversation?.provider || ''));
    return (
      <Screen title={conversation?.customer?.name || conversation?.provider || t('inbox.thread')} onBack={onBack}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        <ListBody>
          {messages.length === 0 && !loading && !error ? <Empty label={t('inbox.noMessages')} /> : null}
          {messages.map((item) => (
            <Card key={idOf(item)}>
              <Text style={{ color: color.muted, fontSize: 12 }}>{item.author || item.direction || item.provider}</Text>
              <Text style={{ color: color.ink, marginTop: 6 }}>{item.content || item.text || textOf(item)}</Text>
            </Card>
          ))}
          {blocked ? (
            <Text style={{ color: color.warning }}>This network doesn't allow replies from Voxera. Reply in the network's own app.</Text>
          ) : (
            <>
              {replies.length > 0 ? (
                <>
                  <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Saved replies</Text>
                  {replies.map((item) => (
                    <Chip key={idOf(item)} label={item.title || textOf(item) || t('inbox.reply')} onPress={() => setReply(item.body || item.text || textOf(item))} />
                  ))}
                </>
              ) : null}
              <Field label={t('inbox.reply')} value={reply} onChangeText={setReply} multiline />
              <Button label={t('inbox.send')} onPress={send} />
            </>
          )}
        </ListBody>
      </Screen>
    );
  }

  return (
    <Screen title={t('tabs.inbox')} subtitle={t('inbox.subtitle')} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label={t('inbox.empty')} /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpenThread?.(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.customer?.name || item.provider || 'Conversation'}</Text>
              <Text style={{ color: color.muted, marginTop: 4, fontSize: 12 }}>{item.provider}</Text>
              <Text style={{ color: color.ink, marginTop: 8 }}>{textOf(item)}</Text>
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}
