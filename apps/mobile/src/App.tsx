import React, { useEffect, useState } from 'react';
import { Appearance, BackHandler, Linking, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { parseAuthUrl, parseConnectUrl, publishConnection } from './services/connect';
import { SessionProvider, useSession } from './session';
import { STUDIOS } from './studios';
import { LoginScreen } from './screens/LoginScreen';
import { HomeScreen } from './screens/HomeScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { ComposeScreen } from './screens/ComposeScreen';
import { InboxScreen } from './screens/InboxScreen';
import { ApprovalsScreen } from './screens/ApprovalsScreen';
import { QueueScreen } from './screens/QueueScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SocialScreen } from './screens/SocialScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StudioListScreen, StudioScreen } from './screens/StudioScreen';
import { AnalyticsScreen, ResourceScreen, WorkspacesScreen } from './screens/ResourceScreen';
import {
  AdsScreen,
  AdvocacyScreen,
  AutomationsScreen,
  BioLinksScreen,
  CompetitorsScreen,
  ContactsScreen,
  ContentDetailScreen,
  ContentListScreen,
  IdeasScreen,
  ListeningFeedScreen,
  ListeningScreen,
  MediaDetailScreen,
  MediaScreen,
  NotificationsScreen,
  OrganizationsScreen,
  PlannerScreen,
  ReportDetailScreen,
  ReportsScreen,
  SearchScreen,
  TeamScreen,
} from './screens/DeskScreens';
import { registerDeviceToken } from './services/push';
import { applyTheme, BrandMark, ListBody, Loading, MenuRow, Screen, SectionLabel, TabGlyph, color, t } from './ui';

export type Route =
  | { name: 'tabs' }
  | { name: 'approvals'; id?: string }
  | { name: 'queue' }
  | { name: 'history'; id?: string }
  | { name: 'content' }
  | { name: 'content-detail'; id: string }
  | { name: 'media' }
  | { name: 'media-detail'; id: string }
  | { name: 'planner' }
  | { name: 'listening' }
  | { name: 'listening-feed'; id: string }
  | { name: 'analytics' }
  | { name: 'competitors' }
  | { name: 'contacts' }
  | { name: 'advocacy' }
  | { name: 'ideas' }
  | { name: 'bio' }
  | { name: 'reports' }
  | { name: 'report-detail'; id: string }
  | { name: 'automations'; id?: string }
  | { name: 'ads' }
  | { name: 'social'; id?: string }
  | { name: 'studios' }
  | { name: 'studio'; provider: string }
  | { name: 'workspaces' }
  | { name: 'organizations' }
  | { name: 'team' }
  | { name: 'integrations' }
  | { name: 'settings' }
  | { name: 'search' }
  | { name: 'notifications' }
  | { name: 'inbox-thread'; id: string };

type Tab = 'Home' | 'Calendar' | 'Compose' | 'Inbox' | 'More';

const TABS: Array<{ id: Tab; glyph: 'home' | 'calendar' | 'compose' | 'inbox' | 'more'; key: string }> = [
  { id: 'Home', glyph: 'home', key: 'home' },
  { id: 'Calendar', glyph: 'calendar', key: 'calendar' },
  { id: 'Compose', glyph: 'compose', key: 'compose' },
  { id: 'Inbox', glyph: 'inbox', key: 'inbox' },
  { id: 'More', glyph: 'more', key: 'more' },
];

const MORE: Array<{ title: string; items: Array<{ label: string; route: Route }> }> = [
  {
    title: 'Publish',
    items: [
      { label: 'Publishing Queue', route: { name: 'queue' } },
      { label: 'History', route: { name: 'history' } },
      { label: 'Planner', route: { name: 'planner' } },
      { label: 'Content Library', route: { name: 'content' } },
      { label: 'Media Library', route: { name: 'media' } },
    ],
  },
  {
    title: 'Engage',
    items: [
      { label: 'Approvals', route: { name: 'approvals' } },
      { label: 'Streams & Listening', route: { name: 'listening' } },
      { label: 'Contacts', route: { name: 'contacts' } },
      { label: 'Advocacy', route: { name: 'advocacy' } },
      { label: 'Ideas', route: { name: 'ideas' } },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Analytics', route: { name: 'analytics' } },
      { label: 'Competitors', route: { name: 'competitors' } },
      { label: 'Reports', route: { name: 'reports' } },
      { label: 'Automations', route: { name: 'automations' } },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'Studios', route: { name: 'studios' } },
      { label: 'Social Channels', route: { name: 'social' } },
      { label: 'Bio links', route: { name: 'bio' } },
      { label: 'Workspaces', route: { name: 'workspaces' } },
      { label: 'Organizations', route: { name: 'organizations' } },
      { label: 'Team & Roles', route: { name: 'team' } },
      { label: 'Ads', route: { name: 'ads' } },
      { label: 'Search', route: { name: 'search' } },
      { label: 'Notifications', route: { name: 'notifications' } },
      { label: 'Integrations', route: { name: 'integrations' } },
      { label: 'Settings', route: { name: 'settings' } },
    ],
  },
];

function MoreScreen({ onOpen }: { onOpen: (route: Route) => void }) {
  return (
    <Screen title={t('more')} subtitle="The rest of the desk.">
      <ListBody>
        {MORE.map((section) => (
          <View key={section.title} style={{ marginBottom: 8 }}>
            <SectionLabel label={section.title} />
            {section.items.map((item) => (
              <MenuRow key={item.label} label={item.label} onPress={() => onOpen(item.route)} />
            ))}
          </View>
        ))}
      </ListBody>
    </Screen>
  );
}

function Desk() {
  const { workspace, completeWithTokens } = useSession();
  const [tab, setTab] = useState<Tab>('Home');
  const [stack, setStack] = useState<Route[]>([{ name: 'tabs' }]);
  const route = stack[stack.length - 1];

  useEffect(() => {
    registerDeviceToken().catch(() => undefined);
  }, [workspace?.workspaceId]);

  const push = (next: Route) => setStack((current) => [...current, next]);
  const pop = () => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));

  const openName = (name: string, extra?: { id?: string }) => {
    if (name === 'compose') {
      setStack([{ name: 'tabs' }]);
      setTab('Compose');
      return;
    }
    if (name === 'calendar') {
      setStack([{ name: 'tabs' }]);
      setTab('Calendar');
      return;
    }
    if (name === 'inbox' && extra?.id) {
      push({ name: 'inbox-thread', id: extra.id });
      return;
    }
    if (name === 'approvals' && extra?.id) {
      push({ name: 'approvals', id: extra.id });
      return;
    }
    if (name === 'history' && extra?.id) {
      push({ name: 'history', id: extra.id });
      return;
    }
    if (name === 'content' && extra?.id) {
      push({ name: 'content-detail', id: extra.id });
      return;
    }
    if (name === 'media' && extra?.id) {
      push({ name: 'media-detail', id: extra.id });
      return;
    }
    if (name === 'reports' && extra?.id) {
      push({ name: 'report-detail', id: extra.id });
      return;
    }
    if (name === 'automations' && extra?.id) {
      push({ name: 'automations', id: extra.id });
      return;
    }
    if (name === 'social' && extra?.id) {
      push({ name: 'social', id: extra.id });
      return;
    }
    if (name === 'listening' && extra?.id) {
      push({ name: 'listening-feed', id: extra.id });
      return;
    }
    if (name === 'inbox') {
      setStack([{ name: 'tabs' }]);
      setTab('Inbox');
      return;
    }
    const match = MORE.flatMap((section) => section.items).find((item) => item.route.name === name);
    if (match) push(match.route);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length]);

  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url) return;
      const auth = parseAuthUrl(url);
      if (auth) {
        await completeWithTokens(auth.access, auth.refresh);
        return;
      }
      const connection = parseConnectUrl(url);
      if (connection) {
        publishConnection(connection);
        push({ name: 'social' });
      }
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const subscription = Linking.addEventListener('url', (event) => handle(event.url));
    return () => subscription.remove();
  }, [completeWithTokens]);

  let body: React.ReactNode = null;
  if (route.name === 'approvals') body = <ApprovalsScreen onBack={pop} requestId={route.id} />;
  else if (route.name === 'queue') body = <QueueScreen onBack={pop} />;
  else if (route.name === 'history') body = <HistoryScreen onBack={pop} highlightId={route.id} />;
  else if (route.name === 'content') body = <ContentListScreen onBack={pop} onOpen={(id) => push({ name: 'content-detail', id })} />;
  else if (route.name === 'content-detail') body = <ContentDetailScreen id={route.id} onBack={pop} />;
  else if (route.name === 'media') body = <MediaScreen onBack={pop} onOpen={(id) => push({ name: 'media-detail', id })} />;
  else if (route.name === 'media-detail') body = <MediaDetailScreen id={route.id} onBack={pop} />;
  else if (route.name === 'planner') body = <PlannerScreen onBack={pop} onOpen={(id) => push({ name: 'content-detail', id })} />;
  else if (route.name === 'listening') body = <ListeningScreen onBack={pop} onOpen={(id) => push({ name: 'listening-feed', id })} />;
  else if (route.name === 'listening-feed') body = <ListeningFeedScreen streamId={route.id} onBack={pop} />;
  else if (route.name === 'analytics') body = <AnalyticsScreen onBack={pop} />;
  else if (route.name === 'competitors') body = <CompetitorsScreen onBack={pop} />;
  else if (route.name === 'contacts') body = <ContactsScreen onBack={pop} />;
  else if (route.name === 'advocacy') body = <AdvocacyScreen onBack={pop} />;
  else if (route.name === 'ideas') body = <IdeasScreen onBack={pop} />;
  else if (route.name === 'bio') body = <BioLinksScreen onBack={pop} />;
  else if (route.name === 'reports') body = <ReportsScreen onBack={pop} onOpen={(id) => push({ name: 'report-detail', id })} />;
  else if (route.name === 'report-detail') body = <ReportDetailScreen id={route.id} onBack={pop} />;
  else if (route.name === 'automations') body = <AutomationsScreen onBack={pop} automationId={route.id} />;
  else if (route.name === 'ads') body = <AdsScreen onBack={pop} />;
  else if (route.name === 'social') body = <SocialScreen onBack={pop} accountId={route.id} />;
  else if (route.name === 'studios') body = <StudioListScreen onBack={pop} onOpen={(provider) => push({ name: 'studio', provider })} />;
  else if (route.name === 'studio') {
    const studio = STUDIOS.find((item) => item.id === route.provider);
    body = studio ? (
      <StudioScreen key={studio.id} studio={studio} onBack={pop} />
    ) : (
      <Screen title="Studio" onBack={pop}>
        <Text style={{ color: color.muted, paddingHorizontal: 20 }}>That network is not on the desk.</Text>
      </Screen>
    );
  } else if (route.name === 'workspaces') body = <WorkspacesScreen onBack={pop} />;
  else if (route.name === 'organizations') body = <OrganizationsScreen onBack={pop} />;
  else if (route.name === 'team') body = <TeamScreen onBack={pop} />;
  else if (route.name === 'integrations') body = <ResourceScreen title="Integrations" path="/api/v1/integrations" empty="No integrations are connected." onBack={pop} />;
  else if (route.name === 'settings') body = <SettingsScreen onBack={pop} />;
  else if (route.name === 'search') {
    body = <SearchScreen onBack={pop} onOpen={openName} />;
  } else if (route.name === 'notifications') body = <NotificationsScreen onBack={pop} />;
  else if (route.name === 'inbox-thread') body = <InboxScreen onBack={pop} conversationId={route.id} />;
  else if (tab === 'Home') body = <HomeScreen onOpen={openName} />;
  else if (tab === 'Calendar') body = <CalendarScreen />;
  else if (tab === 'Compose') body = <ComposeScreen />;
  else if (tab === 'Inbox') body = <InboxScreen onOpenThread={(id) => push({ name: 'inbox-thread', id })} />;
  else body = <MoreScreen onOpen={push} />;

  const dark = color.canvas === '#1c1917';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: color.card }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={color.card} />
      <View style={[styles.top, { borderBottomColor: color.line, backgroundColor: color.card }]}>
        <View style={styles.brand}>
          <BrandMark size={28} />
          <Text style={[styles.logo, { color: color.ink }]}>Voxera</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => push({ name: 'search' })}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>Search</Text>
          </Pressable>
          <Pressable onPress={() => push({ name: 'notifications' })}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>Alerts</Text>
          </Pressable>
          <Text style={[styles.workspace, { color: color.muted }]} numberOfLines={1}>
            {workspace?.workspaceName}
          </Text>
        </View>
      </View>
      <View style={[styles.body, { backgroundColor: color.canvas }]}>{body}</View>
      {route.name === 'tabs' ? (
        <View style={[styles.tabs, { borderTopColor: color.line, backgroundColor: color.card }]}>
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <Pressable key={item.id} style={styles.tab} onPress={() => setTab(item.id)}>
                <TabGlyph name={item.glyph} active={active} />
                <Text style={[styles.tabLabel, { color: active ? color.primary : color.faint }]}>{t(item.key)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function Gate() {
  const { ready, user, workspace, theme, completeWithTokens } = useSession();

  useEffect(() => {
    applyTheme(theme, Appearance.getColorScheme());
    const sub = Appearance.addChangeListener(({ colorScheme }) => applyTheme(theme, colorScheme));
    return () => sub.remove();
  }, [theme]);

  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url) return;
      const auth = parseAuthUrl(url);
      if (auth) await completeWithTokens(auth.access, auth.refresh);
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const subscription = Linking.addEventListener('url', (event) => handle(event.url));
    return () => subscription.remove();
  }, [completeWithTokens]);

  if (!ready) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: color.card }]}>
        <StatusBar barStyle={color.canvas === '#1c1917' ? 'light-content' : 'dark-content'} />
        <Loading />
      </SafeAreaView>
    );
  }
  if (!user || !workspace) return <LoginScreen />;
  return <Desk />;
}

export default function App() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.card },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  workspace: { fontSize: 12, fontWeight: '600', maxWidth: 90 },
  body: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { fontSize: 10, fontWeight: '700' },
});
