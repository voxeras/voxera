import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { desk, idOf, rows } from '../services/desk';
import { uploadLibraryAsset } from '../services/media';
import { DateTimeField } from '../components/DateTimeField';
import { Button, Chip, ErrorText, Field, ListBody, Screen, color, getLocale, t } from '../ui';
import { previewFor } from '../services/previews';
import { createOfflineDrafts, isOfflineError, type OfflineDraft } from '../services/offlineDrafts';

const offline = createOfflineDrafts(AsyncStorage);

/** Creates the content item and one draft publication per account. */
async function createDraftOnServer(draft: Pick<OfflineDraft, 'text' | 'accountIds' | 'mediaIds' | 'providerOptions'>) {
  const content = await desk.post<any>('/api/v1/content', { title: draft.text.trim().slice(0, 80), contentType: 'post', metadata: { text: draft.text } });
  const contentId = idOf(content);
  const publications: any[] = [];
  for (const accountId of draft.accountIds) {
    publications.push(
      await desk.post<any>(`/api/v1/content/${contentId}/publications`, {
        contentItemId: contentId,
        socialProviderAccountId: accountId,
        content: { text: draft.text },
        mediaAssetIds: draft.mediaIds,
        providerOptions: draft.providerOptions[accountId] || {},
      })
    );
  }
  return publications;
}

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
  const [pending, setPending] = useState<OfflineDraft[]>([]);
  const restored = useRef(false);

  const syncPending = useCallback(async () => {
    const result = await offline.sync((draft) => createDraftOnServer(draft).then(() => undefined));
    setPending(await offline.list());
    if (result.sent) setNotice(t(result.sent === 1 ? 'compose.sentOne' : 'compose.sentMany', { count: result.sent }));
  }, []);

  // Bring back what was being written, and send drafts saved while offline.
  useEffect(() => {
    offline.loadWorking().then((working) => {
      if (working?.text && !restored.current) {
        setText(working.text);
        setSelected(working.accountIds || []);
        setMediaIds(working.mediaIds || []);
      }
      restored.current = true;
    });
    syncPending().catch(() => undefined);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncPending().catch(() => undefined);
    });
    return () => sub.remove();
  }, [syncPending]);

  useEffect(() => {
    if (!restored.current) return;
    const timer = setTimeout(() => {
      offline.saveWorking({ text, accountIds: selected, mediaIds }).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [text, selected, mediaIds]);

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
      setError(t('compose.needTextAccount'));
      return;
    }
    if (providers.includes('reddit') && !subreddit.trim()) {
      setError(t('compose.needSubreddit'));
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    if (mode === 'schedule') {
      if (!when) {
        setBusy(false);
        setError(t('compose.needTime'));
        return;
      }
      if (when.getTime() <= Date.now()) {
        setBusy(false);
        setError(t('calendar.future'));
        return;
      }
    }
    const draft = {
      text,
      accountIds: selected,
      mediaIds,
      providerOptions: Object.fromEntries(selected.map((id) => [id, providerOptions(accounts.find((item) => idOf(item) === id)?.provider)])),
    };
    try {
      const publications = await createDraftOnServer(draft);
      for (const publication of publications) {
        if (mode === 'schedule') await desk.post(`/api/v1/publications/${idOf(publication)}/schedule`, { scheduledAt: when!.toISOString() });
        if (mode === 'now') await desk.post(`/api/v1/publications/${idOf(publication)}/publish`, {});
      }
      setNotice(mode === 'schedule' ? t('compose.scheduled') : mode === 'now' ? t('compose.published') : t('compose.draftSaved'));
      setText('');
      await offline.clearWorking().catch(() => undefined);
    } catch (err: any) {
      if (isOfflineError(err)) {
        if (mode === 'draft') {
          try {
            await offline.add(draft);
            setPending(await offline.list());
            setNotice(t('compose.offlineSaved'));
            setText('');
            await offline.clearWorking().catch(() => undefined);
          } catch (storeErr: any) {
            setError(storeErr?.message || t('compose.offlineSaveFailed'));
          }
        } else {
          setError(t('compose.offlineNeedDraft'));
        }
      } else {
        setError(err?.message || t('compose.saveFailed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const mediaCounts = useMemo(() => {
    const chosen = media.filter((asset) => mediaIds.includes(idOf(asset)));
    const isVideo = (asset: any) => String(asset.mediaType || asset.mimeType || '').startsWith('video');
    return { images: chosen.filter((a) => !isVideo(a)).length, videos: chosen.filter(isVideo).length };
  }, [media, mediaIds]);
  const previews = useMemo(() => [...new Set(providers)].map((provider) => previewFor(provider, text, mediaCounts)), [providers, text, mediaCounts]);

  const assist = async (kind: 'generate' | 'rewrite' | 'hashtags') => {
    if (text.trim().length < 3 && kind !== 'rewrite') {
      setError(t('compose.needWords'));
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
      setError(err?.message || t('compose.aiFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('tabs.compose')} subtitle={t('compose.subtitle')}>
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
        <Field label={t('calendar.post')} value={text} onChangeText={setText} placeholder={t('compose.writePost')} multiline />
        {providers.includes('reddit') ? <Field label={t('compose.subreddit')} value={subreddit} onChangeText={setSubreddit} placeholder="marketing" /> : null}
        {providers.includes('google_business') ? (
          <Field label={t('compose.googleType')} value={topicType} onChangeText={setTopicType} placeholder="STANDARD, EVENT, OFFER" />
        ) : null}
        {providers.includes('mastodon') ? (
          <Field label={t('compose.mastodonVisibility')} value={visibility} onChangeText={setVisibility} placeholder="public, unlisted, followers, direct" />
        ) : null}
        {providers.includes('telegram') ? (
          <>
            <Field label={t('compose.pollQuestion')} value={pollQuestion} onChangeText={setPollQuestion} />
            <Field label={t('compose.pollChoices')} value={pollOptions} onChangeText={setPollOptions} placeholder={t('compose.pollChoicesHint')} />
          </>
        ) : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Media</Text>
        <Button
          label={t('compose.attach')}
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
              setError(err?.message || t('compose.uploadFailed'));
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
                label={asset.originalFilename || asset.filename || asset.mimeType || t('compose.asset')}
                active={mediaIds.includes(id)}
                onPress={() => toggleMedia(id)}
              />
            );
          })}
        </View>
        {previews.length ? (
          <View style={{ marginBottom: 12, gap: 8 }}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('compose.preview')}</Text>
            {previews.map((p) => (
              <View key={p.provider} style={{ borderWidth: 1, borderColor: p.warnings.length ? color.danger : color.line, borderRadius: 12, padding: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontWeight: '700', color: color.ink }}>{p.label}</Text>
                  <Text style={{ color: p.overBy ? color.danger : color.muted, fontVariant: ['tabular-nums'] }}>
                    {p.length.toLocaleString(getLocale())} / {p.maxLength.toLocaleString(getLocale())}
                  </Text>
                </View>
                <Text style={{ color: color.ink }}>
                  {p.visible || ' '}
                  {p.folded ? <Text style={{ color: color.muted }}>{t('compose.more')}</Text> : null}
                </Text>
                {p.warnings.map((w) => (
                  <Text key={w} style={{ color: color.danger, marginTop: 6 }}>
                    {w}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : null}
        {pending.length ? (
          <View style={{ marginBottom: 12, borderWidth: 1, borderColor: color.line, borderRadius: 12, padding: 12, gap: 6 }}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('compose.phoneDrafts', { count: pending.length })}</Text>
            {pending.map((d) => (
              <View key={d.localId} style={{ gap: 4 }}>
                <Text style={{ color: color.ink }} numberOfLines={2}>
                  {d.text}
                </Text>
                {d.error ? <Text style={{ color: color.danger }}>{t('compose.notSent', { error: d.error })}</Text> : <Text style={{ color: color.muted }}>{t('compose.waiting')}</Text>}
                <Button
                  label={t('compose.deleteLocal')}
                  tone="ghost"
                  onPress={async () => {
                    await offline.remove(d.localId);
                    setPending(await offline.list());
                  }}
                />
              </View>
            ))}
            <Button label={t('compose.sendNow')} tone="ghost" onPress={() => syncPending().catch((err: Error) => setError(err.message))} disabled={busy} />
          </View>
        ) : null}
        <DateTimeField label={t('compose.scheduleTime')} value={when} onChange={setWhen} />
        <Button label={t('compose.aiDraft')} tone="ghost" onPress={() => assist('generate')} disabled={busy} />
        <Button label={t('compose.rewrite')} tone="ghost" onPress={() => assist('rewrite')} disabled={busy} />
        <Button label={t('compose.hashtags')} tone="ghost" onPress={() => assist('hashtags')} disabled={busy} />
        <Button label={t('compose.saveDraft')} onPress={() => save('draft')} disabled={busy} />
        <Button label={t('compose.schedule')} onPress={() => save('schedule')} disabled={busy} />
        <Button label={t('compose.publishNow')} onPress={() => save('now')} disabled={busy} />
      </ListBody>
    </Screen>
  );
}
