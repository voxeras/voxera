import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { apiClient } from '../services/api';

export const ComposeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [text, setText] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['linkedin', 'twitter']);
  const [loading, setLoading] = useState(false);

  const toggleChannel = (channel: string) => {
    setSelectedChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const handleAiAssist = () => {
    if (!text.trim()) {
      Alert.alert('AI Assistant', 'Please write a draft idea or keywords first.');
      return;
    }
    setText((prev) => `${prev}\n\n🚀 Join the conversation! #Innovation #SocialMedia #Growth`);
  };

  const handleSchedule = async () => {
    if (!text.trim() || selectedChannels.length === 0) {
      Alert.alert('Incomplete Post', 'Please write some text and select at least one channel.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.createContentItem({ text });
      Alert.alert('Success', 'Post drafted and staged for publication!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to stage post.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Fast Mobile Composer</Text>

      {/* Target Networks */}
      <Text style={styles.sectionLabel}>SELECT PUBLISHING CHANNELS</Text>
      <View style={styles.channelsRow}>
        {['linkedin', 'twitter', 'instagram', 'facebook', 'tiktok'].map((channel) => (
          <TouchableOpacity
            key={channel}
            style={[styles.channelChip, selectedChannels.includes(channel) && styles.channelChipActive]}
            onPress={() => toggleChannel(channel)}
          >
            <Text style={[styles.channelText, selectedChannels.includes(channel) && styles.channelTextActive]}>
              {channel.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Composer Input */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.textInput}
          multiline
          numberOfLines={6}
          placeholder="What's happening? Draft your post here..."
          placeholderTextColor="#94a3b8"
          value={text}
          onChangeText={setText}
        />

        {/* AI & Media Toolbar */}
        <View style={styles.toolbar}>
          <TouchableOpacity style={styles.toolbarButton} onPress={handleAiAssist}>
            <Text style={styles.toolbarText}>✨ AI Enhance</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.toolbarButton} onPress={() => Alert.alert('Media Library', 'Attaching native photos/videos.')}>
            <Text style={styles.toolbarText}>📷 Add Media</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Action Buttons */}
      <TouchableOpacity
        style={[styles.scheduleButton, loading && styles.disabledButton]}
        onPress={handleSchedule}
        disabled={loading}
      >
        <Text style={styles.scheduleButtonText}>{loading ? 'Staging...' : '🚀 Schedule Publication'}</Text>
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
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  channelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  channelChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  channelChipActive: {
    backgroundColor: '#eef2ff',
    borderColor: '#4f46e5',
  },
  channelText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  channelTextActive: {
    color: '#4f46e5',
  },
  inputContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 20,
  },
  textInput: {
    fontSize: 15,
    color: '#0f172a',
    minHeight: 120,
    textAlignVertical: 'top',
  },
  toolbar: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    marginTop: 10,
  },
  toolbarButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  toolbarText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  scheduleButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  scheduleButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
