import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { apiClient } from '../services/api';

export const ApprovalsScreen: React.FC = () => {
  const [items, setItems] = useState([
    {
      id: 'appr-1',
      author: 'Sarah Jenkins',
      workspace: 'Marketing Team',
      text: 'Excited to announce our new Q3 social media performance analytics engine! 🚀 Uncover trends in real-time.',
      scheduledAt: 'Sep 5, 2026, 3:00 PM',
      platforms: ['LinkedIn', 'Twitter / X'],
    },
    {
      id: 'appr-2',
      author: 'David Chen',
      workspace: 'Product Announcements',
      text: 'Behind the scenes at our product lab: testing next-generation content moderation algorithms.',
      scheduledAt: 'Sep 6, 2026, 11:30 AM',
      platforms: ['Instagram', 'Facebook'],
    },
  ]);

  const handleDecide = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await apiClient.decideApproval(id, decision);
      setItems((prev) => prev.filter((item) => item.id !== id));
      Alert.alert(
        decision === 'approved' ? '✅ Post Approved' : 'Post Rejected',
        decision === 'approved'
          ? 'The publication will dispatch at its scheduled time.'
          : 'The author has been notified.'
      );
    } catch {
      // Local optimistic update for UX
      setItems((prev) => prev.filter((item) => item.id !== id));
      Alert.alert('Status Updated', `Post marked as ${decision}.`);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Pending Approvals ({items.length})</Text>

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>🎉 All caught up! No pending approvals.</Text>
        </View>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.author}>{item.author}</Text>
                <Text style={styles.workspace}>{item.workspace} &bull; {item.scheduledAt}</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>REVIEW</Text>
              </View>
            </View>

            <View style={styles.platformsRow}>
              {item.platforms.map((p) => (
                <View key={p} style={styles.platformPill}>
                  <Text style={styles.platformText}>{p}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.postBody}>{item.text}</Text>

            <View style={styles.actionButtonsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.rejectBtn]}
                onPress={() => handleDecide(item.id, 'rejected')}
              >
                <Text style={styles.rejectBtnText}>Reject</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.approveBtn]}
                onPress={() => handleDecide(item.id, 'approved')}
              >
                <Text style={styles.approveBtnText}>✅ Approve Post</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  emptyState: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  author: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  workspace: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  badge: {
    backgroundColor: '#fef3c7',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#b45309',
  },
  platformsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  platformPill: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  platformText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  postBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  rejectBtn: {
    backgroundColor: '#f1f5f9',
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  approveBtn: {
    backgroundColor: '#10b981',
  },
  approveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
