import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { desk, idOf, rows, textOf } from '../services/desk';
import { Button, Card, Empty, ErrorText, ListBody, Loading, Screen, color, getLocale, t } from '../ui';

/** Sun..Sat initials in the user's language (Jan 1 2023 was a Sunday). */
function weekdayInitials() {
  try {
    const f = new Intl.DateTimeFormat(getLocale(), { weekday: 'narrow' });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(2023, 0, 1 + i)));
  } catch {
    return ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  }
}
import { DateTimeField } from '../components/DateTimeField';

function monthRange(cursor: Date) {
  const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
  return { from: start.toISOString(), to: end.toISOString(), label: start.toLocaleString(getLocale(), { month: 'long', year: 'numeric' }) };
}

function dayKey(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function CalendarScreen() {
  const [cursor, setCursor] = useState(() => new Date());
  const [items, setItems] = useState<any[]>([]);
  const [selectedDay, setSelectedDay] = useState('');
  const [rescheduleId, setRescheduleId] = useState('');
  const [when, setWhen] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const range = monthRange(cursor);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await desk.get('/api/v1/publishing/calendar', { from: range.from, to: range.to });
      setItems(rows(data));
    } catch (err: any) {
      setError(err?.message || t('calendar.loadFailed'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  React.useEffect(() => {
    load();
  }, [load]);

  const byDay = useMemo(() => {
    const map: Record<string, any[]> = {};
    items.forEach((item) => {
      const publication = item.publication || item;
      const key = dayKey(publication.scheduledAtUtc || publication.scheduledAt || item.date || '');
      if (!key) return;
      map[key] = map[key] || [];
      map[key].push(publication);
    });
    return map;
  }, [items]);

  const cells = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const pad = start.getDay();
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    return Array.from({ length: pad + days }, (_, index) => {
      if (index < pad) return null;
      return new Date(cursor.getFullYear(), cursor.getMonth(), index - pad + 1);
    });
  }, [cursor]);

  const selected = selectedDay ? byDay[selectedDay] || [] : [];

  const reschedule = async () => {
    if (!rescheduleId || !when) {
      setError(t('calendar.pickPostTime'));
      return;
    }
    if (when.getTime() <= Date.now()) {
      setError(t('calendar.future'));
      return;
    }
    setError(null);
    try {
      await desk.post(`/api/v1/publications/${rescheduleId}/reschedule`, { scheduledAt: when.toISOString() });
      setRescheduleId('');
      setWhen(null);
      await load();
    } catch (err: any) {
      setError(err?.message || t('calendar.rescheduleFailed'));
    }
  };

  return (
    <Screen title={t('tabs.calendar')} subtitle={range.label}>
      <ErrorText message={error} />
      {loading ? <Loading /> : null}
      <ListBody>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label={t('calendar.previous')} tone="ghost" onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t('calendar.next')} tone="ghost" onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 }}>
          {weekdayInitials().map((label, index) => (
            <Text key={`${label}-${index}`} style={{ width: '14.28%', textAlign: 'center', color: color.faint, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>
              {label}
            </Text>
          ))}
          {cells.map((day, index) => {
            if (!day) return <View key={`pad-${index}`} style={{ width: '14.28%', height: 44 }} />;
            const key = dayKey(day);
            const count = byDay[key]?.length || 0;
            const active = selectedDay === key;
            const isToday = key === dayKey(new Date());
            return (
              <Pressable
                key={key}
                onPress={() => setSelectedDay(key)}
                accessibilityRole="button"
                accessibilityLabel={[day.toLocaleDateString(getLocale()), isToday ? t('calendar.today') : '', count ? t('calendar.postsCount', { count }) : ''].filter(Boolean).join(', ')}
                style={{
                  width: '14.28%',
                  height: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 8,
                  backgroundColor: active ? color.primarySoft : 'transparent',
                  borderWidth: isToday ? 1.5 : 0,
                  borderColor: color.primary,
                }}
              >
                <Text style={{ color: isToday ? color.primary : color.ink, fontWeight: isToday ? '800' : '600' }}>{day.getDate()}</Text>
                {count > 0 ? <Text style={{ color: color.primary, fontSize: 10 }}>{count}</Text> : null}
              </Pressable>
            );
          })}
        </View>
        {selected.length === 0 && selectedDay ? <Empty label={t('calendar.noPosts')} /> : null}
        {selected.map((publication) => (
          <Pressable key={idOf(publication)} onPress={() => setRescheduleId(idOf(publication))}>
            <Card>
              <Text style={{ fontWeight: '700', color: color.primaryText }}>{publication.provider || publication.status}</Text>
              <Text style={{ color: color.ink, marginTop: 6, fontWeight: '600' }}>{textOf(publication) || t('calendar.post')}</Text>
              <Text style={{ color: color.muted, marginTop: 4, fontSize: 12 }}>
                {publication.scheduledAtUtc ? new Date(publication.scheduledAtUtc).toLocaleString() : publication.status}
              </Text>
            </Card>
          </Pressable>
        ))}
        {rescheduleId ? (
          <>
            <DateTimeField label={t('calendar.newTime')} value={when} onChange={setWhen} />
            <Button label={t('calendar.reschedule')} onPress={reschedule} />
          </>
        ) : null}
      </ListBody>
    </Screen>
  );
}
