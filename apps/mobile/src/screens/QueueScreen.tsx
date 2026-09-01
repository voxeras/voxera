import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

export const QueueScreen: React.FC = () => {
  const queue = [
    {
      id: 'q-1',
      provider: 'Twitter / X',
      scheduledAt: 'Today at 3:00 PM',
      text: 'Exploring multi-region cloud deployment topologies for mission-critical SaaS infrastructure. 🌐',
    },
    {
      id: 'q-2',
      provider: 'LinkedIn',
      scheduledAt: 'Tomorrow at 9:00 AM',
      text: 'How our engineering team scaled background worker queues to process 100k events/minute.',
    },
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Scheduled Queue</Text>
      {queue.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.providerBadge}>{item.provider}</Text>
            <Text style={styles.timeText}>{item.scheduledAt}</Text>
          </View>
          <Text style={styles.bodyText}>{item.text}</Text>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  heading: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  providerBadge: { fontSize: 11, fontWeight: '700', color: '#4f46e5', backgroundColor: '#eef2ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  timeText: { fontSize: 11, color: '#64748b' },
  bodyText: { fontSize: 13, color: '#334155', lineHeight: 18 },
});
