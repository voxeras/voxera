import React, { useCallback, useState } from 'react';
import { Pressable, Text, View, Alert } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { useSession } from '../session';
import { Button, Card, Empty, ErrorText, KpiCard, ListBody, Loading, Screen, color, t, SectionLabel } from '../ui';

interface NeedsGroup {
  title: string;
  screen: string;
  items: Array<{ id: string; label: string }>;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return t('morning');
  if (hour < 18) return t('afternoon');
  return t('evening');
}

export function HomeScreen({ onOpen }: { onOpen: (screen: string, extra?: { id?: string }) => void }) {
  const { user, workspace } = useSession();
  const [groups, setGroups] = useState<NeedsGroup[]>([]);
  const [counts, setCounts] = useState<Array<{ label: string; value: number; screen: string; danger?: boolean }>>([]);
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [paused, setPaused] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [content, publications, approvals, accounts, inbox] = await Promise.all([
        desk.get('/api/v1/content').then(rows).catch(() => []),
        desk.get('/api/v1/publications').then(rows).catch(() => []),
        desk.get('/api/v1/approvals/requests', { status: 'pending' }).then(rows).catch(() => []),
        desk.get('/api/v1/social/accounts').then(rows).catch(() => []),
        desk.get('/api/v1/inbox/conversations').then(rows).catch(() => null),
      ]);
      const now = new Date();
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const dayAgo = now.getTime() - 24 * 60 * 60 * 1000;
      const scheduledToday = publications.filter((item) => {
        if (item.status !== 'scheduled' || !item.scheduledAtUtc) return false;
        const when = new Date(item.scheduledAtUtc);
        return when >= now && when <= end;
      });
      const failed = publications.filter((item) => item.status === 'failed');
      const drafts = content.filter((item) => item.status === 'draft');
      const pending = approvals.filter((item) => item.status === 'pending' || !item.status);
      const overdue = inbox
        ? inbox
            .filter((item) => {
              if (item.status !== 'open' && item.status !== 'pending') return false;
              if (!item.dueAt) return false;
              const due = new Date(item.dueAt);
              return !Number.isNaN(due.getTime()) && due.getTime() < now.getTime();
            })
            .slice(0, 5)
            .map((item) => ({ id: idOf(item), label: item.customer?.name || textOf(item) || 'Inbox thread' }))
        : [];
      const waiting = pending
        .filter((item) => {
          const requested = new Date(item.requestedAt || '');
          return !Number.isNaN(requested.getTime()) && requested.getTime() <= dayAgo;
        })
        .slice(0, 5)
        .map((item) => ({
          id: idOf(item),
          label: item.contentItem?.title || item.contentSnapshot?.title || 'Approval',
        }));
      const failedItems = failed.slice(0, 5).map((item) => ({ id: idOf(item), label: textOf(item) || 'Failed post' }));
      const expired = accounts
        .filter((item) => item.status === 'expired')
        .slice(0, 5)
        .map((item) => ({ id: idOf(item), label: item.displayName || item.username || item.provider }));
      const nextGroups = [
        overdue.length ? { title: 'Overdue inbox', screen: 'inbox', items: overdue } : null,
        waiting.length ? { title: 'Approvals waiting', screen: 'approvals', items: waiting } : null,
        failedItems.length ? { title: 'Failed posts', screen: 'history', items: failedItems } : null,
        expired.length ? { title: 'Expired logins', screen: 'social', items: expired } : null,
      ].filter((group): group is NeedsGroup => Boolean(group));
      setGroups(nextGroups);
      setCounts([
        { label: 'Drafts', value: drafts.length, screen: 'content' },
        { label: 'In Review', value: pending.length, screen: 'approvals' },
        { label: 'Scheduled Today', value: scheduledToday.length, screen: 'queue' },
        { label: 'Publishing Errors', value: failed.length, screen: 'history', danger: failed.length > 0 },
        { label: 'Channels', value: accounts.length, screen: 'social' },
      ]);
      setUpcoming(
        publications
          .filter((item) => item.status === 'scheduled' || item.status === 'ready' || item.status === 'publishing')
          .sort((a, b) => new Date(a.scheduledAtUtc || 0).getTime() - new Date(b.scheduledAtUtc || 0).getTime())
          .slice(0, 5)
      );
      setPaused(publications.filter((item) => item.status === 'paused').length);
    } catch (err: any) {
      setError(err?.message || 'Home could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const confirmPause = () => {
    if (paused > 0) {
      pause();
      return;
    }
    Alert.alert(
      'Pause all scheduled posts?',
      "Nothing scheduled in this workspace will publish until you resume. Posts that are already sending may still go out.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Pause posts', style: 'destructive', onPress: pause },
      ]
    );
  };

  const pause = async () => {
    setBusy(true);
    setError(null);
    try {
      // Pause scheduled and ready posts. In-flight sends that already left the worker may still finish.
      if (paused > 0) {
        await desk.post<{ resumedCount: number }>('/api/v1/publications/resume-all');
        setPaused(0);
        await load();
      } else {
        const result = await desk.post<{ pausedCount: number }>('/api/v1/publications/emergency-pause');
        setPaused(result.pausedCount);
        await load();
      }
    } catch (err: any) {
      setError(err?.message || 'Publishing could not be changed.');
    } finally {
      setBusy(false);
    }
  };

  const name = user?.firstName || 'there';
  const place = [workspace?.workspaceName, workspace?.orgName].filter(Boolean).join(' · ');

  return (
    <Screen
      eyebrow={greeting()}
      title={name}
      subtitle={place}
      actions={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          <Pressable onPress={() => onOpen('compose')} style={{ backgroundColor: color.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
            <Text style={{ color: color.white, fontWeight: '600', fontSize: 13 }}>+ Create post</Text>
          </Pressable>
          <Pressable
            onPress={() => onOpen('social')}
            style={{ backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Text style={{ color: color.ink, fontWeight: '600', fontSize: 13 }}>Channels</Text>
          </Pressable>
          <Pressable
            onPress={() => onOpen('analytics')}
            style={{ backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Text style={{ color: color.ink, fontWeight: '600', fontSize: 13 }}>Analytics</Text>
          </Pressable>
        </View>
      }
    >
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        {groups.length > 0 ? (
          <Card>
            <Text style={{ fontSize: 14, fontWeight: '700', color: color.ink, marginBottom: 12 }}>Needs you</Text>
            {groups.map((group) => (
              <View key={group.title} style={{ marginBottom: 12 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: color.faint, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 }}>
                  {group.title}
                </Text>
                {group.items.map((item) => (
                  <Pressable key={item.id} onPress={() => onOpen(group.screen, { id: item.id })}>
                    <Text style={{ color: color.ink, fontSize: 14, marginBottom: 4 }} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </Card>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginBottom: 8 }}>
          {counts.map((count) => (
            <View key={count.label} style={{ width: '50%', padding: 5 }}>
              <KpiCard title={count.label} value={count.value} danger={count.danger} onPress={() => onOpen(count.screen)} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: color.ink }}>Upcoming Scheduled Posts</Text>
          <Pressable onPress={() => onOpen('calendar')}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 12 }}>Open Calendar →</Text>
          </Pressable>
        </View>
        {upcoming.length === 0 ? (
          <Card>
            <Empty label="No scheduled posts. Create a post to schedule content." />
            <Button label="+ Schedule a Post" onPress={() => onOpen('compose')} />
          </Card>
        ) : (
          upcoming.map((item) => (
            <Card key={idOf(item)}>
              <Text style={{ color: color.primaryText, fontWeight: '700', fontSize: 12 }}>{item.provider || item.status}</Text>
              <Text style={{ color: color.ink, marginTop: 6, fontWeight: '600' }} numberOfLines={2}>
                {textOf(item) || item.platformContent?.text || 'Scheduled post'}
              </Text>
              <Text style={{ color: color.muted, marginTop: 4, fontSize: 12 }}>
                {item.scheduledAtUtc ? new Date(item.scheduledAtUtc).toLocaleString() : item.status}
              </Text>
            </Card>
          ))
        )}
        <SectionLabel label="Emergency stop" />
        <Text style={{ color: color.muted, fontSize: 12, marginBottom: 8 }}>
          {paused > 0
            ? `${paused} ${paused === 1 ? 'post is' : 'posts are'} paused and won't publish until you resume.`
            : 'Stops every scheduled post in this workspace from publishing, for example after a mistake or a crisis.'}
        </Text>
        <Button
          label={paused > 0 ? `Resume ${paused} paused ${paused === 1 ? 'post' : 'posts'}` : 'Pause all scheduled posts'}
          tone={paused > 0 ? 'primary' : 'danger'}
          onPress={confirmPause}
          disabled={busy}
        />
      </ListBody>
    </Screen>
  );
}
