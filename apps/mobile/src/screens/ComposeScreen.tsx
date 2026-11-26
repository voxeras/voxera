import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { desk, idOf, rows } from '../services/desk';
import { uploadLibraryAsset } from '../services/media';
import { DateTimeField } from '../components/DateTimeField';
import { Button, Chip, ErrorText, Field, ListBody, Screen, color } from '../ui';

export function ComposeScreen() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [mediaIds, setMediaIds] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<Date | null>(null);
  const [subreddit, setSubreddit] = useState('');
  const [topicType, setTopicType] = useState('STANDARD');
  const [visibility, setVisibility] = useState('public');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([desk.get('/api/v1/social/accounts'), desk.get('/api/v1/media').catch(() => [])])
      .then(([accountData, mediaData]) => {
        setAccounts(rows(accountData).filter((account) => account.provider !== 'whatsapp'));
        setMedia(rows(mediaData));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const providers = useMemo(
    () => accounts.filter((account) => selected.includes(idOf(account))).map((account) => account.provider),
    [accounts, selected]
  );

  const toggle = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const providerOptions = (provider: string) => {
    if (provider === 'reddit') return { subreddit, title: text.split('\n')[0] };
    if (provider === 'google_business') return { topicType };
    if (provider === 'mastodon') return { visibility };
    if (provider === 'telegram') {
      return {
        pollQuestion,
        pollOptions: pollOptions.split(',').map((item) => item.trim()).filter(Boolean),
      };
    }
    return {};
  };

  const toggleMedia = (id: string) => {
    setMediaIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const save = async (mode: 'draft' | 'schedule' | 'now') => {
    if (!text.trim() || selected.length === 0) {
      setError('Write the post and pick at least one account.');
      return;
    }
    if (providers.includes('reddit') && !subreddit.trim()) {
      setError('Reddit needs a subreddit.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const content = await desk.post<any>('/api/v1/content', {
        title: text.trim().slice(0, 80),
        contentType: 'post',
        metadata: { text },
      });
      const contentId = idOf(content);
      for (const accountId of selected) {
        const account = accounts.find((item) => idOf(item) === accountId);
        const publication = await desk.post<any>(`/api/v1/content/${contentId}/publications`, {
          contentItemId: contentId,
          socialProviderAccountId: accountId,
          content: { text },
          mediaAssetIds: mediaIds,
          providerOptions: providerOptions(account?.provider),
        });
        if (mode === 'schedule') {
          if (!when) throw new Error('Pick a date and time to schedule.');
          if (when.getTime() <= Date.now()) throw new Error('Pick a time in the future.');
          await desk.post(`/api/v1/publications/${idOf(publication)}/schedule`, { scheduledAt: when.toISOString() });
        }
        if (mode === 'now') {
          await desk.post(`/api/v1/publications/${idOf(publication)}/publish`, {});
        }
      }
      setNotice(mode === 'schedule' ? 'Scheduled.' : mode === 'now' ? 'Published.' : 'Draft saved.');
      setText('');
    } catch (err: any) {
      setError(err?.message || 'The post could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const assist = async (kind: 'generate' | 'rewrite' | 'hashtags') => {
    if (text.trim().length < 3 && kind !== 'rewrite') {
      setError('Write a few words first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (kind === 'generate') {
        const result = await desk.post<any>('/api/v1/ai/generate', { prompt: text });
        if (result.content) setText(String(result.content));
      } else if (kind === 'rewrite') {
        const result = await desk.post<any>('/api/v1/ai/rewrite', { text });
        if (result.content) setText(String(result.content));
      } else {
        const result = await desk.post<any>('/api/v1/ai/hashtags', { text });
        const tags = Array.isArray(result.hashtags) ? result.hashtags.join(' ') : '';
        if (tags) setText((current) => `${current}\n${tags}`.trim());
      }
    } catch (err: any) {
      setError(err?.message || 'AI could not complete that.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Compose" subtitle="Write once, post to the accounts you pick.">
      <ErrorText message={error} />
      {notice ? <Text style={{ color: color.success, paddingHorizontal: 20, marginBottom: 8 }}>{notice}</Text> : null}
      <ListBody>
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Accounts</Text>
        {accounts.length === 0 ? <Text style={{ color: color.muted, marginBottom: 12 }}>No publishing accounts are connected.</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {accounts.map((account) => {
            const id = idOf(account);
            return (
              <Chip
                key={id}
                label={account.displayName || account.username || account.provider}
                active={selected.includes(id)}
                onPress={() => toggle(id)}
              />
            );
          })}
        </View>
        <Field label="Post" value={text} onChangeText={setText} placeholder="Write the post" multiline />
        {providers.includes('reddit') ? <Field label="Subreddit" value={subreddit} onChangeText={setSubreddit} placeholder="marketing" /> : null}
        {providers.includes('google_business') ? (
          <Field label="Google post type" value={topicType} onChangeText={setTopicType} placeholder="STANDARD, EVENT, or OFFER" />
        ) : null}
        {providers.includes('mastodon') ? (
          <Field label="Mastodon visibility" value={visibility} onChangeText={setVisibility} placeholder="public, unlisted, followers, or direct" />
        ) : null}
        {providers.includes('telegram') ? (
          <>
            <Field label="Telegram poll question" value={pollQuestion} onChangeText={setPollQuestion} />
            <Field label="Telegram poll choices" value={pollOptions} onChangeText={setPollOptions} placeholder="Yes, No" />
          </>
        ) : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Media</Text>
        <Button
          label="Attach from library"
          tone="ghost"
          onPress={async () => {
            setError(null);
            try {
              const asset = await uploadLibraryAsset();
              const id = idOf(asset);
              if (id) {
                setMedia((current) => [asset, ...current]);
                setMediaIds((current) => (current.includes(id) ? current : [id, ...current]));
              }
            } catch (err: any) {
              setError(err?.message || 'The file wasn\'t uploaded. Please try again.');
            }
          }}
        />
        {media.length === 0 ? <Text style={{ color: color.muted, marginBottom: 12 }}>No library assets to attach.</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {media.map((asset) => {
            const id = idOf(asset);
            return (
              <Chip
                key={id}
                label={asset.originalFilename || asset.filename || asset.mimeType || 'Asset'}
                active={mediaIds.includes(id)}
                onPress={() => toggleMedia(id)}
              />
            );
          })}
        </View>
        <DateTimeField label="Schedule time" value={when} onChange={setWhen} />
        <Button label="Draft with AI" tone="ghost" onPress={() => assist('generate')} disabled={busy} />
        <Button label="Rewrite" tone="ghost" onPress={() => assist('rewrite')} disabled={busy} />
        <Button label="Hashtags" tone="ghost" onPress={() => assist('hashtags')} disabled={busy} />
        <Button label="Save draft" onPress={() => save('draft')} disabled={busy} />
        <Button label="Schedule" onPress={() => save('schedule')} disabled={busy} />
        <Button label="Publish now" onPress={() => save('now')} disabled={busy} />
      </ListBody>
    </Screen>
  );
}
