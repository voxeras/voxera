import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { STUDIOS, StudioDef, YOUTUBE_SECTIONS } from '../studios';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, MenuRow, Screen, color } from '../ui';

export function StudioListScreen({ onOpen, onBack }: { onOpen: (provider: string) => void; onBack: () => void }) {
  return (
    <Screen title="Studios" subtitle="Manage each network in detail." onBack={onBack}>
      <ListBody>
        {STUDIOS.map((studio) => (
          <MenuRow key={studio.id} label={`${studio.label} Studio`} onPress={() => onOpen(studio.id)} />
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
      setError(err?.message || 'That action failed.');
    }
  };

  return (
    <Screen title={studio.label} subtitle={capabilities?.memberCount != null ? `${capabilities.memberCount} members` : undefined} onBack={onBack}>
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
        {accounts.length === 0 && !loading && !error ? <Empty label="Connect this network from Social channels." /> : null}
        {studio.youtube ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <Chip label="Videos" active={section === 'videos'} onPress={() => setSection('videos')} />
            {YOUTUBE_SECTIONS.map((item) => (
              <Chip key={item.id} label={item.label} active={section === item.id} onPress={() => setSection(item.id)} />
            ))}
          </View>
        ) : null}
        {section === 'captions' ? <Field label="Video id" value={videoId} onChangeText={setVideoId} placeholder="YouTube video id" /> : null}
        {items.length === 0 && !loading && accountId ? <Empty label="Nothing came back from this network." /> : null}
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
                <Button key={action.label} label={action.label} tone="ghost" onPress={() => act(action.path, action.body)} />
              ))}
            </View>
            {studio.youtube && section === 'comments' ? (
              <>
                <Field label="Reply" value={commentReply} onChangeText={setCommentReply} />
                <Button
                  label="Reply to comment"
                  onPress={() => {
                    const commentId = item.id || item.commentId || idOf(item);
                    if (!commentId || !commentReply.trim()) {
                      setError('Enter a reply for a comment the API returned.');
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
            {extra.length === 0 ? <Empty label="No reviews returned." /> : null}
            {extra.map((review) => (
              <Card key={idOf(review) || textOf(review)}>
                <Text>{textOf(review) || 'Review'}</Text>
                <Field label="Reply" value={reviewReply} onChangeText={setReviewReply} />
                <Button
                  label="Reply to review"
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
            {extra.length === 0 ? <Empty label="Meta has not returned an approved template." /> : null}
            {extra.map((item) => (
              <Pressable key={`${item.name}-${item.language}`} onPress={() => setTemplate(`${item.name}|${item.language}`)}>
                <Card>
                  <Text style={{ fontWeight: template.startsWith(item.name) ? '700' : '400', color: color.ink }}>{item.name} · {item.language}</Text>
                </Card>
              </Pressable>
            ))}
            <Field label="Phone number" value={templateTo} onChangeText={setTemplateTo} />
            <Button
              label="Send template"
              onPress={() => {
                const [name, language] = template.split('|');
                if (!name || !templateTo) {
                  setError('Pick a template Meta returned and enter the phone number.');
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
