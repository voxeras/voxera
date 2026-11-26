import React, { useEffect } from 'react';
import { Appearance, Linking, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { parseAuthUrl, parseConnectUrl, publishConnection } from './services/connect';
import { SessionProvider, useSession } from './session';
import { LoginScreen } from './screens/LoginScreen';
import { HomeScreen } from './screens/HomeScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { ComposeScreen } from './screens/ComposeScreen';
import { InboxScreen } from './screens/InboxScreen';
import { registerDeviceToken } from './services/push';
import { navigationRef, openByName, pushRoute, sharedScreens, Stack, type PushableRoute, type TabName } from './navigation';
import { applyTheme, BrandMark, ListBody, Loading, MenuRow, Screen, SectionLabel, TabGlyph, color, t } from './ui';

const TABS: Array<{ id: TabName; glyph: 'home' | 'calendar' | 'compose' | 'inbox' | 'more'; key: string }> = [
  { id: 'HomeTab', glyph: 'home', key: 'home' },
  { id: 'CalendarTab', glyph: 'calendar', key: 'calendar' },
  { id: 'ComposeTab', glyph: 'compose', key: 'compose' },
  { id: 'InboxTab', glyph: 'inbox', key: 'inbox' },
  { id: 'MoreTab', glyph: 'more', key: 'more' },
];

const MORE: Array<{ title: string; items: Array<{ label: string; route: PushableRoute }> }> = [
  {
    title: 'Publish',
    items: [
      { label: 'Publishing Queue', route: 'queue' },
      { label: 'History', route: 'history' },
      { label: 'Planner', route: 'planner' },
      { label: 'Content Library', route: 'content' },
      { label: 'Media Library', route: 'media' },
    ],
  },
  {
    title: 'Engage',
    items: [
      { label: 'Approvals', route: 'approvals' },
      { label: 'Streams & Listening', route: 'listening' },
      { label: 'Contacts', route: 'contacts' },
      { label: 'Advocacy', route: 'advocacy' },
      { label: 'Ideas', route: 'ideas' },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Analytics', route: 'analytics' },
      { label: 'Competitors', route: 'competitors' },
      { label: 'Reports', route: 'reports' },
      { label: 'Automations', route: 'automations' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'Studios', route: 'studios' },
      { label: 'Social Channels', route: 'social' },
      { label: 'Bio links', route: 'bio' },
      { label: 'Workspaces', route: 'workspaces' },
      { label: 'Organizations', route: 'organizations' },
      { label: 'Team & Roles', route: 'team' },
      { label: 'Ads', route: 'ads' },
      { label: 'Search', route: 'search' },
      { label: 'Notifications', route: 'notifications' },
      { label: 'Integrations', route: 'integrations' },
      { label: 'Settings', route: 'settings' },
    ],
  },
];

function MoreScreen() {
  return (
    <Screen title={t('more')}>
      <ListBody>
        {MORE.map((section) => (
          <View key={section.title} style={{ marginBottom: 8 }}>
            <SectionLabel label={section.title} />
            {section.items.map((item) => (
              <MenuRow key={item.label} label={item.label} onPress={() => pushRoute(item.route)} />
            ))}
          </View>
        ))}
      </ListBody>
    </Screen>
  );
}

const Tabs = createBottomTabNavigator();

/** Each tab owns a native stack, so sub-screens keep the tab bar and support swipe-back. */
function tabStack(root: React.ComponentType<any>) {
  return function TabStack() {
    // Swipe back from anywhere on screen (iOS); safe because no screen scrolls horizontally.
    return (
      <Stack.Navigator screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: true, contentStyle: { backgroundColor: color.canvas } }}>
        <Stack.Screen name="Root" component={root} />
        {sharedScreens()}
      </Stack.Navigator>
    );
  };
}

const HomeStack = tabStack(() => <HomeScreen onOpen={openByName} />);
const CalendarStack = tabStack(CalendarScreen);
const ComposeStack = tabStack(ComposeScreen);
const InboxStack = tabStack(() => <InboxScreen onOpenThread={(id) => pushRoute('inbox-thread', { id })} />);
const MoreStack = tabStack(MoreScreen);

function TabBar({ state, navigation }: BottomTabBarProps) {
  return (
    <View style={[styles.tabs, { borderTopColor: color.line, backgroundColor: color.card }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const item = TABS.find((tab) => tab.id === route.name)!;
        const active = state.index === index;
        return (
          <Pressable
            key={route.key}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !event.defaultPrevented) navigation.navigate(route.name);
              // Tapping the active tab again returns to its first screen, as in native apps.
              if (active) navigation.navigate(route.name, { screen: 'Root' });
            }}
          >
            <TabGlyph name={item.glyph} active={active} />
            <Text style={[styles.tabLabel, { color: active ? color.primary : color.faint }]}>{t(item.key)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Desk() {
  const { workspace, completeWithTokens } = useSession();

  useEffect(() => {
    registerDeviceToken().catch(() => undefined);
  }, [workspace?.workspaceId]);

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
        pushRoute('social');
      }
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const subscription = Linking.addEventListener('url', (event) => handle(event.url));
    return () => subscription.remove();
  }, [completeWithTokens]);

  const dark = color.canvas === '#1c1917';
  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: { ...(dark ? DarkTheme : DefaultTheme).colors, background: color.canvas, card: color.card, primary: color.primary },
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: color.card }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={color.card} />
      <View style={[styles.top, { borderBottomColor: color.line, backgroundColor: color.card }]}>
        <View style={styles.brand}>
          <BrandMark size={28} />
          <Text style={[styles.logo, { color: color.ink }]}>Voxera</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => pushRoute('search')} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>Search</Text>
          </Pressable>
          <Pressable onPress={() => pushRoute('notifications')} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>Alerts</Text>
          </Pressable>
          <Text style={[styles.workspace, { color: color.muted }]} numberOfLines={1}>
            {workspace?.workspaceName}
          </Text>
        </View>
      </View>
      <View style={[styles.body, { backgroundColor: color.canvas }]}>
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          <Tabs.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />} backBehavior="history">
            <Tabs.Screen name="HomeTab" component={HomeStack} />
            <Tabs.Screen name="CalendarTab" component={CalendarStack} />
            <Tabs.Screen name="ComposeTab" component={ComposeStack} />
            <Tabs.Screen name="InboxTab" component={InboxStack} />
            <Tabs.Screen name="MoreTab" component={MoreStack} />
          </Tabs.Navigator>
        </NavigationContainer>
      </View>
    </SafeAreaView>
  );
}

function Gate() {
  const { ready, user, workspace, theme, completeWithTokens } = useSession();

  // applyTheme mutates the shared palette; bump state so the whole tree re-renders with it.
  const [, setThemeVersion] = React.useState(0);
  useEffect(() => {
    applyTheme(theme, Appearance.getColorScheme());
    setThemeVersion((version) => version + 1);
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      applyTheme(theme, colorScheme);
      setThemeVersion((version) => version + 1);
    });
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
    <SafeAreaProvider>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </SafeAreaProvider>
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
