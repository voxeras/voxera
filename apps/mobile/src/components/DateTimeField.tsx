import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { color, t } from '../ui';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function formatLocal(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Next quarter hour, at least 15 minutes from now: a sensible default publish time. */
export function suggestedPublishTime(now = new Date()): Date {
  const next = new Date(now.getTime() + 15 * 60 * 1000);
  next.setMinutes(Math.ceil(next.getMinutes() / 15) * 15, 0, 0);
  return next;
}

/**
 * Native date + time picker in the device's time zone. Replaces typing ISO-8601 by hand.
 * iOS shows an inline picker; Android opens the system date dialog, then the time dialog.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate = new Date(),
}: {
  label: string;
  value: Date | null;
  onChange: (next: Date | null) => void;
  minimumDate?: Date;
}) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ?? suggestedPublishTime();

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value: current,
      mode: 'date',
      minimumDate,
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type !== 'set' || !date) return;
        const picked = new Date(current);
        picked.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
        DateTimePickerAndroid.open({
          value: picked,
          mode: 'time',
          onChange: (timeEvent: DateTimePickerEvent, time?: Date) => {
            if (timeEvent.type !== 'set' || !time) return;
            picked.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(picked);
          },
        });
      },
    });
  };

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 8 }}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `${label}: ${formatLocal(value)}. Change` : `${label}: not set. Pick a date and time`}
        onPress={() => (Platform.OS === 'android' ? openAndroid() : setIosOpen((open) => !open))}
        style={{ borderWidth: 1, borderColor: color.line, backgroundColor: color.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}
      >
        <Text style={{ color: value ? color.ink : color.muted, fontSize: 15 }}>
          {value ? formatLocal(value) : t('date.pick')}
        </Text>
        <Text style={{ color: color.muted, fontSize: 12, marginTop: 2 }}>{t('date.timeZone', { zone: timeZone })}</Text>
      </Pressable>
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={current}
          mode="datetime"
          display="inline"
          minimumDate={minimumDate}
          onChange={(_event: DateTimePickerEvent, date?: Date) => date && onChange(date)}
        />
      ) : null}
      {value ? (
        <Pressable accessibilityRole="button" onPress={() => onChange(null)} hitSlop={8}>
          <Text style={{ color: color.primary, fontWeight: '600', marginTop: 6 }}>{t('date.clear')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
