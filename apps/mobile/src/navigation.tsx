import React from 'react';
import { Text } from 'react-native';
import { createNavigationContainerRef, StackActions } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { STUDIOS } from './studios';
import { ApprovalsScreen } from './screens/ApprovalsScreen';
import { QueueScreen } from './screens/QueueScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SocialScreen } from './screens/SocialScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { InboxScreen } from './screens/InboxScreen';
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
import { Screen, color, t } from './ui';

/** Every screen that can be pushed on top of a tab. Each tab has its own stack of these. */
export type StackParams = {
  Root: undefined;
  approvals: { id?: string } | undefined;
  queue: undefined;
  history: { id?: string } | undefined;
  content: undefined;
  'content-detail': { id: string };
  media: undefined;
  'media-detail': { id: string };
  planner: undefined;
  listening: undefined;
  'listening-feed': { id: string };
  analytics: undefined;
  competitors: undefined;
  contacts: undefined;
  advocacy: undefined;
  ideas: undefined;
  bio: undefined;
  reports: undefined;
  'report-detail': { id: string };
  automations: { id?: string } | undefined;
  ads: undefined;
  social: { id?: string } | undefined;
  studios: undefined;
  studio: { provider: string };
  workspaces: undefined;
  organizations: undefined;
  team: undefined;
  integrations: undefined;
  settings: undefined;
  search: undefined;
  notifications: undefined;
  'inbox-thread': { id: string };
};

export type PushableRoute = Exclude<keyof StackParams, 'Root'>;

export type TabName = 'HomeTab' | 'CalendarTab' | 'ComposeTab' | 'InboxTab' | 'MoreTab';

export const navigationRef = createNavigationContainerRef();

export const Stack = createNativeStackNavigator<StackParams>();

/** Push a screen onto the stack of the tab the user is on (keeps the tab bar visible). */
export function pushRoute<K extends PushableRoute>(name: K, params?: StackParams[K]) {
  if (navigationRef.isReady()) navigationRef.dispatch(StackActions.push(name, params as object | undefined));
}

export function switchTab(tab: TabName) {
  if (navigationRef.isReady()) (navigationRef as any).navigate(tab);
}

/**
 * Opens a destination by name, as used by Home shortcuts, search results and deep links.
 * Tab destinations switch tabs; everything else is pushed onto the current tab's stack.
 */
export function openByName(name: string, extra?: { id?: string }) {
  const id = extra?.id;
  if (name === 'compose') return switchTab('ComposeTab');
  if (name === 'calendar') return switchTab('CalendarTab');
  if (name === 'inbox') return id ? pushRoute('inbox-thread', { id }) : switchTab('InboxTab');
  if (name === 'content') return id ? pushRoute('content-detail', { id }) : pushRoute('content');
  if (name === 'media') return id ? pushRoute('media-detail', { id }) : pushRoute('media');
  if (name === 'reports') return id ? pushRoute('report-detail', { id }) : pushRoute('reports');
  if (name === 'listening') return id ? pushRoute('listening-feed', { id }) : pushRoute('listening');
  if (name === 'approvals' || name === 'history' || name === 'automations' || name === 'social') {
    return pushRoute(name, id ? { id } : undefined);
  }
  const known: PushableRoute[] = [
    'queue', 'planner', 'analytics', 'competitors', 'contacts', 'advocacy', 'ideas', 'bio', 'ads', 'studios',
    'workspaces', 'organizations', 'team', 'integrations', 'settings', 'search', 'notifications',
  ];
  if ((known as string[]).includes(name)) pushRoute(name as PushableRoute);
}

type P<K extends keyof StackParams> = NativeStackScreenProps<StackParams, K>;

const back = (navigation: { canGoBack(): boolean; goBack(): void }) => () => {
  if (navigation.canGoBack()) navigation.goBack();
};

function StudioRoute({ navigation, route }: P<'studio'>) {
  const studio = STUDIOS.find((item) => item.id === route.params.provider);
  if (!studio) {
    return (
      <Screen title={t('nav.studio')} onBack={back(navigation)}>
        <Text style={{ color: color.muted, paddingHorizontal: 20 }}>This network isn&apos;t available in the app yet.</Text>
      </Screen>
    );
  }
  return <StudioScreen key={studio.id} studio={studio} onBack={back(navigation)} />;
}

/** Registers every pushable screen on a tab's stack. Call inside a <Stack.Navigator>. */
export function sharedScreens() {
  return (
    <>
      <Stack.Screen name="approvals">{({ navigation, route }: P<'approvals'>) => <ApprovalsScreen onBack={back(navigation)} requestId={route.params?.id} />}</Stack.Screen>
      <Stack.Screen name="queue">{({ navigation }: P<'queue'>) => <QueueScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="history">{({ navigation, route }: P<'history'>) => <HistoryScreen onBack={back(navigation)} highlightId={route.params?.id} />}</Stack.Screen>
      <Stack.Screen name="content">{({ navigation }: P<'content'>) => <ContentListScreen onBack={back(navigation)} onOpen={(id) => navigation.push('content-detail', { id })} />}</Stack.Screen>
      <Stack.Screen name="content-detail">{({ navigation, route }: P<'content-detail'>) => <ContentDetailScreen id={route.params.id} onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="media">{({ navigation }: P<'media'>) => <MediaScreen onBack={back(navigation)} onOpen={(id) => navigation.push('media-detail', { id })} />}</Stack.Screen>
      <Stack.Screen name="media-detail">{({ navigation, route }: P<'media-detail'>) => <MediaDetailScreen id={route.params.id} onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="planner">{({ navigation }: P<'planner'>) => <PlannerScreen onBack={back(navigation)} onOpen={(id) => navigation.push('content-detail', { id })} />}</Stack.Screen>
      <Stack.Screen name="listening">{({ navigation }: P<'listening'>) => <ListeningScreen onBack={back(navigation)} onOpen={(id) => navigation.push('listening-feed', { id })} />}</Stack.Screen>
      <Stack.Screen name="listening-feed">{({ navigation, route }: P<'listening-feed'>) => <ListeningFeedScreen streamId={route.params.id} onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="analytics">{({ navigation }: P<'analytics'>) => <AnalyticsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="competitors">{({ navigation }: P<'competitors'>) => <CompetitorsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="contacts">{({ navigation }: P<'contacts'>) => <ContactsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="advocacy">{({ navigation }: P<'advocacy'>) => <AdvocacyScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="ideas">{({ navigation }: P<'ideas'>) => <IdeasScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="bio">{({ navigation }: P<'bio'>) => <BioLinksScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="reports">{({ navigation }: P<'reports'>) => <ReportsScreen onBack={back(navigation)} onOpen={(id) => navigation.push('report-detail', { id })} />}</Stack.Screen>
      <Stack.Screen name="report-detail">{({ navigation, route }: P<'report-detail'>) => <ReportDetailScreen id={route.params.id} onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="automations">{({ navigation, route }: P<'automations'>) => <AutomationsScreen onBack={back(navigation)} automationId={route.params?.id} />}</Stack.Screen>
      <Stack.Screen name="ads">{({ navigation }: P<'ads'>) => <AdsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="social">{({ navigation, route }: P<'social'>) => <SocialScreen onBack={back(navigation)} accountId={route.params?.id} />}</Stack.Screen>
      <Stack.Screen name="studios">{({ navigation }: P<'studios'>) => <StudioListScreen onBack={back(navigation)} onOpen={(provider) => navigation.push('studio', { provider })} />}</Stack.Screen>
      <Stack.Screen name="studio" component={StudioRoute} />
      <Stack.Screen name="workspaces">{({ navigation }: P<'workspaces'>) => <WorkspacesScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="organizations">{({ navigation }: P<'organizations'>) => <OrganizationsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="team">{({ navigation }: P<'team'>) => <TeamScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="integrations">
        {({ navigation }: P<'integrations'>) => (
          <ResourceScreen title={t('more.integrations')} path="/api/v1/integrations" empty={t('nav.noIntegrations')} onBack={back(navigation)} />
        )}
      </Stack.Screen>
      <Stack.Screen name="settings">{({ navigation }: P<'settings'>) => <SettingsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="search">{({ navigation }: P<'search'>) => <SearchScreen onBack={back(navigation)} onOpen={openByName} />}</Stack.Screen>
      <Stack.Screen name="notifications">{({ navigation }: P<'notifications'>) => <NotificationsScreen onBack={back(navigation)} />}</Stack.Screen>
      <Stack.Screen name="inbox-thread">{({ navigation, route }: P<'inbox-thread'>) => <InboxScreen onBack={back(navigation)} conversationId={route.params.id} />}</Stack.Screen>
    </>
  );
}
