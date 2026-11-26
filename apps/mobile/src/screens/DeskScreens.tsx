import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { uploadLibraryAsset } from '../services/media';
import { useSession } from '../session';
import { Button, Card, Chip, Empty, ErrorText, Field, ListBody, Loading, Screen, color } from '../ui';

export function ContentListScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get('/api/v1/content')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen title="Content Library" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No content yet." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpen(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{textOf(item) || item.title || 'Item'}</Text>
              {item.status ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.status}</Text> : null}
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function ContentDetailScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const [item, setItem] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [publications, setPublications] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      desk.get(`/api/v1/content/${id}`),
      desk.get(`/api/v1/content/${id}/notes`).catch(() => []),
      desk.get('/api/v1/publications', { contentItemId: id }).catch(() => []),
    ])
      .then(([content, noteRows, pubs]) => {
        setItem(content);
        setNotes(rows(noteRows));
        setPublications(rows(pubs));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const noteText = item?.notes;
  const returnedNotes = notes.length
    ? notes
    : typeof noteText === 'string' && noteText
      ? [{ text: noteText }]
      : Array.isArray(item?.notes)
        ? item.notes
        : [];

  return (
    <Screen title={textOf(item) || item?.title || 'Content'} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {item?.status ? <Text style={{ color: color.muted, marginBottom: 8 }}>{item.status}</Text> : null}
        {item?.metadata?.text || item?.content?.text ? (
          <Card>
            <Text style={{ color: color.ink }}>{item.metadata?.text || item.content?.text}</Text>
          </Card>
        ) : null}
        <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Notes</Text>
        {returnedNotes.length === 0 ? <Empty label="No notes yet." /> : null}
        {returnedNotes.map((note: any, index: number) => (
          <Card key={idOf(note) || index}>
            <Text style={{ color: color.ink }}>{note.text || note.body || textOf(note)}</Text>
          </Card>
        ))}
        <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Publications</Text>
        {publications.length === 0 ? <Empty label="No publications on this item." /> : null}
        {publications.map((pub) => (
          <Card key={idOf(pub)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{pub.provider || pub.status}</Text>
            <Text style={{ color: color.muted, marginTop: 4 }}>{pub.status}</Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function PlannerScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [status, setStatus] = useState<'draft' | 'scheduled'>('draft');
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = rows(await desk.get('/api/v1/content', { status }));
      setItems(data.filter((item) => !item.status || item.status === status));
    } catch (err: any) {
      setError(err?.message || 'Planner could not load.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen title="Planner" subtitle="Drafts and scheduled posts." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="Draft" active={status === 'draft'} onPress={() => setStatus('draft')} />
          <Chip label="Scheduled" active={status === 'scheduled'} onPress={() => setStatus('scheduled')} />
        </View>
        {items.length === 0 && !loading && !error ? <Empty label="Nothing in this filter." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpen(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{textOf(item) || item.title || 'Item'}</Text>
              <Text style={{ color: color.muted, marginTop: 4 }}>{item.status}</Text>
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function MediaScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    desk
      .get('/api/v1/media')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async () => {
    setError(null);
    try {
      await uploadLibraryAsset();
      await load();
    } catch (err: any) {
      setError(err?.message || 'The file wasn\'t uploaded. Please try again.');
    }
  };

  return (
    <Screen title="Media Library" subtitle="Photos and videos for your posts." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Button label="Upload from library" onPress={upload} />
        {items.length === 0 && !loading && !error ? <Empty label="No media yet." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpen(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.originalFilename || item.filename || item.mimeType || 'Asset'}</Text>
              {item.metadata?.altText ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.metadata.altText}</Text> : null}
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function MediaDetailScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const [item, setItem] = useState<any>(null);
  const [altText, setAltText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get(`/api/v1/media/${id}`)
      .then((data) => {
        setItem(data);
        setAltText(data?.metadata?.altText || data?.altText || '');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const save = async () => {
    setError(null);
    try {
      const updated = await desk.patch<any>(`/api/v1/media/${id}`, { altText });
      setItem(updated);
    } catch (err: any) {
      setError(err?.message || 'Alt text was not saved.');
    }
  };

  const fields = item
    ? Object.entries(item).filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    : [];

  return (
    <Screen title="Media" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {fields.map(([key, value]) => (
          <Card key={key}>
            <Text style={{ color: color.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>{key}</Text>
            <Text style={{ color: color.ink, marginTop: 4 }}>{String(value)}</Text>
          </Card>
        ))}
        <Field label="Alt text" value={altText} onChangeText={setAltText} />
        <Button label="Save alt text" onPress={save} />
      </ListBody>
    </Screen>
  );
}

export function ListeningScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get('/api/v1/listening/streams')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen title="Streams & Listening" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No listening streams yet." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpen(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item) || 'Stream'}</Text>
              {item.query ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.query}</Text> : null}
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function ListeningFeedScreen({ streamId, onBack }: { streamId: string; onBack: () => void }) {
  const [feed, setFeed] = useState<any[]>([]);
  const [mentions, setMentions] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      desk.get('/api/v1/listening/feed', { streamId }).catch(() => []),
      desk.get('/api/v1/listening/mentions', { streamId }).catch(() => []),
    ])
      .then(([feedRows, mentionRows]) => {
        setFeed(rows(feedRows));
        setMentions(rows(mentionRows));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [streamId]);

  return (
    <Screen title="Listening feed" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Feed</Text>
        {feed.length === 0 && !loading && !error ? <Empty label="No mentions yet." /> : null}
        {feed.map((item) => (
          <Card key={idOf(item) || textOf(item)}>
            <Text style={{ color: color.ink }}>{textOf(item) || item.snippet || 'Mention'}</Text>
          </Card>
        ))}
        <Text style={{ fontWeight: '700', color: color.ink, marginVertical: 8 }}>Mentions</Text>
        {mentions.length === 0 ? <Empty label="No mentions yet." /> : null}
        {mentions.map((item) => (
          <Card key={idOf(item) || textOf(item)}>
            <Text style={{ color: color.ink }}>{textOf(item) || item.snippet || 'Mention'}</Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function ReportsScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get('/api/v1/reports')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen title="Reports" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No reports yet." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => onOpen(idOf(item))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item) || 'Report'}</Text>
              {item.status ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.status}</Text> : null}
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function ReportDetailScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const [item, setItem] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    desk
      .get(`/api/v1/reports/${id}`)
      .then(setItem)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const fields = item
    ? Object.entries(item).filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    : [];

  return (
    <Screen title={item?.name || 'Report'} onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {fields.length === 0 && !loading && !error ? <Empty label="This report has no data yet." /> : null}
        {fields.map(([key, value]) => (
          <Card key={key}>
            <Text style={{ color: color.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>{key}</Text>
            <Text style={{ color: color.ink, marginTop: 4 }}>{String(value)}</Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function AutomationsScreen({ onBack, automationId }: { onBack: () => void; automationId?: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (automationId) {
        const [record, runs] = await Promise.all([
          desk.get(`/api/v1/automations/${automationId}`),
          desk.get(`/api/v1/automations/${automationId}/runs`).catch(() => []),
        ]);
        setDetail({ ...record, runs: rows(runs) });
        setItems([]);
      } else {
        setItems(rows(await desk.get('/api/v1/automations')));
        setDetail(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Automations could not load.');
    } finally {
      setLoading(false);
    }
  }, [automationId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (item: any) => {
    setError(null);
    try {
      await desk.patch(`/api/v1/automations/${idOf(item)}`, { enabled: !item.enabled });
      await load();
    } catch (err: any) {
      setError(err?.message || 'That automation could not be updated.');
    }
  };

  if (detail) {
    return (
      <Screen title={detail.name || 'Automation'} onBack={automationId ? onBack : () => setDetail(null)}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        <ListBody>
          {detail.enabled !== undefined ? <Text style={{ color: color.muted }}>{detail.enabled ? 'Enabled' : 'Disabled'}</Text> : null}
          <Button label={detail.enabled ? 'Disable' : 'Enable'} onPress={() => toggle(detail)} />
          {(detail.runs || []).map((run: any) => (
            <Card key={idOf(run)}>
              <Text style={{ color: color.ink }}>{run.status || textOf(run) || 'Run'}</Text>
            </Card>
          ))}
        </ListBody>
      </Screen>
    );
  }

  return (
    <Screen title="Automations" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No automations yet." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item)} onPress={() => setDetail(item)}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item) || 'Automation'}</Text>
              {item.enabled !== undefined ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.enabled ? 'Enabled' : 'Disabled'}</Text> : null}
              <Button label={item.enabled ? 'Disable' : 'Enable'} tone="ghost" onPress={() => toggle(item)} />
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function AdsScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(rows(await desk.get('/api/v1/ads/campaigns')));
    } catch (err: any) {
      setError(err?.message || 'Ads could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const enable = async (item: any) => {
    setError(null);
    try {
      await desk.post(`/api/v1/ads/campaigns/${idOf(item)}/enable`, {});
      await load();
    } catch (err: any) {
      setError(err?.message || 'That campaign could not be enabled.');
    }
  };

  const pause = async (item: any) => {
    setError(null);
    try {
      await desk.post(`/api/v1/ads/campaigns/${idOf(item)}/pause`, {});
      await load();
    } catch (err: any) {
      setError(err?.message || 'That campaign stayed on.');
    }
  };

  return (
    <Screen title="Ads" subtitle="Turn campaigns on or off. Changes can take a few minutes to apply on the network." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No ad campaigns yet." /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item) || 'Campaign'}</Text>
            {item.status ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.status}</Text> : null}
            {item.status === 'on' ? (
              <Button label="Turn off" tone="ghost" onPress={() => pause(item)} />
            ) : (
              <Button label="Turn on" tone="ghost" onPress={() => enable(item)} />
            )}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function SearchScreen({
  onBack,
  onOpen,
}: {
  onBack: () => void;
  onOpen: (name: string, extra?: { id?: string }) => void;
}) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      setItems(rows(await desk.get('/api/v1/search', { q: q.trim() })));
    } catch (err: any) {
      setError(err?.message || 'Search failed.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const open = (item: any) => {
    const type = String(item.type || item.category || item.resourceType || '').toLowerCase();
    const id = idOf(item) || item.resourceId;
    if (type.includes('inbox') || type.includes('conversation')) onOpen('inbox', { id });
    else if (type.includes('approval')) onOpen('approvals', { id });
    else if (type.includes('content')) onOpen('content', { id });
    else if (type.includes('media')) onOpen('media', { id });
    else if (type.includes('report')) onOpen('reports', { id });
    else if (type.includes('automation')) onOpen('automations', { id });
    else if (type.includes('social') || type.includes('account')) onOpen('social', { id });
    else if (type.includes('history') || type.includes('failed')) onOpen('history', { id });
    else if (type.includes('listen') || type.includes('stream')) onOpen('listening', { id });
    else if (type.includes('publication') || type.includes('queue')) onOpen('queue');
  };

  return (
    <Screen title="Search" onBack={onBack}>
      <ErrorText message={error} />
      <ListBody>
        <Field label="Query" value={q} onChangeText={setQ} placeholder="Find a post, thread, or report" />
        <Button label="Search" onPress={run} disabled={loading} />
        {loading ? <Loading /> : null}
        {items.length === 0 && !loading && !error ? <Empty label="No results." /> : null}
        {items.map((item) => (
          <Pressable key={idOf(item) || textOf(item)} onPress={() => open(item)}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.title || textOf(item) || 'Result'}</Text>
              {item.type || item.category ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.type || item.category}</Text> : null}
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(rows(await desk.get('/api/v1/notifications')));
    } catch (err: any) {
      setError(err?.message || 'Notifications could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const read = async (item: any) => {
    setError(null);
    try {
      await desk.patch(`/api/v1/notifications/${idOf(item)}/read`, {});
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not mark that notification read.');
    }
  };

  return (
    <Screen title="Notifications" onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Button label="Mark all read" tone="ghost" onPress={() => desk.post('/api/v1/notifications/read-all', {}).then(load)} />
        {items.length === 0 && !loading && !error ? <Empty label="No notifications." /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.title || textOf(item) || 'Notification'}</Text>
            {item.body || item.message ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.body || item.message}</Text> : null}
            {!item.readAt && !item.read ? <Button label="Mark read" tone="ghost" onPress={() => read(item)} /> : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function TeamScreen({ onBack }: { onBack: () => void }) {
  const { workspace } = useSession();
  const [members, setMembers] = useState<any[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!workspace?.orgId) return;
    setLoading(true);
    setError(null);
    try {
      setMembers(rows(await desk.get(`/api/v1/organizations/${workspace.orgId}/members`)));
    } catch (err: any) {
      setError(err?.message || 'Team could not load.');
    } finally {
      setLoading(false);
    }
  }, [workspace?.orgId]);

  useEffect(() => {
    load();
  }, [load]);

  const invite = async () => {
    if (!email.trim() || !workspace?.orgId) return;
    setError(null);
    setNotice(null);
    try {
      await desk.post(`/api/v1/organizations/${workspace.orgId}/invitations`, { email: email.trim(), orgRole: 'member' });
      setEmail('');
      setNotice('Invitation sent.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'The invitation wasn\'t sent. Please try again.');
    }
  };

  return (
    <Screen title="Team & Roles" onBack={onBack}>
      <ErrorText message={error} />
      {notice ? <Text style={{ color: color.success, paddingHorizontal: 20, marginBottom: 8 }}>{notice}</Text> : null}
      {loading ? <Loading /> : null}
      <ListBody>
        <Field label="Invite email" value={email} onChangeText={setEmail} placeholder="teammate@company.com" />
        <Button label="Send invite" onPress={invite} />
        {members.length === 0 && !loading && !error ? <Empty label="No teammates yet." /> : null}
        {members.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.email || item.user?.email || textOf(item)}</Text>
            {item.orgRole || item.role ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.orgRole || item.role}</Text> : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function OrganizationsScreen({ onBack }: { onBack: () => void }) {
  const { choices, refreshChoices, chooseWorkspace, workspace } = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshChoices().catch((err: Error) => setError(err.message));
  }, [refreshChoices]);

  const orgs = Array.from(new Map(choices.map((choice) => [choice.orgId, choice])).values());

  return (
    <Screen title="Organizations" onBack={onBack}>
      <ErrorText message={error} />
      <ListBody>
        {orgs.length === 0 ? <Empty label="No organizations yet." /> : null}
        {orgs.map((org) => (
          <Card key={org.orgId}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{org.orgName}</Text>
            {choices
              .filter((choice) => choice.orgId === org.orgId)
              .map((choice) => (
                <Button
                  key={choice.workspaceId}
                  label={workspace?.workspaceId === choice.workspaceId ? `${choice.workspaceName} · current` : `Open ${choice.workspaceName}`}
                  tone="ghost"
                  onPress={() => chooseWorkspace(choice)}
                />
              ))}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function CompetitorsScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      desk.get('/api/v1/analytics/competitors').catch(() => []),
      desk.get('/api/v1/analytics/benchmarks').catch(() => null),
    ])
      .then(([list, benchmarks]) => {
        const rowsFromBench = rows((benchmarks as any)?.competitors);
        setItems(rowsFromBench.length ? rowsFromBench : rows(list));
        const missing = rowsFromBench.find((item) => item.note);
        setNote(missing?.note || null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen title="Competitors" subtitle="Follower counts appear when the network shares them." onBack={onBack}>
      <ErrorText message={error} />
      {note ? <Text style={{ color: color.muted, paddingHorizontal: 20, marginBottom: 8 }}>{note}</Text> : null}
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No competitors are tracked yet." /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item)}</Text>
            <Text style={{ color: color.muted, marginTop: 4 }}>{item.provider}</Text>
            {item.subscribers != null ? (
              <Text style={{ color: color.ink, marginTop: 8 }}>Subscribers {item.subscribers}</Text>
            ) : null}
            {item.note ? <Text style={{ color: color.muted, marginTop: 8 }}>{item.note}</Text> : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function ContactsScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [stage, setStage] = useState('open');
  const [company, setCompany] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    desk
      .get('/api/v1/inbox/contacts')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!selected) return;
    setError(null);
    try {
      await desk.patch(`/api/v1/inbox/contacts/${idOf(selected)}`, {
        stage,
        company: company.trim() || null,
        tags: tags
          .split(',')
          .map((tag: string) => tag.trim())
          .filter(Boolean),
        notes: notes.trim() ? notes.split('\n').map((line: string) => line.trim()).filter(Boolean) : [],
      });
      setSelected(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Your notes weren\'t saved. Please try again.');
    }
  };

  if (selected) {
    return (
      <Screen title={selected.name || 'Contact'} onBack={() => setSelected(null)}>
        <ErrorText message={error} />
        <ListBody>
          <Text style={{ color: color.muted }}>@{selected.handle}</Text>
          <Field label="Stage" value={stage} onChangeText={setStage} placeholder="open / pending / waiting / resolved" />
          <Field label="Company" value={company} onChangeText={setCompany} />
          <Field label="Tags" value={tags} onChangeText={setTags} placeholder="vip, press" />
          <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
          <Button label="Save" onPress={save} />
        </ListBody>
      </Screen>
    );
  }

  return (
    <Screen title="Contacts" subtitle="People who have messaged or commented." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {items.length === 0 && !loading && !error ? <Empty label="No contacts yet." /> : null}
        {items.map((item) => (
          <Pressable
            key={idOf(item)}
            onPress={() => {
              setSelected(item);
              setTags((item.tags || []).join(', '));
              setNotes((item.notes || []).join('\n'));
              setStage(item.stage || 'open');
              setCompany(item.company || '');
            }}
          >
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{item.name || textOf(item)}</Text>
              <Text style={{ color: color.muted, marginTop: 4 }}>@{item.handle}</Text>
              <Text style={{ color: color.muted, marginTop: 8 }}>
                {item.stage || 'open'} · {item.openCount || 0} open
              </Text>
            </Card>
          </Pressable>
        ))}
      </ListBody>
    </Screen>
  );
}

export function AdvocacyScreen({ onBack }: { onBack: () => void }) {
  const [packs, setPacks] = useState<any[]>([]);
  const [board, setBoard] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      desk.get('/api/v1/advocacy/packs').catch(() => []),
      desk.get('/api/v1/advocacy/leaderboard').catch(() => []),
    ])
      .then(([packData, boardData]) => {
        setPacks(rows(packData));
        setBoard(rows(boardData));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen title="Advocacy" subtitle="Approved posts your team can share, and how far they spread." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>Packs</Text>
        {packs.length === 0 && !loading && !error ? <Empty label="No advocacy packs yet." /> : null}
        {packs.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.title || textOf(item)}</Text>
            {item.body ? <Text style={{ color: color.muted, marginTop: 4 }}>{item.body}</Text> : null}
          </Card>
        ))}
        <Text style={{ fontWeight: '700', color: color.ink, marginTop: 16, marginBottom: 8 }}>Leaderboard</Text>
        {board.length === 0 && !loading && !error ? <Empty label="No shares yet." /> : null}
        {board.map((item) => (
          <Card key={idOf(item) || item.accountId || item.handle}>
            <Text style={{ fontWeight: '700', color: color.ink }}>
              {item.name || item.handle || item.accountId || 'Advocate'}
            </Text>
            <Text style={{ color: color.muted, marginTop: 4 }}>{item.shares || item.count || 0} shares</Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function IdeasScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    desk
      .get('/api/v1/ideas')
      .then((data) => setItems(rows(data)))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async () => {
    if (!prompt.trim()) {
      setError('Write a prompt first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await desk.post('/api/v1/ideas/generate', { prompt: prompt.trim() });
      setPrompt('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'That idea was not saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Ideas" subtitle="Unused drafts and fresh AI ideas, saved to your library." onBack={onBack}>
      <ErrorText message={error} />
      <ListBody>
        <Field label="Prompt" value={prompt} onChangeText={setPrompt} multiline placeholder="Product launch angles" />
        <Button label={busy ? 'Generating…' : 'Generate idea'} onPress={generate} />
        {loading ? <Loading /> : null}
        {items.length === 0 && !loading && !error ? <Empty label="No unused drafts yet." /> : null}
        {items.map((item) => (
          <Card key={idOf(item)}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{item.title || textOf(item)}</Text>
            {item.notes || item.body || item.metadata?.text ? (
              <Text style={{ color: color.muted, marginTop: 4 }}>
                {item.notes || item.body || item.metadata?.text}
              </Text>
            ) : null}
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}

export function BioLinksScreen({ onBack }: { onBack: () => void }) {
  const { workspace } = useSession();
  const [bioText, setBioText] = useState('');
  const [bioAvatarUrl, setBioAvatarUrl] = useState('');
  const [links, setLinks] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!workspace?.workspaceId) return;
    desk
      .get(`/api/v1/workspaces/${workspace.workspaceId}`)
      .then(async (data: any) => {
        const settings = data?.settings || {};
        setBioText(settings.bioText || '');
        setBioAvatarUrl(settings.bioAvatarUrl || '');
        const bioLinks = Array.isArray(settings.bioLinks) ? settings.bioLinks : [];
        setLinks(bioLinks);
        const codes = bioLinks.map((link: any) => link.code).filter(Boolean).join(',');
        if (!codes) return;
        const countRows = rows(await desk.get('/api/v1/links', { codes }));
        const next: Record<string, number> = {};
        for (const row of countRows) next[row.code] = row.clicks || 0;
        setCounts(next);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [workspace?.workspaceId]);

  const save = async () => {
    if (!workspace?.workspaceId) return;
    setBusy(true);
    setError(null);
    try {
      await desk.patch(`/api/v1/workspaces/${workspace.workspaceId}`, {
        settings: { bioText, bioAvatarUrl, bioLinks: links },
      });
    } catch (err: any) {
      setError(err?.message || 'Your bio settings weren\'t saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Bio links" subtitle="Your link-in-bio page and how many clicks each link gets." onBack={onBack}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <Field label="Avatar URL" value={bioAvatarUrl} onChangeText={setBioAvatarUrl} />
        <Field label="Bio" value={bioText} onChangeText={setBioText} multiline />
        <Button label={busy ? 'Saving…' : 'Save bio'} onPress={save} />
        {links.length === 0 && !loading && !error ? <Empty label="No bio links yet. Add them on the web app." /> : null}
        {links.map((link) => (
          <Card key={link.code || link.title}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{link.title}</Text>
            <Text style={{ color: color.muted, marginTop: 4 }}>
              {counts[link.code] || 0} clicks · {link.code}
            </Text>
          </Card>
        ))}
      </ListBody>
    </Screen>
  );
}
