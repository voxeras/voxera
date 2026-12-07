import React, { useCallback, useEffect, useRef } from 'react';
import { Alert, Appearance, Linking, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { parseConnectUrl, publishConnection } from './services/connect';
import { exchangeSsoHandoff, parseHandoffUrl } from './services/ssoHandoff';
import { SessionProvider, useSession } from './session';
import { LoginScreen } from './screens/LoginScreen';
import { HomeScreen } from './screens/HomeScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { ComposeScreen } from './screens/ComposeScreen';
import { InboxScreen } from './screens/InboxScreen';
import { attachPushHandlers, decideFromNotification, registerForPush } from './services/push';
import { targetFromUrl, type PushTarget } from './services/pushRouting';
import { navigationRef, openByName, pushRoute, sharedScreens, Stack, type PushableRoute, type TabName } from './navigation';
import type { MessageKey } from './i18n';
import { applyTheme, BrandMark, ListBody, Loading, MenuRow, Screen, SectionLabel, TabGlyph, color, t } from './ui';

const TABS: Array<{ id: TabName; glyph: 'home' | 'calendar' | 'compose' | 'inbox' | 'more'; key: MessageKey }> = [
  { id: 'HomeTab', glyph: 'home', key: 'tabs.home' as const },
  { id: 'CalendarTab', glyph: 'calendar', key: 'tabs.calendar' as const },
  { id: 'ComposeTab', glyph: 'compose', key: 'tabs.compose' as const },
  { id: 'InboxTab', glyph: 'inbox', key: 'tabs.inbox' as const },
  { id: 'MoreTab', glyph: 'more', key: 'tabs.more' as const },
];

const MORE: Array<{ title: MessageKey; items: Array<{ label: MessageKey; route: PushableRoute }> }> = [
  {
    title: 'more.publish',
    items: [
      { label: 'more.queue', route: 'queue' },
      { label: 'more.history', route: 'history' },
      { label: 'more.planner', route: 'planner' },
      { label: 'more.content', route: 'content' },
      { label: 'more.media', route: 'media' },
    ],
  },
  {
    title: 'more.engage',
    items: [
      { label: 'more.approvals', route: 'approvals' },
      { label: 'more.listening', route: 'listening' },
      { label: 'more.contacts', route: 'contacts' },
      { label: 'more.advocacy', route: 'advocacy' },
      { label: 'more.ideas', route: 'ideas' },
    ],
  },
  {
    title: 'more.insights',
    items: [
      { label: 'more.analytics', route: 'analytics' },
      { label: 'more.competitors', route: 'competitors' },
      { label: 'more.reports', route: 'reports' },
      { label: 'more.automations', route: 'automations' },
    ],
  },
  {
    title: 'more.workspace',
    items: [
      { label: 'more.studios', route: 'studios' },
      { label: 'more.social', route: 'social' },
      { label: 'more.bio', route: 'bio' },
      { label: 'more.workspaces', route: 'workspaces' },
      { label: 'more.organizations', route: 'organizations' },
      { label: 'more.team', route: 'team' },
      { label: 'more.ads', route: 'ads' },
      { label: 'more.search', route: 'search' },
      { label: 'more.notifications', route: 'notifications' },
      { label: 'more.integrations', route: 'integrations' },
      { label: 'more.settings', route: 'settings' },
    ],
  },
];

function MoreScreen() {
  return (
    <Screen title={t('tabs.more')}>
      <ListBody>
        {MORE.map((section) => (
          <View key={section.title} style={{ marginBottom: 8 }}>
            <SectionLabel label={t(section.title)} />
            {section.items.map((item) => (
              <MenuRow key={item.label} label={t(item.label)} onPress={() => pushRoute(item.route)} />
            ))}
          </View>
        ))}
      </ListBody>
    </Screen>
  );
}

const Tabs = createBottomTabNavigator();

/** Each tab owns a native stack, so sub-screens keep the tab bar and support swipe-back. */
function tabStack(root: React.ComponentType) {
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
            // Name the tab by its label alone; otherwise iOS reads the glyph too ("+, Compose").
            accessibilityLabel={t(item.key)}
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

/**
 * Finishes an SSO sign-in this app started. Returns true if the link was an auth link
 * (handled or deliberately ignored), so callers stop processing it.
 */
async function handleAuthLink(url: string, complete: (access: string, refresh?: string) => Promise<void>): Promise<boolean> {
  const link = parseHandoffUrl(url);
  if (!link) return url.startsWith('voxera://auth');
  if ('error' in link) {
    Alert.alert(t('auth.ssoFailed'), link.error);
    return true;
  }
  try {
    const tokens = await exchangeSsoHandoff(link.handoff);
    // Not a sign-in we started: another app or a web page opened this link. Ignore it.
    if (!tokens) return true;
    await complete(tokens.accessToken, tokens.refreshToken);
  } catch (err: any) {
    Alert.alert(t('auth.ssoFailed'), err?.message || t('auth.ssoAgain'));
  }
  return true;
}

/** Asks before acting on an Approve / Reject that arrived as a link. */
function confirmDecision(action: 'approve' | 'reject'): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      action === 'approve' ? t('approvals.approveQ') : t('approvals.rejectQ'),
      t('approvals.records'),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: action === 'approve' ? t('approvals.approve') : t('approvals.reject'), style: action === 'reject' ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

/**
 * Opens the screen a notification points at; Approve / Reject act first, then show it.
 * `trusted` is true only for taps on the notification's own action buttons, which the OS
 * delivers to us. Anything that arrives as a voxera:// link could have been opened by
 * any web page or app, so it must be confirmed by the person first.
 */
async function openTarget(target: PushTarget, trusted: boolean) {
  if (target.action && target.id && (trusted || (await confirmDecision(target.action)))) {
    try {
      await decideFromNotification(target);
      Alert.alert(target.action === 'approve' ? t('approvals.approved') : t('approvals.rejected'), t('approvals.saved'));
    } catch (err: any) {
      Alert.alert(t('common.notSaved'), err?.message || t('approvals.notSaved'));
    }
  }
  if (target.screen === 'notifications') return pushRoute('notifications');
  if (target.screen === 'inbox-thread' && target.id) return pushRoute('inbox-thread', { id: target.id });
  if (target.screen === 'approvals') return pushRoute('approvals', target.id ? { id: target.id } : undefined);
  if (target.screen === 'history') return pushRoute('history', target.id ? { id: target.id } : undefined);
}

function Desk() {
  const { workspace, completeWithTokens } = useSession();

  // Targets that arrive before the navigator is ready (cold start from a notification) wait here.
  const navReady = useRef(false);
  const queued = useRef<Array<{ target: PushTarget; trusted: boolean }>>([]);
  const route = useCallback((target: PushTarget, trusted: boolean) => {
    if (navReady.current) openTarget(target, trusted);
    else queued.current.push({ target, trusted });
  }, []);
  // From the notification itself (tap or action button): delivered by the OS.
  const handleTarget = useCallback((target: PushTarget) => route(target, true), [route]);
  // From a voxera:// link: could come from any app or web page.
  const handleLinkTarget = useCallback((target: PushTarget) => route(target, false), [route]);
  const onNavReady = useCallback(() => {
    navReady.current = true;
    const pending = queued.current.splice(0);
    pending.reduce((chain, item) => chain.then(() => openTarget(item.target, item.trusted)), Promise.resolve());
  }, []);

  // Shown only once signed in: asks for notification permission and registers the device.
  useEffect(() => {
    let stop: () => void = () => undefined;
    let closed = false;
    registerForPush()
      .then((cleanup) => {
        if (closed) cleanup();
        else stop = cleanup;
      })
      .catch(() => undefined);
    return () => {
      closed = true;
      stop();
    };
  }, [workspace?.workspaceId]);

  useEffect(() => attachPushHandlers(handleTarget), [handleTarget]);

  useEffect(() => {
    const handle = async (url: string | null | undefined) => {
      if (!url) return;
      if (await handleAuthLink(url, completeWithTokens)) return;
      const connection = parseConnectUrl(url);
      if (connection) {
        publishConnection(connection);
        pushRoute('social');
        return;
      }
      const target = targetFromUrl(url);
      if (target) handleLinkTarget(target);
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const subscription = Linking.addEventListener('url', (event) => handle(event.url));
    return () => subscription.remove();
  }, [completeWithTokens, handleLinkTarget]);

  const dark = color.canvas === '#1c1917';
  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: { ...(dark ? DarkTheme : DefaultTheme).colors, background: color.canvas, card: color.card, primary: color.primary },
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: color.card }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View style={[styles.top, { borderBottomColor: color.line, backgroundColor: color.card }]}>
        <View style={styles.brand}>
          <BrandMark size={28} />
          <Text style={[styles.logo, { color: color.ink }]}>Voxera</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => pushRoute('search')} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>{t('top.search')}</Text>
          </Pressable>
          <Pressable onPress={() => pushRoute('notifications')} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: color.primary, fontWeight: '600', fontSize: 13 }}>{t('top.alerts')}</Text>
          </Pressable>
          <Text style={[styles.workspace, { color: color.muted }]} numberOfLines={1}>
            {workspace?.workspaceName}
          </Text>
        </View>
      </View>
      <View style={[styles.body, { backgroundColor: color.canvas }]}>
        <NavigationContainer ref={navigationRef} theme={navTheme} onReady={onNavReady}>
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
  const { ready, user, workspace, theme, locale, completeWithTokens } = useSession();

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
    const handle = async (url: string | null | undefined) => {
      if (!url) return;
      await handleAuthLink(url, completeWithTokens);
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
  if (!user || !workspace) return <LoginScreen key={locale} />;
  // Screens read text when they render; a new language redraws the desk from the start.
  return <Desk key={locale} />;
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
