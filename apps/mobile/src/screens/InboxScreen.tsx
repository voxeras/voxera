import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert } from 'react-native';

export const InboxScreen: React.FC = () => {
  const [replyText, setReplyText] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'msg-1',
      sender: '@alex_tech',
      platform: 'Twitter / X',
      text: 'Does Voxera support custom webhook listeners for enterprise audit streams?',
      time: '12m ago',
    },
    {
      id: 'msg-2',
      sender: 'Devin Vance',
      platform: 'LinkedIn DM',
      text: 'Hi team, would love to schedule a demo of your multi-brand social listening features.',
      time: '45m ago',
    },
  ]);

  const handleSendReply = (id: string) => {
    if (!replyText.trim()) return;
    Alert.alert('Reply Sent', 'Your response has been delivered.');
    setReplyText('');
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Community Inbox & DMs</Text>
      {messages.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.senderText}>{item.sender}</Text>
            <Text style={styles.platformText}>{item.platform} &bull; {item.time}</Text>
          </View>
          <Text style={styles.messageText}>{item.text}</Text>

          <View style={styles.replyBox}>
            <TextInput
              style={styles.replyInput}
              placeholder="Write a quick reply..."
              placeholderTextColor="#94a3b8"
              value={replyText}
              onChangeText={setReplyText}
            />
            <TouchableOpacity style={styles.sendButton} onPress={() => handleSendReply(item.id)}>
              <Text style={styles.sendButtonText}>Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  heading: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  senderText: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  platformText: { fontSize: 11, color: '#64748b' },
  messageText: { fontSize: 13, color: '#334155', marginBottom: 12 },
  replyBox: { flexDirection: 'row', gap: 8 },
  replyInput: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, color: '#0f172a' },
  sendButton: { backgroundColor: '#4f46e5', borderRadius: 8, paddingHorizontal: 14, justifyContent: 'center' },
  sendButtonText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
});
