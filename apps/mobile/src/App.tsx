import React, { useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { HomeScreen } from './screens/HomeScreen';
import { QueueScreen } from './screens/QueueScreen';
import { ComposeScreen } from './screens/ComposeScreen';
import { ApprovalsScreen } from './screens/ApprovalsScreen';
import { InboxScreen } from './screens/InboxScreen';
import { LoginScreen } from './screens/LoginScreen';

export const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [activeTab, setActiveTab] = useState<'Home' | 'Queue' | 'Compose' | 'Approvals' | 'Inbox'>('Home');

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoginScreen onLoginSuccess={() => setIsAuthenticated(true)} />
      </SafeAreaView>
    );
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Home':
        return <HomeScreen navigation={{ navigate: (screen: any) => setActiveTab(screen) }} />;
      case 'Queue':
        return <QueueScreen />;
      case 'Compose':
        return <ComposeScreen navigation={{ goBack: () => setActiveTab('Home') }} />;
      case 'Approvals':
        return <ApprovalsScreen />;
      case 'Inbox':
        return <InboxScreen />;
      default:
        return <HomeScreen navigation={{ navigate: (screen: any) => setActiveTab(screen) }} />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      {/* Top Navbar */}
      <View style={styles.topNav}>
        <Text style={styles.navLogo}>VOXERA</Text>
        <Text style={styles.navWorkspace}>Acme Global</Text>
      </View>

      {/* Screen Body */}
      <View style={styles.body}>{renderTabContent()}</View>

      {/* Bottom Tabs */}
      <View style={styles.bottomNav}>
        {(['Home', 'Queue', 'Compose', 'Approvals', 'Inbox'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabItem, activeTab === tab && styles.activeTabItem]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
              {tab === 'Home' ? '🏠' : tab === 'Queue' ? '📅' : tab === 'Compose' ? '✍️' : tab === 'Approvals' ? '✅' : '📥'}
            </Text>
            <Text style={[styles.tabLabel, activeTab === tab && styles.activeTabLabel]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  navLogo: { fontSize: 18, fontWeight: '900', color: '#4f46e5', letterSpacing: 0.5 },
  navWorkspace: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  body: { flex: 1, backgroundColor: '#f8fafc' },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  activeTabItem: {},
  tabText: { fontSize: 16, marginBottom: 2 },
  activeTabText: {},
  tabLabel: { fontSize: 10, fontWeight: '600', color: '#94a3b8' },
  activeTabLabel: { color: '#4f46e5' },
});

export default App;
