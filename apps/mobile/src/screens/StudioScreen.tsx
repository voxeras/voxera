import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { STUDIOS, StudioDef, YOUTUBE_SECTIONS } from '../studios';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, MenuRow, Screen, color, t } from '../ui';

export function StudioListScreen({ onOpen, onBack }: { onOpen: (provider: string) => void; onBack: () => void }) {
  return (
    <Screen title={t('more.studios')} subtitle={t('studio.subtitle')} onBack={onBack}>
      <ListBody>
        {STUDIOS.map((studio) => (
          <MenuRow key={studio.id} label={t('studio.name', { network: studio.label })} onPress={() => onOpen(studio.id)} />
        ))}
      </ListBody>
    </Screen>
  );
}

export function StudioScreen({ studio, onBack }: { studio: StudioDef; onBack: () => void }) {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountId, setAccountId] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [extra, setExtra] = useState<any[]>([]);
  const [capabilities, setCapabilities] = useState<any>(null);
  const [section, setSection] = useState(studio.listPath);
  const [videoId, setVideoId] = useState('');
  const [reviewReply, setReviewReply] = useState('');
  const [commentReply, setCommentReply] = useState('');
  const [templateTo, setTemplateTo] = useState('');
  const [template, setTemplate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get('/api/v1/social/accounts')
      .then((data) => {
        const matches = rows(data).filter((account) => account.provider === studio.id);
        setAccounts(matches);
        if (matches[0]) setAccountId(idOf(matches[0]));
        else setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, [studio.id]);

  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const root = studio.youtube ? `/api/v1/youtube/${accountId}` : `/api/v1/${studio.id}/${accountId}`;
    const path = section === 'captions' ? (videoId ? `videos/${encodeURIComponent(videoId)}/captions` : '') : section;
    Promise.all([
      desk.get(`${root}/capabilities`).catch(() => null),
      path ? desk.get(`${root}/${path}`) : Promise.resolve([]),
      studio.boards ? desk.get(`${root}/boards`).catch(() => []) : Promise.resolve([]),
      studio.reviews && section === studio.listPath ? desk.get(`${root}/reviews`).catch(() => []) : Promise.resolve([]),
      studio.templates ? desk.get(`${root}/templates`).catch(() => []) : Promise.resolve([]),
    ])
      .then(([caps, list, boards, reviews, templates]) => {
        if (cancelled) return;
        setCapabilities(caps);
        const primary = rows(list);
        setItems(primary);
        if (studio.boards) setExtra(rows(boards).length ? rows(boards) : rows((boards as any)?.boards ? boards : []));
        if (studio.reviews) setExtra(rows(reviews));
        if (studio.templates) setExtra(rows(templates));
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, section, studio, videoId]);

  const act = async (path: string, body?: Record<string, unknown>) => {
    setError(null);
    try {
      await desk.post(`/api/v1/${studio.id}/${accountId}/${path}`, body || {});
    } catch (err: any) {
      setError(err?.message || t('studio.actionFailed'));
    }
  };

  return (
    <Screen title={studio.label} subtitle={capabilities?.memberCount != null ? t('studio.members', { count: capabilities.memberCount }) : undefined} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {accounts.map((account) => {
            const id = idOf(account);
            return (
              <Chip
                key={id}
                label={account.displayName || account.username || studio.label}
                active={accountId === id}
                onPress={() => setAccountId(id)}
              />
            );
          })}
        </View>
        {accounts.length === 0 && !loading && !error ? <Empty label={t('studio.connectFirst')} /> : null}
        {studio.youtube ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <Chip label={t('studio.videos')} active={section === 'videos'} onPress={() => setSection('videos')} />
            {YOUTUBE_SECTIONS.map((item) => (
              <Chip key={item.id} label={t(item.label)} active={section === item.id} onPress={() => setSection(item.id)} />
            ))}
          </View>
        ) : null}
        {section === 'captions' ? <Field label={t('studio.videoId')} value={videoId} onChangeText={setVideoId} placeholder={t('studio.videoIdHint')} /> : null}
        {items.length === 0 && !loading && accountId ? <Empty label={t('studio.nothing')} /> : null}
        {items.map((item) => (
          <Card key={idOf(item) || textOf(item)}>
            <Text style={{ color: color.ink, fontWeight: '600' }}>{textOf(item) || item.snippet?.title || 'Item'}</Text>
            {item.metrics ? (
              <Text style={{ color: color.muted, marginTop: 4 }}>
                {Object.entries(item.metrics)
                  .filter(([, value]) => value !== null && value !== undefined)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(' · ')}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(studio.actions?.(item, capabilities) || []).map((action) => (
                <Button key={action.label} label={t(action.label)} tone="ghost" onPress={() => act(action.path, action.body)} />
              ))}
            </View>
            {studio.youtube && section === 'comments' ? (
              <>
                <Field label={t('inbox.reply')} value={commentReply} onChangeText={setCommentReply} />
                <Button
                  label={t('studio.replyComment')}
                  onPress={() => {
                    const commentId = item.id || item.commentId || idOf(item);
                    if (!commentId || !commentReply.trim()) {
                      setError(t('studio.needCommentReply'));
                      return;
                    }
                    desk
                      .post(`/api/v1/youtube/${accountId}/comments/${encodeURIComponent(commentId)}/reply`, { text: commentReply })
                      .catch((err: Error) => setError(err.message));
                  }}
                />
              </>
            ) : null}
          </Card>
        ))}
        {studio.reviews ? (
          <>
            <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Reviews</Text>
            {extra.length === 0 ? <Empty label={t('studio.noReviews')} /> : null}
            {extra.map((review) => (
              <Card key={idOf(review) || textOf(review)}>
                <Text>{textOf(review) || t('studio.review')}</Text>
                <Field label={t('inbox.reply')} value={reviewReply} onChangeText={setReviewReply} />
                <Button
                  label={t('studio.replyReview')}
                  onPress={() => act(`reviews/${encodeURIComponent(idOf(review))}/reply`, { text: reviewReply })}
                />
              </Card>
            ))}
          </>
        ) : null}
        {studio.boards ? (
          <>
            <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Boards</Text>
            {extra.map((board) => (
              <Card key={idOf(board) || textOf(board)}>
                <Text>{textOf(board)}</Text>
              </Card>
            ))}
          </>
        ) : null}
        {studio.templates ? (
          <>
            <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Approved templates</Text>
            {extra.length === 0 ? <Empty label={t('studio.noTemplate')} /> : null}
            {extra.map((item) => (
              <Pressable key={`${item.name}-${item.language}`} onPress={() => setTemplate(`${item.name}|${item.language}`)}>
                <Card>
                  <Text style={{ fontWeight: template.startsWith(item.name) ? '700' : '400', color: color.ink }}>{item.name} · {item.language}</Text>
                </Card>
              </Pressable>
            ))}
            <Field label={t('studio.phone')} value={templateTo} onChangeText={setTemplateTo} />
            <Button
              label={t('studio.sendTemplate')}
              onPress={() => {
                const [name, language] = template.split('|');
                if (!name || !templateTo) {
                  setError(t('studio.needTemplate'));
                  return;
                }
                act('templates/send', { to: templateTo, name, language });
              }}
            />
          </>
        ) : null}
      </ListBody>
    </Screen>
  );
}
