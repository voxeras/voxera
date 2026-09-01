import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { apiClient } from '../services/api';

export const HomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [killSwitchActive, setKillSwitchActive] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleToggleKillSwitch = () => {
    if (!killSwitchActive) {
      Alert.alert(
        '🚨 Trigger Emergency Kill-Switch?',
        'This will immediately pause all scheduled posts across all brand accounts and workspaces.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Pause All Posts',
            style: 'destructive',
            onPress: async () => {
              setLoading(true);
              try {
                await apiClient.emergencyPauseAll();
                setKillSwitchActive(true);
                Alert.alert('Publishing Paused', 'All scheduled publications have been halted.');
              } catch {
                Alert.alert('Error', 'Failed to activate kill switch.');
              } finally {
                setLoading(false);
              }
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Resume Publishing?',
        'This will restore all paused publications back to their scheduled queues.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Resume All',
            onPress: async () => {
              setLoading(true);
              try {
                await apiClient.resumeAll();
                setKillSwitchActive(false);
                Alert.alert('Publishing Resumed', 'Queue is now active.');
              } catch {
                Alert.alert('Error', 'Failed to resume publishing.');
              } finally {
                setLoading(false);
              }
            },
          },
        ]
      );
    }
  };

  return (
    <ScrollView style={styles.container}>
      {/* Emergency Kill-Switch Banner */}
      <View style={[styles.killSwitchCard, killSwitchActive ? styles.killSwitchActive : styles.killSwitchInactive]}>
        <View style={styles.killSwitchHeader}>
          <Text style={styles.killSwitchTitle}>
            {killSwitchActive ? '🚨 KILL-SWITCH ACTIVE' : '🛡️ Emergency Protection'}
          </Text>
          <Text style={styles.killSwitchSubtitle}>
            {killSwitchActive
              ? 'All outbound social publishing is currently halted.'
              : 'One tap to freeze all scheduled posts across all channels.'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.killSwitchButton, killSwitchActive ? styles.resumeButton : styles.pauseButton]}
          onPress={handleToggleKillSwitch}
          disabled={loading}
        >
          <Text style={styles.killSwitchButtonText}>
            {killSwitchActive ? '▶️ Resume All Publishing' : '🚨 Pause All Scheduled Posts'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quick Metrics Grid */}
      <View style={styles.metricsGrid}>
        <TouchableOpacity style={styles.metricCard} onPress={() => navigation.navigate('Queue')}>
          <Text style={styles.metricLabel}>SCHEDULED</Text>
          <Text style={styles.metricValue}>14</Text>
          <Text style={styles.metricHint}>Next: Today 3:00 PM</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.metricCard} onPress={() => navigation.navigate('Approvals')}>
          <Text style={styles.metricLabel}>PENDING APPROVAL</Text>
          <Text style={[styles.metricValue, { color: '#f59e0b' }]}>3</Text>
          <Text style={styles.metricHint}>Requires review</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.metricCard} onPress={() => navigation.navigate('Inbox')}>
          <Text style={styles.metricLabel}>COMMUNITY INBOX</Text>
          <Text style={[styles.metricValue, { color: '#6366f1' }]}>28</Text>
          <Text style={styles.metricHint}>6 Unread DMs</Text>
        </TouchableOpacity>
      </View>

      {/* Fast Action Composer Button */}
      <TouchableOpacity
        style={styles.composeFloatingButton}
        onPress={() => navigation.navigate('Compose')}
      >
        <Text style={styles.composeFloatingText}>✍️ Fast Mobile Composer</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  killSwitchCard: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
  },
  killSwitchInactive: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  killSwitchActive: {
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#ef4444',
  },
  killSwitchHeader: {
    marginBottom: 14,
  },
  killSwitchTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  killSwitchSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
  },
  killSwitchButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  pauseButton: {
    backgroundColor: '#ef4444',
  },
  resumeButton: {
    backgroundColor: '#10b981',
  },
  killSwitchButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 4,
  },
  metricHint: {
    fontSize: 11,
    color: '#94a3b8',
  },
  composeFloatingButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  composeFloatingText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
